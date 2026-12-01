package com.example.data.repository

import android.content.Context
import android.util.Log
import com.example.R
import com.example.data.local.CategoryEntity
import com.example.data.local.DailyMenuEntity
import com.example.data.local.OrderEntity
import com.example.data.local.ProductEntity
import com.example.data.local.RestaurantDao
import com.example.data.local.SettingsEntity
import com.example.data.models.CartItem
import com.example.data.models.Category
import com.example.data.models.DailyMenu
import com.example.data.models.DaySchedule
import com.example.data.models.DefaultData
import com.example.data.models.FirestoreSyncState
import com.example.data.models.Order
import com.example.data.models.OrderItem
import com.example.data.models.OrderStatus
import com.example.data.models.OrderStatusChange
import com.example.data.models.Product
import com.example.data.models.RestaurantSettings
import com.example.util.RestaurantScheduleHelper
import com.google.firebase.firestore.DocumentChange
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import java.util.UUID

class RestaurantRepository(
    private val dao: RestaurantDao,
    context: Context? = null
) {
    private val TAG = "RestaurantRepository"
    private val _cart = MutableStateFlow<List<CartItem>>(emptyList())
    val cart: StateFlow<List<CartItem>> = _cart.asStateFlow()

    private val _syncState = MutableStateFlow(FirestoreSyncState())
    val syncState: StateFlow<FirestoreSyncState> = _syncState.asStateFlow()

    private val _incomingFirestoreOrders = MutableSharedFlow<List<Order>>(extraBufferCapacity = 16)
    val incomingFirestoreOrders: SharedFlow<List<Order>> = _incomingFirestoreOrders.asSharedFlow()

    private val knownFirestoreOrderIds = mutableSetOf<String>()
    private var initialOrdersSnapshotDone = false

    private val firestore: FirebaseFirestore? = try {
        if (context != null) {
            val dbId = context.getString(R.string.firestore_database_id)
            if (dbId.isNotBlank()) FirebaseFirestore.getInstance(dbId) else null
        } else null
    } catch (e: Exception) {
        Log.w(TAG, "Firestore not initialized or database id missing: ${e.message}")
        null
    }

    init {
        CoroutineScope(Dispatchers.IO).launch {
            seedDefaultsIfEmpty()
            setupFirestoreRealtimeSync()
        }
    }

    suspend fun seedDefaultsIfEmpty() = withContext(Dispatchers.IO) {
        val count = dao.getProductCount()
        if (count == 0) {
            dao.insertCategories(DefaultData.defaultCategories.map { CategoryEntity.fromDomain(it) })
            dao.insertProducts(DefaultData.defaultProducts.map { ProductEntity.fromDomain(it) })
            dao.insertDailyMenus(DefaultData.defaultDailyMenus.map { DailyMenuEntity.fromDomain(it) })
            dao.insertOrders(DefaultData.defaultOrders.map { OrderEntity.fromDomain(it) })
            dao.insertSettings(SettingsEntity.fromDomain(RestaurantSettings()))
        }
    }

    private fun setupFirestoreRealtimeSync() {
        val fs = firestore
        if (fs == null) {
            _syncState.value = FirestoreSyncState(
                isLoading = false,
                isSyncedFromCloud = false,
                errorMessage = null
            )
            return
        }

        // 1. Sync Settings
        fs.collection("settings").document("general")
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    Log.e(TAG, "Error listening to cloud settings: ${error.message}")
                    return@addSnapshotListener
                }
                if (snapshot != null && snapshot.exists()) {
                    val data = snapshot.data ?: return@addSnapshotListener
                    val settings = parseSettingsMap(data)
                    CoroutineScope(Dispatchers.IO).launch {
                        dao.insertSettings(SettingsEntity.fromDomain(settings))
                    }
                } else if (snapshot != null && !snapshot.exists()) {
                    // Seed initial cloud settings
                    CoroutineScope(Dispatchers.IO).launch {
                        pushSettingsToFirestore(RestaurantSettings())
                    }
                }
            }

        // 2. Sync Categories
        fs.collection("categories")
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    Log.e(TAG, "Error listening to cloud categories: ${error.message}")
                    return@addSnapshotListener
                }
                if (snapshot != null) {
                    if (snapshot.isEmpty) {
                        // Seed default categories to cloud
                        CoroutineScope(Dispatchers.IO).launch {
                            DefaultData.defaultCategories.forEach { cat ->
                                pushCategoryToFirestore(cat)
                            }
                        }
                    } else {
                        val categories = snapshot.documents.mapNotNull { doc ->
                            val id = doc.getString("id") ?: doc.id
                            val name = doc.getString("name") ?: return@mapNotNull null
                            val order = (doc.get("order") as? Number)?.toInt() ?: 0
                            Category(id = id, name = name, order = order)
                        }
                        CoroutineScope(Dispatchers.IO).launch {
                            dao.replaceCategories(categories.map { CategoryEntity.fromDomain(it) })
                        }
                    }
                }
            }

        // 3. Sync Products
        fs.collection("products")
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    Log.e(TAG, "Error listening to cloud products: ${error.message}")
                    _syncState.value = FirestoreSyncState(
                        isLoading = false,
                        isSyncedFromCloud = false,
                        errorMessage = error.localizedMessage ?: "Error al sincronizar el menú"
                    )
                    return@addSnapshotListener
                }
                if (snapshot != null) {
                    if (snapshot.isEmpty) {
                        // Seed default products to cloud
                        CoroutineScope(Dispatchers.IO).launch {
                            DefaultData.defaultProducts.forEach { prod ->
                                pushProductToFirestore(prod)
                            }
                            _syncState.value = FirestoreSyncState(
                                isLoading = false,
                                isSyncedFromCloud = true,
                                errorMessage = null
                            )
                        }
                    } else {
                        val products = snapshot.documents.mapNotNull { doc ->
                            val id = doc.getString("id") ?: doc.id
                            val name = doc.getString("name") ?: return@mapNotNull null
                            val categoryId = doc.getString("categoryId") ?: ""
                            val price = (doc.get("price") as? Number)?.toDouble() ?: 0.0
                            val description = doc.getString("description") ?: ""
                            val ingredients = doc.getString("ingredients") ?: ""
                            val image = doc.getString("image") ?: ""
                            val active = doc.getBoolean("active") ?: true
                            val featured = doc.getBoolean("featured") ?: false
                            val stock = (doc.get("stock") as? Number)?.toInt()?.coerceAtLeast(0)
                            val lowStockThreshold = ((doc.get("lowStockThreshold") as? Number)?.toInt() ?: 5).coerceAtLeast(1)
                            Product(
                                id = id,
                                name = name,
                                categoryId = categoryId,
                                price = price,
                                description = description,
                                ingredients = ingredients,
                                image = image,
                                active = active,
                                featured = featured,
                                stock = stock,
                                lowStockThreshold = lowStockThreshold
                            )
                        }
                        CoroutineScope(Dispatchers.IO).launch {
                            dao.replaceProducts(products.map { ProductEntity.fromDomain(it) })
                            _syncState.value = FirestoreSyncState(
                                isLoading = false,
                                isSyncedFromCloud = !snapshot.metadata.isFromCache,
                                errorMessage = null
                            )
                        }
                    }
                }
            }

        // 4. Sync Daily Menus
        fs.collection("daily_menus")
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    Log.e(TAG, "Error listening to cloud daily menus: ${error.message}")
                    return@addSnapshotListener
                }
                if (snapshot != null) {
                    if (snapshot.isEmpty) {
                        CoroutineScope(Dispatchers.IO).launch {
                            DefaultData.defaultDailyMenus.forEach { menu ->
                                pushDailyMenuToFirestore(menu)
                            }
                        }
                    } else {
                        val menus = snapshot.documents.mapNotNull { doc ->
                            val id = doc.getString("id") ?: doc.id
                            val date = doc.getString("date") ?: ""
                            val name = doc.getString("name") ?: "Menú del día"
                            val image = doc.getString("image") ?: ""
                            val sopa = doc.getString("sopa") ?: ""
                            val principio = doc.getString("principio") ?: ""
                            val proteina = doc.getString("proteina") ?: ""
                            val acompanamientos = doc.getString("acompanamientos") ?: ""
                            val ensalada = doc.getString("ensalada") ?: ""
                            val bebida = doc.getString("bebida") ?: ""
                            val price = (doc.get("price") as? Number)?.toDouble() ?: 18000.0
                            val available = doc.getBoolean("available") ?: true
                            DailyMenu(
                                id = id,
                                date = date,
                                name = name,
                                image = image,
                                sopa = sopa,
                                principio = principio,
                                proteina = proteina,
                                acompanamientos = acompanamientos,
                                ensalada = ensalada,
                                bebida = bebida,
                                price = price,
                                available = available
                            )
                        }
                        CoroutineScope(Dispatchers.IO).launch {
                            dao.replaceDailyMenus(menus.map { DailyMenuEntity.fromDomain(it) })
                        }
                    }
                }
            }

        // 5. Sync Orders
        fs.collection("orders")
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    Log.e(TAG, "Error listening to cloud orders: ${error.message}")
                    return@addSnapshotListener
                }
                if (snapshot != null) {
                    val ordersList = snapshot.documents.map { doc -> parseOrderDocument(doc) }
                    val addedOrders = if (!initialOrdersSnapshotDone) {
                        knownFirestoreOrderIds.clear()
                        knownFirestoreOrderIds.addAll(ordersList.map { it.id })
                        initialOrdersSnapshotDone = true
                        emptyList()
                    } else {
                        val addedIds = snapshot.documentChanges
                            .filter { it.type == DocumentChange.Type.ADDED }
                            .map { it.document.id }
                            .toSet()
                        val discovered = ordersList.filter { order ->
                            (addedIds.contains(order.id) || !knownFirestoreOrderIds.contains(order.id)) &&
                                !knownFirestoreOrderIds.contains(order.id)
                        }
                        knownFirestoreOrderIds.clear()
                        knownFirestoreOrderIds.addAll(ordersList.map { it.id })
                        discovered
                    }

                    CoroutineScope(Dispatchers.IO).launch {
                        if (!snapshot.isEmpty || !snapshot.metadata.isFromCache) {
                            dao.replaceOrders(ordersList.map { OrderEntity.fromDomain(it) })
                        }
                        if (addedOrders.isNotEmpty()) {
                            _incomingFirestoreOrders.emit(addedOrders)
                        }
                    }
                }
            }
    }

    private fun parseSettingsMap(data: Map<String, Any>): RestaurantSettings {
        val paymentsList = (data["payments"] as? List<*>)?.mapNotNull { it?.toString() }
            ?: listOf("Efectivo", "Nequi", "Tarjeta débito/crédito")
        val rawTableCount = (data["tableCount"] as? Number)?.toInt() ?: 10
        val scheduleRaw = data["weeklySchedule"] as? List<*>
        val parsedSchedule = scheduleRaw?.mapNotNull { entry ->
            if (entry is Map<*, *>) {
                val day = (entry["dayOfWeek"] as? Number)?.toInt() ?: return@mapNotNull null
                if (day !in 0..6) return@mapNotNull null
                DaySchedule(
                    dayOfWeek = day,
                    enabled = (entry["enabled"] as? Boolean) ?: true,
                    openTime = RestaurantScheduleHelper.normalizeTimeString(
                        entry["openTime"]?.toString(),
                        DaySchedule.DEFAULT_OPEN_TIME
                    ),
                    closeTime = RestaurantScheduleHelper.normalizeTimeString(
                        entry["closeTime"]?.toString(),
                        DaySchedule.DEFAULT_CLOSE_TIME
                    )
                )
            } else null
        }
        val normalizedSchedule = RestaurantScheduleHelper.normalizeWeeklySchedule(parsedSchedule)
        return RestaurantSettings(
            name = data["name"] as? String ?: "Restaurante Online",
            tagline = data["tagline"] as? String ?: "Cocina de autor con alma casera",
            description = data["description"] as? String ?: "",
            logo = data["logo"] as? String ?: "",
            heroImage = data["heroImage"] as? String ?: "",
            aboutImage = data["aboutImage"] as? String ?: "",
            phone = data["phone"] as? String ?: "",
            whatsapp = (data["whatsapp"] as? String)
                ?.takeIf { it.isNotBlank() && it != "573001234567" }
                ?: "+573005199637",
            address = data["address"] as? String ?: "",
            hours = data["hours"] as? String ?: "",
            weeklySchedule = normalizedSchedule,
            email = data["email"] as? String ?: "",
            deliveryCost = (data["deliveryCost"] as? Number)?.toDouble() ?: 6000.0,
            currency = data["currency"] as? String ?: "$",
            payments = paymentsList,
            instagram = data["instagram"] as? String ?: "",
            facebook = data["facebook"] as? String ?: "",
            tiktok = data["tiktok"] as? String ?: "",
            adminPin = data["adminPin"] as? String ?: "2398",
            tableCount = rawTableCount.coerceIn(0, 200)
        )
    }

    private fun parseOrderDocument(doc: DocumentSnapshot): Order {
        val id = doc.getString("id") ?: doc.id
        val code = doc.getString("code") ?: "0000"
        val customer = doc.getString("customer") ?: ""
        val phone = doc.getString("phone") ?: ""
        val rawDeliveryType = doc.getString("deliveryType") ?: "domicilio"
        val deliveryType = when (rawDeliveryType) {
            "mesa", "recoger", "domicilio" -> rawDeliveryType
            else -> "domicilio"
        }
        val tableNumber = (doc.get("tableNumber") as? Number)?.toInt()?.takeIf { it > 0 }
        val address = doc.getString("address") ?: ""
        val paymentMethod = doc.getString("paymentMethod") ?: ""
        val notes = doc.getString("notes") ?: ""
        val subtotal = (doc.get("subtotal") as? Number)?.toDouble() ?: 0.0
        val deliveryCost = (doc.get("deliveryCost") as? Number)?.toDouble() ?: 0.0
        val total = (doc.get("total") as? Number)?.toDouble() ?: 0.0
        val statusStr = doc.getString("status") ?: "PENDIENTE"
        val status = OrderStatus.fromString(statusStr)
        val createdAt = (doc.get("createdAt") as? Number)?.toLong() ?: System.currentTimeMillis()

        val itemsRaw = doc.get("items") as? List<*> ?: emptyList<Any>()
        val items = itemsRaw.mapNotNull { itemMap ->
            if (itemMap is Map<*, *>) {
                OrderItem(
                    id = itemMap["id"]?.toString() ?: "",
                    name = itemMap["name"]?.toString() ?: "",
                    price = (itemMap["price"] as? Number)?.toDouble() ?: 0.0,
                    quantity = (itemMap["quantity"] as? Number)?.toInt() ?: 1
                )
            } else null
        }

        val historyRaw = doc.get("statusHistory") as? List<*> ?: emptyList<Any>()
        val statusHistory = historyRaw.mapNotNull { hMap ->
            if (hMap is Map<*, *>) {
                OrderStatusChange(
                    status = OrderStatus.fromString(hMap["status"]?.toString() ?: "PENDIENTE"),
                    changedAt = (hMap["changedAt"] as? Number)?.toLong() ?: createdAt
                )
            } else null
        }.ifEmpty {
            if (status == OrderStatus.PENDIENTE) {
                listOf(OrderStatusChange(OrderStatus.PENDIENTE, createdAt))
            } else {
                listOf(
                    OrderStatusChange(OrderStatus.PENDIENTE, createdAt),
                    OrderStatusChange(status, createdAt)
                )
            }
        }

        return Order(
            id = id,
            code = code,
            customer = customer,
            phone = phone,
            deliveryType = deliveryType,
            tableNumber = tableNumber,
            address = address,
            paymentMethod = paymentMethod,
            notes = notes,
            items = items,
            subtotal = subtotal,
            deliveryCost = deliveryCost,
            total = total,
            status = status,
            createdAt = createdAt,
            statusHistory = statusHistory
        )
    }

    suspend fun refreshFromFirestore() = withContext(Dispatchers.IO) {
        val fs = firestore ?: return@withContext
        _syncState.value = _syncState.value.copy(isLoading = true, errorMessage = null)
        try {
            val settingsSnap = fs.collection("settings").document("general").get().await()
            val settingsData = settingsSnap.data
            if (settingsSnap.exists() && settingsData != null) {
                dao.insertSettings(SettingsEntity.fromDomain(parseSettingsMap(settingsData)))
            }

            val catSnapshot = fs.collection("categories").get().await()
            if (!catSnapshot.isEmpty) {
                val categories = catSnapshot.documents.mapNotNull { doc ->
                    val id = doc.getString("id") ?: doc.id
                    val name = doc.getString("name") ?: return@mapNotNull null
                    val order = (doc.get("order") as? Number)?.toInt() ?: 0
                    Category(id = id, name = name, order = order)
                }
                dao.replaceCategories(categories.map { CategoryEntity.fromDomain(it) })
            }

            val prodSnapshot = fs.collection("products").get().await()
            if (!prodSnapshot.isEmpty) {
                val products = prodSnapshot.documents.mapNotNull { doc ->
                    val id = doc.getString("id") ?: doc.id
                    val name = doc.getString("name") ?: return@mapNotNull null
                    val categoryId = doc.getString("categoryId") ?: ""
                    val price = (doc.get("price") as? Number)?.toDouble() ?: 0.0
                    val description = doc.getString("description") ?: ""
                    val ingredients = doc.getString("ingredients") ?: ""
                    val image = doc.getString("image") ?: ""
                    val active = doc.getBoolean("active") ?: true
                    val featured = doc.getBoolean("featured") ?: false
                    val stock = (doc.get("stock") as? Number)?.toInt()?.coerceAtLeast(0)
                    val lowStockThreshold = ((doc.get("lowStockThreshold") as? Number)?.toInt() ?: 5).coerceAtLeast(1)
                    Product(
                        id = id,
                        name = name,
                        categoryId = categoryId,
                        price = price,
                        description = description,
                        ingredients = ingredients,
                        image = image,
                        active = active,
                        featured = featured,
                        stock = stock,
                        lowStockThreshold = lowStockThreshold
                    )
                }
                dao.replaceProducts(products.map { ProductEntity.fromDomain(it) })
            }

            val ordersSnapshot = fs.collection("orders").get().await()
            val ordersList = ordersSnapshot.documents.map { doc -> parseOrderDocument(doc) }
            val discovered = if (initialOrdersSnapshotDone) {
                ordersList.filter { !knownFirestoreOrderIds.contains(it.id) }
            } else {
                initialOrdersSnapshotDone = true
                emptyList()
            }
            knownFirestoreOrderIds.clear()
            knownFirestoreOrderIds.addAll(ordersList.map { it.id })
            if (!ordersSnapshot.isEmpty || !ordersSnapshot.metadata.isFromCache) {
                dao.replaceOrders(ordersList.map { OrderEntity.fromDomain(it) })
            }
            if (discovered.isNotEmpty()) {
                _incomingFirestoreOrders.emit(discovered)
            }

            _syncState.value = FirestoreSyncState(
                isLoading = false,
                isSyncedFromCloud = true,
                errorMessage = null
            )
        } catch (e: Exception) {
            Log.e(TAG, "Error refreshing from Firestore: ${e.message}")
            _syncState.value = FirestoreSyncState(
                isLoading = false,
                isSyncedFromCloud = false,
                errorMessage = e.localizedMessage ?: "No se pudo conectar con Firestore"
            )
        }
    }

    val categories: Flow<List<Category>> = dao.getAllCategories().map { list ->
        list.map { it.toDomain() }
    }

    val products: Flow<List<Product>> = dao.getAllProducts().map { list ->
        list.map { it.toDomain() }
    }

    val dailyMenus: Flow<List<DailyMenu>> = dao.getAllDailyMenus().map { list ->
        list.map { it.toDomain() }
    }

    val orders: Flow<List<Order>> = dao.getAllOrders().map { list ->
        list.map { it.toDomain() }
    }

    val settings: Flow<RestaurantSettings> = dao.getSettings().map { entity ->
        entity?.toDomain() ?: RestaurantSettings()
    }

    // Cart operations
    fun addToCart(product: Product) {
        val current = _cart.value.toMutableList()
        val index = current.indexOfFirst { it.product.id == product.id }
        if (index >= 0) {
            val item = current[index]
            current[index] = item.copy(quantity = item.quantity + 1)
        } else {
            current.add(CartItem(product = product, quantity = 1))
        }
        _cart.value = current
    }

    fun updateCartQuantity(productId: String, delta: Int) {
        val current = _cart.value.toMutableList()
        val index = current.indexOfFirst { it.product.id == productId }
        if (index >= 0) {
            val item = current[index]
            val newQty = item.quantity + delta
            if (newQty <= 0) {
                current.removeAt(index)
            } else {
                current[index] = item.copy(quantity = newQty)
            }
            _cart.value = current
        }
    }

    fun removeFromCart(productId: String) {
        val current = _cart.value.toMutableList()
        current.removeAll { it.product.id == productId }
        _cart.value = current
    }

    fun clearCart() {
        _cart.value = emptyList()
    }

    // Order creation & operations
    suspend fun createOrder(
        customer: String,
        phone: String,
        deliveryType: String,
        tableNumber: Int? = null,
        address: String,
        paymentMethod: String,
        notes: String,
        items: List<CartItem>,
        deliveryCost: Double
    ): Order = withContext(Dispatchers.IO) {
        val subtotal = items.sumOf { it.total }
        val effectiveDelivery = if (deliveryType == "domicilio") deliveryCost else 0.0
        val total = subtotal + effectiveDelivery
        val orderId = "ord_${System.currentTimeMillis()}_${UUID.randomUUID().toString().take(4)}"
        val randomSuffix = (1000..9999).random()
        val code = String.format("%04d", randomSuffix)
        val validTableNumber = if (deliveryType == "mesa") tableNumber?.takeIf { it > 0 } else null
        val resolvedAddress = when (deliveryType) {
            "domicilio" -> address
            "mesa" -> if (validTableNumber != null) "Mesa #$validTableNumber" else "En mesa"
            else -> "Recoge en el restaurante"
        }

        val now = System.currentTimeMillis()
        val order = Order(
            id = orderId,
            code = code,
            customer = customer,
            phone = phone,
            deliveryType = deliveryType,
            tableNumber = validTableNumber,
            address = resolvedAddress,
            paymentMethod = paymentMethod,
            notes = notes,
            items = items.map {
                OrderItem(
                    id = it.product.id,
                    name = it.product.name,
                    price = it.product.price,
                    quantity = it.quantity
                )
            },
            subtotal = subtotal,
            deliveryCost = effectiveDelivery,
            total = total,
            status = OrderStatus.PENDIENTE,
            createdAt = now,
            statusHistory = listOf(OrderStatusChange(OrderStatus.PENDIENTE, now))
        )

        knownFirestoreOrderIds.add(order.id)
        dao.insertOrder(OrderEntity.fromDomain(order))
        clearCart()
        pushOrderToFirestore(order)
        order
    }

    suspend fun saveOrderDirect(order: Order) = withContext(Dispatchers.IO) {
        val normalized = if (order.statusHistory.isEmpty()) {
            order.copy(statusHistory = order.effectiveStatusHistory())
        } else {
            order
        }
        dao.insertOrder(OrderEntity.fromDomain(normalized))
        pushOrderToFirestore(normalized)
    }

    suspend fun updateOrderStatus(orderId: String, newStatus: OrderStatus) = withContext(Dispatchers.IO) {
        val existing = dao.getOrderById(orderId)?.toDomain()
        val now = System.currentTimeMillis()
        val nextHistory = if (existing != null) {
            val base = existing.effectiveStatusHistory()
            if (base.lastOrNull()?.status == newStatus) {
                base
            } else {
                base + OrderStatusChange(newStatus, now)
            }
        } else {
            listOf(OrderStatusChange(newStatus, now))
        }

        dao.updateOrderStatusAndHistory(orderId, newStatus.name, nextHistory)
        try {
            val historyPayload = nextHistory.map {
                mapOf("status" to it.status.name, "changedAt" to it.changedAt)
            }
            firestore?.collection("orders")?.document(orderId)?.update(
                mapOf(
                    "status" to newStatus.name,
                    "statusHistory" to historyPayload
                )
            )?.await()
        } catch (e: Exception) {
            Log.w(TAG, "Failed to update order status in cloud: ${e.message}")
        }
    }

    suspend fun deleteOrder(orderId: String) = withContext(Dispatchers.IO) {
        dao.deleteOrder(orderId)
        try {
            firestore?.collection("orders")?.document(orderId)?.delete()?.await()
        } catch (e: Exception) {
            Log.w(TAG, "Failed to delete order from cloud: ${e.message}")
        }
    }

    // Product CRUD
    suspend fun saveProduct(product: Product) = withContext(Dispatchers.IO) {
        val finalId = if (product.id.isBlank()) "p_${System.currentTimeMillis()}" else product.id
        val finalProduct = product.copy(id = finalId)
        dao.insertProduct(ProductEntity.fromDomain(finalProduct))
        pushProductToFirestore(finalProduct)
    }

    suspend fun deleteProduct(productId: String) = withContext(Dispatchers.IO) {
        dao.deleteProduct(productId)
        try {
            firestore?.collection("products")?.document(productId)?.delete()?.await()
        } catch (e: Exception) {
            Log.w(TAG, "Failed to delete product from cloud: ${e.message}")
        }
    }

    suspend fun toggleProductActive(productId: String, currentActive: Boolean) = withContext(Dispatchers.IO) {
        val newActive = !currentActive
        dao.updateProductActive(productId, newActive)
        try {
            firestore?.collection("products")?.document(productId)?.update("active", newActive)?.await()
        } catch (e: Exception) {
            Log.w(TAG, "Failed to toggle active in cloud: ${e.message}")
        }
    }

    suspend fun toggleProductFeatured(productId: String, currentFeatured: Boolean) = withContext(Dispatchers.IO) {
        val newFeatured = !currentFeatured
        dao.updateProductFeatured(productId, newFeatured)
        try {
            firestore?.collection("products")?.document(productId)?.update("featured", newFeatured)?.await()
        } catch (e: Exception) {
            Log.w(TAG, "Failed to toggle featured in cloud: ${e.message}")
        }
    }

    // Category CRUD
    suspend fun saveCategory(category: Category) = withContext(Dispatchers.IO) {
        val finalId = if (category.id.isBlank()) "cat_${System.currentTimeMillis()}" else category.id
        val finalCategory = category.copy(id = finalId)
        dao.insertCategory(CategoryEntity.fromDomain(finalCategory))
        pushCategoryToFirestore(finalCategory)
    }

    suspend fun deleteCategory(categoryId: String) = withContext(Dispatchers.IO) {
        dao.deleteCategory(categoryId)
        try {
            firestore?.collection("categories")?.document(categoryId)?.delete()?.await()
        } catch (e: Exception) {
            Log.w(TAG, "Failed to delete category from cloud: ${e.message}")
        }
    }

    // Daily Menu CRUD
    suspend fun saveDailyMenu(menu: DailyMenu) = withContext(Dispatchers.IO) {
        val finalId = if (menu.id.isBlank()) "m_${System.currentTimeMillis()}" else menu.id
        val finalMenu = menu.copy(id = finalId)
        dao.insertDailyMenu(DailyMenuEntity.fromDomain(finalMenu))
        pushDailyMenuToFirestore(finalMenu)
    }

    suspend fun deleteDailyMenu(menuId: String) = withContext(Dispatchers.IO) {
        dao.deleteDailyMenu(menuId)
        try {
            firestore?.collection("daily_menus")?.document(menuId)?.delete()?.await()
        } catch (e: Exception) {
            Log.w(TAG, "Failed to delete daily menu from cloud: ${e.message}")
        }
    }

    // Settings
    suspend fun saveSettings(newSettings: RestaurantSettings) = withContext(Dispatchers.IO) {
        dao.insertSettings(SettingsEntity.fromDomain(newSettings))
        pushSettingsToFirestore(newSettings)
    }

    // Cloud push helpers
    private suspend fun pushSettingsToFirestore(settings: RestaurantSettings) {
        val fs = firestore ?: return
        try {
            val normalizedSchedule = RestaurantScheduleHelper.normalizeWeeklySchedule(settings.weeklySchedule)
            val schedulePayload = normalizedSchedule.map { day ->
                mapOf(
                    "dayOfWeek" to day.dayOfWeek,
                    "enabled" to day.enabled,
                    "openTime" to day.openTime,
                    "closeTime" to day.closeTime
                )
            }
            val map = mapOf(
                "name" to settings.name,
                "tagline" to settings.tagline,
                "description" to settings.description,
                "logo" to settings.logo,
                "heroImage" to settings.heroImage,
                "aboutImage" to settings.aboutImage,
                "phone" to settings.phone,
                "whatsapp" to settings.whatsapp,
                "address" to settings.address,
                "hours" to settings.hours,
                "weeklySchedule" to schedulePayload,
                "email" to settings.email,
                "deliveryCost" to settings.deliveryCost,
                "currency" to settings.currency,
                "payments" to settings.payments,
                "instagram" to settings.instagram,
                "facebook" to settings.facebook,
                "tiktok" to settings.tiktok,
                "adminPin" to settings.adminPin,
                "tableCount" to settings.tableCount.coerceIn(0, 200)
            )
            fs.collection("settings").document("general").set(map).await()
        } catch (e: Exception) {
            Log.w(TAG, "Failed to push settings to cloud: ${e.message}")
        }
    }

    private suspend fun pushCategoryToFirestore(category: Category) {
        val fs = firestore ?: return
        try {
            val map = mapOf(
                "id" to category.id,
                "name" to category.name,
                "order" to category.order
            )
            fs.collection("categories").document(category.id).set(map).await()
        } catch (e: Exception) {
            Log.w(TAG, "Failed to push category to cloud: ${e.message}")
        }
    }

    private suspend fun pushProductToFirestore(product: Product) {
        val fs = firestore ?: return
        try {
            val map = mapOf(
                "id" to product.id,
                "name" to product.name,
                "categoryId" to product.categoryId,
                "price" to product.price,
                "description" to product.description,
                "ingredients" to product.ingredients,
                "image" to product.image,
                "active" to product.active,
                "featured" to product.featured,
                "stock" to product.stock?.coerceAtLeast(0),
                "lowStockThreshold" to product.effectiveLowStockThreshold()
            )
            fs.collection("products").document(product.id).set(map).await()
        } catch (e: Exception) {
            Log.w(TAG, "Failed to push product to cloud: ${e.message}")
        }
    }

    private suspend fun pushDailyMenuToFirestore(menu: DailyMenu) {
        val fs = firestore ?: return
        try {
            val map = mapOf(
                "id" to menu.id,
                "date" to menu.date,
                "name" to menu.name,
                "image" to menu.image,
                "sopa" to menu.sopa,
                "principio" to menu.principio,
                "proteina" to menu.proteina,
                "acompanamientos" to menu.acompanamientos,
                "ensalada" to menu.ensalada,
                "bebida" to menu.bebida,
                "price" to menu.price,
                "available" to menu.available
            )
            fs.collection("daily_menus").document(menu.id).set(map).await()
        } catch (e: Exception) {
            Log.w(TAG, "Failed to push daily menu to cloud: ${e.message}")
        }
    }

    private suspend fun pushOrderToFirestore(order: Order) {
        val fs = firestore ?: return
        try {
            val itemsList = order.items.map {
                mapOf(
                    "id" to it.id,
                    "name" to it.name,
                    "price" to it.price,
                    "quantity" to it.quantity
                )
            }
            val historyPayload = order.effectiveStatusHistory().map {
                mapOf(
                    "status" to it.status.name,
                    "changedAt" to it.changedAt
                )
            }
            val map = mapOf(
                "id" to order.id,
                "code" to order.code,
                "customer" to order.customer,
                "phone" to order.phone,
                "deliveryType" to order.deliveryType,
                "tableNumber" to order.tableNumber,
                "address" to order.address,
                "paymentMethod" to order.paymentMethod,
                "notes" to order.notes,
                "items" to itemsList,
                "subtotal" to order.subtotal,
                "deliveryCost" to order.deliveryCost,
                "total" to order.total,
                "status" to order.status.name,
                "createdAt" to order.createdAt,
                "statusHistory" to historyPayload
            )
            fs.collection("orders").document(order.id).set(map).await()
        } catch (e: Exception) {
            Log.w(TAG, "Failed to push order to cloud: ${e.message}")
        }
    }
}
