package com.example

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextReplacement
import com.example.data.models.Category
import com.example.data.models.Order
import com.example.data.models.OrderItem
import com.example.data.models.OrderStatus
import com.example.data.models.Product
import com.example.data.models.RestaurantSettings
import com.example.ui.components.MenuDishListCard
import com.example.ui.components.ProductCard
import com.example.ui.screens.admin.ProductEditDialog
import com.example.ui.screens.client.ClientOrderStatusScreen
import com.example.ui.screens.client.clientStatusCopy
import com.example.ui.screens.client.findClientOrders
import com.example.ui.theme.MyApplicationTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class ProductStockAndClientOrderStatusTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    private val sampleCategory = Category(id = "cat_1", name = "Platos fuertes", order = 0)

    private val sampleSettings = RestaurantSettings(
        name = "La Casona Gourmet",
        currency = "$",
        whatsapp = "+573005199637"
    )

    @Test
    fun `product stock helper detects low stock and out of stock thresholds`() {
        val unlimited = Product(id = "p1", name = "Ajiaco", categoryId = "cat_1", price = 30000.0, description = "Sopa")
        assertFalse(unlimited.isLowStock())
        assertFalse(unlimited.isOutOfStock())

        val healthy = unlimited.copy(stock = 12, lowStockThreshold = 5)
        assertFalse(healthy.isLowStock())
        assertFalse(healthy.isOutOfStock())

        val low = unlimited.copy(stock = 3, lowStockThreshold = 5)
        assertTrue(low.isLowStock())
        assertFalse(low.isOutOfStock())

        val zero = unlimited.copy(stock = 0, lowStockThreshold = 5)
        assertFalse(zero.isLowStock())
        assertTrue(zero.isOutOfStock())
    }

    @Test
    fun `product edit dialog enables stock tracking and saves stock and threshold`() {
        var savedProduct: Product? = null

        composeTestRule.setContent {
            MyApplicationTheme {
                ProductEditDialog(
                    initialProduct = null,
                    categories = listOf(sampleCategory),
                    onDismiss = {},
                    onSave = { savedProduct = it }
                )
            }
        }

        composeTestRule.onNodeWithTag("product_edit_name").performTextInput("Salmón Grill")
        composeTestRule.onNodeWithTag("product_edit_price").performTextInput("45000")
        composeTestRule.onNodeWithTag("product_edit_stock_toggle").performScrollTo().performClick()
        composeTestRule.onNodeWithTag("product_edit_stock_input").performScrollTo().performTextReplacement("4")
        composeTestRule.onNodeWithTag("product_edit_low_stock_threshold_input").performScrollTo().performTextReplacement("6")
        composeTestRule.onNodeWithTag("product_edit_stock_status_badge").performScrollTo().assertIsDisplayed()
        composeTestRule.onNodeWithTag("save_product_button").performScrollTo().performClick()

        assertEquals(4, savedProduct?.stock)
        assertEquals(6, savedProduct?.lowStockThreshold)
    }

    @Test
    fun `menu dish list card shows low stock alert badge`() {
        val lowStockDish = Product(
            id = "p_low",
            name = "Ceviche Clásico",
            categoryId = "cat_1",
            price = 34000.0,
            description = "Pescado fresco en limón",
            active = true,
            stock = 2,
            lowStockThreshold = 5
        )

        composeTestRule.setContent {
            MyApplicationTheme {
                MenuDishListCard(
                    product = lowStockDish,
                    categoryName = "Entradas",
                    currency = "$",
                    onAddToCart = {},
                    onClickDetail = {}
                )
            }
        }

        composeTestRule.onNodeWithTag("dish_low_stock_alert_p_low", useUnmergedTree = true).assertIsDisplayed()
    }

    @Test
    fun `product card disables add button when stock reaches zero`() {
        val outStockDish = Product(
            id = "p_out",
            name = "Parrillada Especial",
            categoryId = "cat_1",
            price = 52000.0,
            description = "Cortes seleccionados",
            active = true,
            stock = 0,
            lowStockThreshold = 5
        )

        composeTestRule.setContent {
            MyApplicationTheme {
                ProductCard(
                    product = outStockDish,
                    currency = "$",
                    onAddToCart = {},
                    onClickDetail = {}
                )
            }
        }

        composeTestRule.onNodeWithTag("add_button_p_out", useUnmergedTree = true).assertIsNotEnabled()
    }

    @Test
    fun `client order status lookup and screen display live order status and search`() {
        val orderInPrep = Order(
            id = "ord_100",
            code = "0100",
            customer = "Valentina Rojas",
            phone = "3157778899",
            deliveryType = "mesa",
            tableNumber = 2,
            address = "Mesa #2",
            paymentMethod = "Nequi",
            items = listOf(OrderItem("p1", "Ajiaco", 30000.0, 2)),
            subtotal = 60000.0,
            deliveryCost = 0.0,
            total = 60000.0,
            status = OrderStatus.PREPARACION,
            createdAt = 1764000000000L
        )
        val orderReady = orderInPrep.copy(
            id = "ord_101",
            code = "0101",
            customer = "Andrés Silva",
            phone = "3004445566",
            status = OrderStatus.CAMINO
        )

        val lookup = findClientOrders(listOf(orderInPrep, orderReady), listOf("ord_100"), "#0101")
        assertEquals("ord_101", lookup.defaultOrder?.id)
        assertTrue(clientStatusCopy(orderReady).headline.contains("Mesa #2"))

        var selectedId: String? = "ord_100"
        composeTestRule.setContent {
            MyApplicationTheme {
                ClientOrderStatusScreen(
                    orders = listOf(orderInPrep, orderReady),
                    trackedOrderIds = listOf("ord_100"),
                    selectedOrderId = selectedId,
                    settings = sampleSettings,
                    onSelectOrder = { selectedId = it },
                    onRefresh = {}
                )
            }
        }

        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("client_order_status_screen")
            .performScrollToNode(hasTestTag("client_order_status_card_ord_100"))
        composeTestRule.onNodeWithTag("client_order_status_card_ord_100").assertIsDisplayed()
        composeTestRule.onNodeWithTag("client_order_status_headline").assertIsDisplayed()
        composeTestRule.onNodeWithTag("order_status_timeline").assertIsDisplayed()

        // Search another order by code
        composeTestRule.onNodeWithTag("client_order_status_screen")
            .performScrollToNode(hasTestTag("client_order_search_input"))
        composeTestRule.onNodeWithTag("client_order_search_input").performTextInput("0101")
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("client_order_status_screen")
            .performScrollToNode(hasTestTag("client_order_status_card_ord_101"))
        composeTestRule.onNodeWithTag("client_order_status_card_ord_101").assertIsDisplayed()
        composeTestRule.onNodeWithText("¡Listo para servir en tu Mesa #2!").assertIsDisplayed()
    }
}
