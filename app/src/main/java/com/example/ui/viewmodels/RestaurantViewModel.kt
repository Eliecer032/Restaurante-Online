package com.example.ui.viewmodels

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.local.RestaurantDatabase
import com.example.data.models.CartItem
import com.example.data.models.Category
import com.example.data.models.DailyMenu
import com.example.data.models.DefaultData
import com.example.data.models.FirestoreSyncState
import com.example.data.models.Order
import com.example.data.models.OrderItem
import com.example.data.models.OrderStatus
import com.example.data.models.Product
import com.example.data.models.RestaurantSettings
import com.example.data.repository.RestaurantRepository
import com.example.util.SoundHelper
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

enum class AdminSection(val title: String) {
    DASHBOARD("Panel de control"),
    NOTIFICATIONS("Notificaciones"),
    PRODUCTS("Carta"),
    CATEGORIES("Categorías"),
    MENUS("Menú del día"),
    ORDERS("Pedidos"),
    TABLES("Mesas"),
    SCHEDULE("Horarios"),
    SETTINGS("Configuración")
}

class RestaurantViewModel(application: Application) : AndroidViewModel(application) {

    private val db = RestaurantDatabase.getInstance(application)
    private val repository = RestaurantRepository(db.restaurantDao(), application)

    val settings: StateFlow<RestaurantSettings> = repository.settings
        .stateIn(viewModelScope, SharingStarted.Eagerly, RestaurantSettings())

    val categories: StateFlow<List<Category>> = repository.categories
        .stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())

    val products: StateFlow<List<Product>> = repository.products
        .stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())

    val dailyMenus: StateFlow<List<DailyMenu>> = repository.dailyMenus
        .stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())

    val orders: StateFlow<List<Order>> = repository.orders
        .stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())

    val syncState: StateFlow<FirestoreSyncState> = repository.syncState

    val cart: StateFlow<List<CartItem>> = repository.cart

    // Search and filter
    private val _selectedCategoryId = MutableStateFlow("all")
    val selectedCategoryId: StateFlow<String> = _selectedCategoryId.asStateFlow()

    private val _homeSelectedCategoryId = MutableStateFlow("all")
    val homeSelectedCategoryId: StateFlow<String> = _homeSelectedCategoryId.asStateFlow()

    private val _searchQuery = MutableStateFlow("")
    val searchQuery: StateFlow<String> = _searchQuery.asStateFlow()

    // Filtered products for client menu
    val filteredProducts: StateFlow<List<Product>> = combine(
        products,
        selectedCategoryId,
        searchQuery
    ) { allProducts, catId, query ->
        allProducts
            .filter { it.active }
            .filter { catId == "all" || it.categoryId == catId }
            .filter {
                if (query.isBlank()) true
                else {
                    it.name.contains(query, ignoreCase = true) ||
                    it.description.contains(query, ignoreCase = true) ||
                    it.ingredients.contains(query, ignoreCase = true)
                }
            }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Filtered active products for the main Home screen menu list
    val homeFilteredProducts: StateFlow<List<Product>> = combine(
        products,
        homeSelectedCategoryId
    ) { allProducts, catId ->
        allProducts
            .filter { it.active }
            .filter { catId == "all" || it.categoryId == catId }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Admin state
    private val _isAdmin = MutableStateFlow(false)
    val isAdmin: StateFlow<Boolean> = _isAdmin.asStateFlow()

    private val _adminSection = MutableStateFlow(AdminSection.DASHBOARD)
    val adminSection: StateFlow<AdminSection> = _adminSection.asStateFlow()

    private val _soundEnabled = MutableStateFlow(true)
    val soundEnabled: StateFlow<Boolean> = _soundEnabled.asStateFlow()

    private val _autoRefreshOrdersEnabled = MutableStateFlow(true)
    val autoRefreshOrdersEnabled: StateFlow<Boolean> = _autoRefreshOrdersEnabled.asStateFlow()

    private val _isRefreshingOrders = MutableStateFlow(false)
    val isRefreshingOrders: StateFlow<Boolean> = _isRefreshingOrders.asStateFlow()

    private val _lastOrdersSyncedAt = MutableStateFlow(System.currentTimeMillis())
    val lastOrdersSyncedAt: StateFlow<Long> = _lastOrdersSyncedAt.asStateFlow()

    private val _secondsUntilOrdersRefresh = MutableStateFlow(60)
    val secondsUntilOrdersRefresh: StateFlow<Int> = _secondsUntilOrdersRefresh.asStateFlow()

    // UI Snackbars/Toast messages
    private val _toastEvent = MutableSharedFlow<String>()
    val toastEvent: SharedFlow<String> = _toastEvent.asSharedFlow()

    // Persisted customer tracked order IDs for real-time status lookup
    private val clientPrefs = application.getSharedPreferences("ro_client_prefs", android.content.Context.MODE_PRIVATE)
    private val _trackedCustomerOrderIds = MutableStateFlow<List<String>>(loadTrackedOrderIds())
    val trackedCustomerOrderIds: StateFlow<List<String>> = _trackedCustomerOrderIds.asStateFlow()

    // Incoming Firestore order alerts for Admin visual + audio notification banner
    private val _incomingOrderAlerts = MutableStateFlow<List<Order>>(emptyList())
    val incomingOrderAlerts: StateFlow<List<Order>> = _incomingOrderAlerts.asStateFlow()

    // Track notified orders
    private val notifiedOrderIds = mutableSetOf<String>()
    private var initialSyncDone = false

    private fun loadTrackedOrderIds(): List<String> {
        val raw = clientPrefs.getString("tracked_order_ids", null).orEmpty()
        return raw.split(",").map { it.trim() }.filter { it.isNotBlank() }
    }

    fun trackCustomerOrder(orderId: String) {
        val clean = orderId.trim()
        if (clean.isBlank()) return
        val updated = (listOf(clean) + _trackedCustomerOrderIds.value.filter { it != clean }).take(12)
        _trackedCustomerOrderIds.value = updated
        clientPrefs.edit().putString("tracked_order_ids", updated.joinToString(",")).apply()
    }

    init {
        viewModelScope.launch {
            repository.incomingFirestoreOrders.collect { arrivedOrders ->
                handleIncomingOrders(arrivedOrders, fromFirestore = true)
            }
        }

        viewModelScope.launch {
            orders.collect { orderList ->
                _lastOrdersSyncedAt.value = System.currentTimeMillis()
                if (!initialSyncDone) {
                    orderList.forEach { notifiedOrderIds.add(it.id) }
                    initialSyncDone = true
                } else {
                    val newOrders = orderList.filter {
                        it.status == OrderStatus.PENDIENTE && !notifiedOrderIds.contains(it.id)
                    }
                    if (newOrders.isNotEmpty()) {
                        handleIncomingOrders(newOrders, fromFirestore = false)
                    }
                }
            }
        }

        viewModelScope.launch {
            while (isActive) {
                delay(1000L)
                if (_isAdmin.value && _autoRefreshOrdersEnabled.value && !_isRefreshingOrders.value) {
                    val next = _secondsUntilOrdersRefresh.value - 1
                    if (next <= 0) {
                        _secondsUntilOrdersRefresh.value = 60
                        refreshOrdersNow(manual = false)
                    } else {
                        _secondsUntilOrdersRefresh.value = next
                    }
                }
            }
        }
    }

    private suspend fun handleIncomingOrders(arrivedOrders: List<Order>, fromFirestore: Boolean) {
        val unalerted = arrivedOrders.filter { !notifiedOrderIds.contains(it.id) }
        if (unalerted.isEmpty()) return

        unalerted.forEach { notifiedOrderIds.add(it.id) }
        val alertCandidates = if (fromFirestore) {
            unalerted
        } else {
            unalerted.filter { it.status == OrderStatus.PENDIENTE }
        }
        if (alertCandidates.isEmpty()) return

        if (_isAdmin.value) {
            if (_soundEnabled.value) {
                SoundHelper.playOrderBeep()
                SoundHelper.vibrate(getApplication())
            }
            val updatedAlerts = (alertCandidates + _incomingOrderAlerts.value)
                .distinctBy { it.id }
                .take(10)
            _incomingOrderAlerts.value = updatedAlerts

            val first = alertCandidates.first()
            val tableSuffix = if (first.deliveryType == "mesa" && (first.tableNumber ?: 0) > 0) {
                " · Mesa #${first.tableNumber}"
            } else {
                ""
            }
            _toastEvent.emit("🔔 Nuevo pedido #${first.code} · ${first.customer}$tableSuffix")
        }
    }

    fun dismissIncomingOrderAlert(orderId: String) {
        _incomingOrderAlerts.value = _incomingOrderAlerts.value.filterNot { it.id == orderId }
    }

    fun clearIncomingOrderAlerts() {
        _incomingOrderAlerts.value = emptyList()
    }

    fun setSelectedCategory(catId: String) {
        _selectedCategoryId.value = catId
    }

    fun setHomeSelectedCategory(catId: String) {
        _homeSelectedCategoryId.value = catId
    }

    fun refreshFromFirestore() {
        viewModelScope.launch {
            repository.refreshFromFirestore()
        }
    }

    fun refreshOrdersNow(manual: Boolean = true) {
        if (_isRefreshingOrders.value) return
        viewModelScope.launch {
            _isRefreshingOrders.value = true
            try {
                repository.refreshFromFirestore()
                _lastOrdersSyncedAt.value = System.currentTimeMillis()
                _secondsUntilOrdersRefresh.value = 60
                if (manual) {
                    _toastEvent.emit("Pedidos actualizados")
                }
            } finally {
                _isRefreshingOrders.value = false
            }
        }
    }

    fun toggleAutoRefreshOrders() {
        val next = !_autoRefreshOrdersEnabled.value
        _autoRefreshOrdersEnabled.value = next
        _secondsUntilOrdersRefresh.value = 60
    }

    fun setSearchQuery(query: String) {
        _searchQuery.value = query
    }

    fun addToCart(product: Product) {
        repository.addToCart(product)
        viewModelScope.launch {
            _toastEvent.emit("${product.name} agregado al pedido")
        }
    }

    fun updateCartQuantity(productId: String, delta: Int) {
        repository.updateCartQuantity(productId, delta)
    }

    fun removeFromCart(productId: String) {
        repository.removeFromCart(productId)
    }

    fun clearCart() {
        repository.clearCart()
    }

    fun checkoutOrder(
        customer: String,
        phone: String,
        deliveryType: String,
        tableNumber: Int? = null,
        address: String,
        paymentMethod: String,
        notes: String,
        items: List<CartItem> = cart.value,
        onOrderCreated: (Order) -> Unit
    ) {
        viewModelScope.launch {
            if (items.isEmpty()) {
                _toastEvent.emit("El carrito está vacío")
                return@launch
            }
            val deliveryCost = settings.value.deliveryCost
            val order = repository.createOrder(
                customer = customer,
                phone = phone,
                deliveryType = deliveryType,
                tableNumber = tableNumber,
                address = address,
                paymentMethod = paymentMethod,
                notes = notes,
                items = items,
                deliveryCost = deliveryCost
            )
            trackCustomerOrder(order.id)
            _toastEvent.emit("Pedido #${order.code} creado exitosamente")
            onOrderCreated(order)
        }
    }

    // Admin Auth
    fun loginAdmin(pin: String): Boolean {
        val configuredPin = settings.value.adminPin.ifBlank { "2398" }
        return if (pin.trim() == configuredPin.trim()) {
            _isAdmin.value = true
            viewModelScope.launch {
                _toastEvent.emit("Bienvenido al panel administrativo 👋")
            }
            true
        } else {
            viewModelScope.launch {
                _toastEvent.emit("Contraseña incorrecta")
            }
            false
        }
    }

    fun logoutAdmin() {
        _isAdmin.value = false
        _adminSection.value = AdminSection.DASHBOARD
        clearIncomingOrderAlerts()
        viewModelScope.launch {
            _toastEvent.emit("Sesión cerrada")
        }
    }

    fun setAdminSection(section: AdminSection) {
        _adminSection.value = section
    }

    fun toggleSound() {
        _soundEnabled.value = !_soundEnabled.value
        viewModelScope.launch {
            _toastEvent.emit(if (_soundEnabled.value) "Sonido activado 🔊" else "Sonido desactivado 🔇")
        }
    }

    // Admin Order Status
    fun updateOrderStatus(orderId: String, newStatus: OrderStatus) {
        viewModelScope.launch {
            repository.updateOrderStatus(orderId, newStatus)
            _toastEvent.emit("Estado actualizado a ${newStatus.label}")
        }
    }

    fun deleteOrder(orderId: String) {
        viewModelScope.launch {
            repository.deleteOrder(orderId)
            _toastEvent.emit("Pedido eliminado")
        }
    }

    fun simulateTestOrder() {
        viewModelScope.launch {
            val code = String.format("%04d", (1000..9999).random())
            val testOrder = Order(
                id = "test_${System.currentTimeMillis()}",
                code = code,
                customer = "Cliente de prueba",
                phone = "3000000000",
                deliveryType = "domicilio",
                address = "Calle Demo #123, Apto 201",
                paymentMethod = "Efectivo",
                notes = "Sin cebolla por favor, entregar en recepción.",
                items = listOf(
                    OrderItem(id = "p3", name = "Lomo al trapo", price = 42000.0, quantity = 1),
                    OrderItem(id = "p8", name = "Volcán de chocolate", price = 15000.0, quantity = 1)
                ),
                subtotal = 57000.0,
                deliveryCost = settings.value.deliveryCost,
                total = 57000.0 + settings.value.deliveryCost,
                status = OrderStatus.PENDIENTE,
                createdAt = System.currentTimeMillis()
            )
            repository.saveOrderDirect(testOrder)
        }
    }

    // Admin Product Management
    fun saveProduct(product: Product) {
        viewModelScope.launch {
            repository.saveProduct(product)
            _toastEvent.emit("Plato guardado")
        }
    }

    fun deleteProduct(productId: String) {
        viewModelScope.launch {
            repository.deleteProduct(productId)
            _toastEvent.emit("Plato eliminado")
        }
    }

    fun toggleProductActive(product: Product) {
        viewModelScope.launch {
            repository.toggleProductActive(product.id, product.active)
            _toastEvent.emit(if (!product.active) "Plato disponible" else "Plato no disponible")
        }
    }

    fun toggleProductFeatured(product: Product) {
        viewModelScope.launch {
            repository.toggleProductFeatured(product.id, product.featured)
            _toastEvent.emit(if (!product.featured) "Plato destacado ⭐" else "Quitado de destacados")
        }
    }

    // Admin Category Management
    fun saveCategory(category: Category) {
        viewModelScope.launch {
            repository.saveCategory(category)
            _toastEvent.emit("Categoría guardada")
        }
    }

    fun deleteCategory(categoryId: String) {
        viewModelScope.launch {
            repository.deleteCategory(categoryId)
            _toastEvent.emit("Categoría eliminada")
        }
    }

    // Admin Daily Menu Management
    fun saveDailyMenu(menu: DailyMenu) {
        viewModelScope.launch {
            repository.saveDailyMenu(menu)
            _toastEvent.emit("Menú del día guardado")
        }
    }

    fun deleteDailyMenu(menuId: String) {
        viewModelScope.launch {
            repository.deleteDailyMenu(menuId)
            _toastEvent.emit("Menú eliminado")
        }
    }

    // Admin Settings Management
    fun saveSettings(newSettings: RestaurantSettings) {
        viewModelScope.launch {
            repository.saveSettings(newSettings)
            _toastEvent.emit("Configuración guardada")
        }
    }
}
