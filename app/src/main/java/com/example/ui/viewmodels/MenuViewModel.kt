package com.example.ui.viewmodels

import android.content.Context
import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.example.R
import com.example.data.models.CartItem
import com.example.data.models.Product
import com.example.data.repository.FirestoreMenuRepository
import com.example.data.repository.FirestoreOperationType
import com.example.data.repository.MenuRepository
import com.example.data.repository.handleFirestoreError
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.onStart
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

sealed interface MenuUiState {
    data object Loading : MenuUiState
    data class Success(val products: List<Product>) : MenuUiState
    data class Error(val message: String) : MenuUiState
}

data class CartState(
    val items: List<CartItem> = emptyList()
) {
    val itemCount: Int get() = items.sumOf { it.quantity }
    val totalAmount: Double get() = items.sumOf { it.total }
    val isEmpty: Boolean get() = items.isEmpty()
}

@OptIn(ExperimentalCoroutinesApi::class)
class MenuViewModel(
    private val repository: MenuRepository
) : ViewModel() {

    private val retryTrigger = MutableStateFlow(0)

    private val _selectedCategoryId = MutableStateFlow("all")
    val selectedCategoryId: StateFlow<String> = _selectedCategoryId.asStateFlow()

    private val _searchQuery = MutableStateFlow("")
    val searchQuery: StateFlow<String> = _searchQuery.asStateFlow()

    private val _cartState = MutableStateFlow(CartState())
    val cartState: StateFlow<CartState> = _cartState.asStateFlow()

    val cartItems: StateFlow<List<CartItem>> = cartState
        .map { it.items }
        .stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())

    val cartTotal: StateFlow<Double> = cartState
        .map { it.totalAmount }
        .stateIn(viewModelScope, SharingStarted.Eagerly, 0.0)

    val cartItemCount: StateFlow<Int> = cartState
        .map { it.itemCount }
        .stateIn(viewModelScope, SharingStarted.Eagerly, 0)

    private val _toastEvent = MutableSharedFlow<String>()
    val toastEvent: SharedFlow<String> = _toastEvent.asSharedFlow()

    val uiState: StateFlow<MenuUiState> = retryTrigger
        .flatMapLatest {
            repository.observeProducts()
                .map<List<Product>, MenuUiState> { productList ->
                    MenuUiState.Success(productList)
                }
                .onStart { emit(MenuUiState.Loading) }
                .catch { error ->
                    val firestoreError = generateSequence(error) { it.cause }
                        .filterIsInstance<FirebaseFirestoreException>()
                        .firstOrNull()
                    if (firestoreError == null && error is CancellationException) throw error
                    val rootError = firestoreError ?: error
                    handleFirestoreError(
                        rootError,
                        FirestoreOperationType.LIST,
                        FirestoreMenuRepository.PRODUCTS_COLLECTION
                    )
                    Log.w(TAG, "Error observing Firestore products", rootError)
                    emit(
                        MenuUiState.Error(
                            rootError.localizedMessage ?: "No se pudieron cargar los productos del menú"
                        )
                    )
                }
        }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = MenuUiState.Loading
        )

    val products: StateFlow<List<Product>> = uiState
        .map { state ->
            when (state) {
                is MenuUiState.Success -> state.products
                is MenuUiState.Loading, is MenuUiState.Error -> emptyList()
            }
        }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = emptyList()
        )

    val filteredProducts: StateFlow<List<Product>> = combine(
        products,
        selectedCategoryId,
        searchQuery
    ) { allProducts, catId, query ->
        allProducts
            .filter { it.active }
            .filter { catId == "all" || it.categoryId == catId }
            .filter { product ->
                if (query.isBlank()) {
                    true
                } else {
                    product.name.contains(query, ignoreCase = true) ||
                        product.description.contains(query, ignoreCase = true) ||
                        product.ingredients.contains(query, ignoreCase = true)
                }
            }
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
        initialValue = emptyList()
    )

    fun setSelectedCategory(categoryId: String) {
        _selectedCategoryId.value = categoryId
    }

    fun setSearchQuery(query: String) {
        _searchQuery.value = query
    }

    fun retry() {
        retryTrigger.value += 1
    }

    fun addToCart(product: Product, quantity: Int = 1) {
        if (product.isOutOfStock() || quantity <= 0) return
        val stockLimit = product.stock
        _cartState.update { current ->
            val updatedItems = current.items.toMutableList()
            val existingIndex = updatedItems.indexOfFirst { it.product.id == product.id }
            if (existingIndex >= 0) {
                val existing = updatedItems[existingIndex]
                val nextQty = existing.quantity + quantity
                val capped = if (stockLimit != null) nextQty.coerceAtMost(stockLimit) else nextQty
                updatedItems[existingIndex] = existing.copy(product = product, quantity = capped)
            } else {
                val initialQty = if (stockLimit != null) quantity.coerceAtMost(stockLimit) else quantity
                updatedItems.add(CartItem(product = product, quantity = initialQty))
            }
            CartState(items = updatedItems)
        }
        viewModelScope.launch {
            _toastEvent.emit("${product.name} agregado al pedido")
        }
    }

    fun updateCartQuantity(productId: String, delta: Int) {
        _cartState.update { current ->
            val updatedItems = current.items.toMutableList()
            val index = updatedItems.indexOfFirst { it.product.id == productId }
            if (index >= 0) {
                val item = updatedItems[index]
                val rawQuantity = item.quantity + delta
                val stockLimit = item.product.stock
                val newQuantity = if (stockLimit != null) rawQuantity.coerceAtMost(stockLimit) else rawQuantity
                if (newQuantity <= 0) {
                    updatedItems.removeAt(index)
                } else {
                    updatedItems[index] = item.copy(quantity = newQuantity)
                }
            }
            CartState(items = updatedItems)
        }
    }

    fun removeFromCart(productId: String) {
        _cartState.update { current ->
            CartState(items = current.items.filterNot { it.product.id == productId })
        }
    }

    fun clearCart() {
        _cartState.value = CartState()
    }

    companion object {
        private const val TAG = "MenuViewModel"
        private const val STOP_TIMEOUT_MILLIS = 5000L

        fun provideFactory(context: Context): ViewModelProvider.Factory = viewModelFactory {
            initializer {
                val appContext = context.applicationContext
                val databaseId = appContext.getString(R.string.firestore_database_id)
                val db = FirebaseFirestore.getInstance(databaseId)
                MenuViewModel(FirestoreMenuRepository(db))
            }
        }
    }
}
