package com.example

import com.example.data.models.Product
import com.example.data.repository.MenuRepository
import com.example.ui.viewmodels.MenuUiState
import com.example.ui.viewmodels.MenuViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class MenuViewModelTest {

    private val testDispatcher = StandardTestDispatcher()

    @Before
    fun setUp() {
        Dispatchers.setMain(testDispatcher)
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    @Test
    fun `products and filteredProducts reflect real time updates and filters`() = runTest {
        val stream = MutableSharedFlow<List<Product>>(replay = 1)
        val fakeRepo = object : MenuRepository {
            override fun observeProducts(): Flow<List<Product>> = stream
            override suspend fun fetchProductsOnce(): Result<List<Product>> = Result.success(emptyList())
        }
        val viewModel = MenuViewModel(fakeRepo)

        val collectJob = backgroundScope.launch {
            viewModel.uiState.collect {}
        }
        val productsJob = backgroundScope.launch {
            viewModel.products.collect {}
        }
        val filteredJob = backgroundScope.launch {
            viewModel.filteredProducts.collect {}
        }

        advanceUntilIdle()
        assertEquals(MenuUiState.Loading, viewModel.uiState.value)

        val p1 = Product(id = "p1", name = "Bruschettas", categoryId = "cat_entradas", price = 14000.0, description = "Pan tostado", active = true)
        val p2 = Product(id = "p2", name = "Lomo al trapo", categoryId = "cat_fuertes", price = 42000.0, description = "Res asada", active = true)
        val p3 = Product(id = "p3", name = "Agotado", categoryId = "cat_fuertes", price = 10000.0, description = "No disponible", active = false)

        stream.emit(listOf(p1, p2, p3))
        advanceUntilIdle()

        assertEquals(listOf(p1, p2, p3), viewModel.products.value)
        assertEquals(listOf(p1, p2), viewModel.filteredProducts.value)
        assertTrue(viewModel.uiState.value is MenuUiState.Success)

        // Real-time update from Firestore
        val p4 = Product(id = "p4", name = "Ceviche", categoryId = "cat_entradas", price = 25000.0, description = "Fresco", active = true)
        stream.emit(listOf(p1, p2, p3, p4))
        advanceUntilIdle()
        assertEquals(listOf(p1, p2, p3, p4), viewModel.products.value)

        // Category filter
        viewModel.setSelectedCategory("cat_entradas")
        advanceUntilIdle()
        assertEquals(listOf(p1, p4), viewModel.filteredProducts.value)

        // Search query filter
        viewModel.setSearchQuery("ceviche")
        advanceUntilIdle()
        assertEquals(listOf(p4), viewModel.filteredProducts.value)

        collectJob.cancel()
        productsJob.cancel()
        filteredJob.cancel()
    }

    @Test
    fun `errors surface as MenuUiState Error and retry recovers`() = runTest {
        var shouldFail = true
        val sample = Product(id = "p1", name = "Ajiaco", categoryId = "cat_sopas", price = 22000.0, description = "Sopa tradicional", active = true)
        val fakeRepo = object : MenuRepository {
            override fun observeProducts(): Flow<List<Product>> = flow {
                if (shouldFail) {
                    throw IllegalStateException("Firestore unavailable")
                } else {
                    emit(listOf(sample))
                }
            }

            override suspend fun fetchProductsOnce(): Result<List<Product>> = Result.success(listOf(sample))
        }

        val viewModel = MenuViewModel(fakeRepo)
        val uiJob = backgroundScope.launch { viewModel.uiState.collect {} }
        val prodJob = backgroundScope.launch { viewModel.products.collect {} }

        advanceUntilIdle()
        val errorState = viewModel.uiState.value
        assertTrue(errorState is MenuUiState.Error)
        assertEquals("Firestore unavailable", (errorState as MenuUiState.Error).message)
        assertEquals(emptyList<Product>(), viewModel.products.value)

        shouldFail = false
        viewModel.retry()
        advanceUntilIdle()

        assertEquals(MenuUiState.Success(listOf(sample)), viewModel.uiState.value)
        assertEquals(listOf(sample), viewModel.products.value)

        uiJob.cancel()
        prodJob.cancel()
    }

    @Test
    fun `cart state adds updates removes and clears items accurately`() = runTest {
        val fakeRepo = object : MenuRepository {
            override fun observeProducts(): Flow<List<Product>> = flow { emit(emptyList()) }
            override suspend fun fetchProductsOnce(): Result<List<Product>> = Result.success(emptyList())
        }
        val viewModel = MenuViewModel(fakeRepo)

        val p1 = Product(id = "p1", name = "Bruschettas", categoryId = "cat_entradas", price = 14000.0, description = "Entrada", active = true)
        val p2 = Product(id = "p2", name = "Lomo al trapo", categoryId = "cat_fuertes", price = 42000.0, description = "Fuerte", active = true)
        val inactive = Product(id = "p3", name = "Agotado", categoryId = "cat_fuertes", price = 10000.0, description = "Agotado", active = false)

        assertTrue(viewModel.cartState.value.isEmpty)
        assertEquals(0, viewModel.cartItemCount.value)
        assertEquals(0.0, viewModel.cartTotal.value, 0.01)

        viewModel.addToCart(inactive)
        advanceUntilIdle()
        assertTrue(viewModel.cartState.value.isEmpty)

        viewModel.addToCart(p1, quantity = 2)
        viewModel.addToCart(p2)
        advanceUntilIdle()
        assertEquals(3, viewModel.cartItemCount.value)
        assertEquals(70000.0, viewModel.cartTotal.value, 0.01)

        viewModel.updateCartQuantity("p1", -1)
        advanceUntilIdle()
        assertEquals(2, viewModel.cartItemCount.value)
        assertEquals(56000.0, viewModel.cartTotal.value, 0.01)

        viewModel.removeFromCart("p2")
        advanceUntilIdle()
        assertEquals(1, viewModel.cartItemCount.value)
        assertEquals(14000.0, viewModel.cartTotal.value, 0.01)

        viewModel.clearCart()
        advanceUntilIdle()
        assertTrue(viewModel.cartState.value.isEmpty)
        assertEquals(0, viewModel.cartItemCount.value)
        assertEquals(0.0, viewModel.cartTotal.value, 0.01)
    }
}
