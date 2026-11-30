package com.example

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextInput
import com.example.data.models.CartItem
import com.example.data.models.Order
import com.example.data.models.OrderItem
import com.example.data.models.OrderStatus
import com.example.data.models.Product
import com.example.data.models.RestaurantSettings
import com.example.ui.components.OrderStatusTimeline
import com.example.ui.screens.admin.AdminOrdersScreen
import com.example.ui.screens.admin.AdminSettingsScreen
import com.example.ui.screens.client.CheckoutDialog
import com.example.ui.screens.client.activeOrdersByTable
import com.example.ui.theme.MyApplicationTheme
import com.example.util.OrderTicketPrinter
import com.example.util.WhatsAppHelper
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class TablesAndFirestoreAlertTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    private val tableOrder = Order(
        id = "ord_mesa_4",
        code = "0777",
        customer = "Camila Torres",
        phone = "3112223344",
        deliveryType = "mesa",
        tableNumber = 4,
        address = "Mesa #4",
        paymentMethod = "Nequi",
        notes = "Sin picante",
        items = listOf(
            OrderItem(id = "p3", name = "Lomo al trapo", price = 42000.0, quantity = 1)
        ),
        subtotal = 42000.0,
        deliveryCost = 0.0,
        total = 42000.0,
        status = OrderStatus.PENDIENTE,
        createdAt = 1763500000000L
    )

    private val sampleSettings = RestaurantSettings(
        name = "La Casona Gourmet",
        currency = "$",
        tableCount = 5
    )

    @Test
    fun `whatsapp and ticket formats include numbered table for dine-in order`() {
        val waMsg = WhatsAppHelper.buildOrderMessage(tableOrder, "$")
        assertTrue(waMsg.contains("En mesa (Mesa #4)"))
        assertTrue(waMsg.contains("Mesa: #4"))

        val plainTicket = OrderTicketPrinter.buildPlainTextTicket(tableOrder, sampleSettings)
        assertTrue(plainTicket.contains("Entrega: En mesa (Mesa #4)"))
        assertTrue(plainTicket.contains("Mesa: #4"))

        val htmlTicket = OrderTicketPrinter.buildTicketHtml(tableOrder, sampleSettings)
        assertTrue(htmlTicket.contains("En mesa (Mesa #4)"))
        assertTrue(htmlTicket.contains("Mesa #4"))
    }

    @Test
    fun `timeline shows Servido on CAMINO step for dine-in table orders`() {
        composeTestRule.setContent {
            MyApplicationTheme {
                OrderStatusTimeline(order = tableOrder.copy(status = OrderStatus.PREPARACION))
            }
        }
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithText("Servido").assertIsDisplayed()
    }

    @Test
    fun `checkout dialog validates and submits numbered table selection`() {
        var submittedDeliveryType: String? = null
        var submittedTable: Int? = null
        val cart = listOf(
            CartItem(
                product = Product(
                    id = "p3",
                    name = "Lomo al trapo",
                    categoryId = "cat_fuertes",
                    price = 42000.0,
                    description = "Corte premium"
                ),
                quantity = 1
            )
        )

        composeTestRule.setContent {
            MyApplicationTheme {
                CheckoutDialog(
                    cartItems = cart,
                    settings = sampleSettings,
                    onDismiss = {},
                    onSubmit = { _, _, deliveryType, tableNumber, _, _, _ ->
                        submittedDeliveryType = deliveryType
                        submittedTable = tableNumber
                    }
                )
            }
        }

        composeTestRule.onNodeWithTag("checkout_name_input").performTextInput("Camila Torres")
        composeTestRule.onNodeWithTag("checkout_phone_input").performTextInput("3112223344")
        composeTestRule.onNodeWithTag("delivery_option_mesa").performClick()

        composeTestRule.onNodeWithTag("checkout_table_selector_grid").performScrollTo().assertIsDisplayed()
        composeTestRule.onNodeWithTag("checkout_table_btn_3").performScrollTo().performClick()
        composeTestRule.onNodeWithTag("submit_whatsapp_order_button").performScrollTo().performClick()

        assertEquals("mesa", submittedDeliveryType)
        assertEquals(3, submittedTable)
    }

    @Test
    fun `admin settings allows incrementing table count and saves updated value`() {
        var savedSettings: RestaurantSettings? = null

        composeTestRule.setContent {
            MyApplicationTheme {
                AdminSettingsScreen(
                    settings = sampleSettings,
                    onSaveSettings = { savedSettings = it }
                )
            }
        }

        composeTestRule.onNodeWithTag("settings_table_count_plus").performScrollTo().performClick()
        composeTestRule.onNodeWithTag("settings_tables_preview_row").performScrollTo().assertIsDisplayed()
        composeTestRule.onNodeWithTag("save_settings_button").performClick()

        assertEquals(6, savedSettings?.tableCount)
    }

    @Test
    fun `admin orders screen displays numbered table badge and filters by table`() {
        val deliveryOrder = tableOrder.copy(
            id = "ord_dom_1",
            code = "0888",
            customer = "Pedro López",
            deliveryType = "domicilio",
            tableNumber = null,
            address = "Calle 20 #10-15"
        )

        composeTestRule.setContent {
            MyApplicationTheme {
                AdminOrdersScreen(
                    orders = listOf(tableOrder, deliveryOrder),
                    currency = "$",
                    tableCount = 5,
                    onStatusChange = { _, _ -> },
                    onClickOrder = {}
                )
            }
        }

        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("admin_orders_list")
            .performScrollToNode(hasTestTag("admin_order_card_ord_mesa_4"))
        composeTestRule.onNodeWithTag(
            "admin_order_table_badge_ord_mesa_4",
            useUnmergedTree = true
        ).assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_orders_list")
            .performScrollToNode(hasTestTag("admin_orders_service_filter_row"))
        composeTestRule.onNodeWithTag("admin_orders_service_filter_row")
            .performScrollToNode(hasTestTag("admin_orders_table_chip_4"))
        composeTestRule.onNodeWithTag("admin_orders_table_chip_4").performClick()
        composeTestRule.onNodeWithTag("admin_orders_list")
            .performScrollToNode(hasTestTag("admin_order_card_ord_mesa_4"))
        composeTestRule.onNodeWithTag("admin_order_card_ord_mesa_4").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_order_card_ord_dom_1").assertDoesNotExist()
    }

    @Test
    fun `admin incoming firestore order banner triggers view and confirm callbacks`() {
        var viewed = false
        var confirmed = false

        composeTestRule.setContent {
            MyApplicationTheme {
                AdminIncomingOrderBanner(
                    alertOrder = tableOrder,
                    totalAlerts = 1,
                    currency = "$",
                    onView = { viewed = true },
                    onConfirm = { confirmed = true },
                    onDismiss = {}
                )
            }
        }

        composeTestRule.onNodeWithTag("admin_firestore_alert_banner").assertIsDisplayed()
        composeTestRule.onNodeWithText("¡Nuevo pedido recibido desde Firestore!").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_alert_view_button").performClick()
        composeTestRule.onNodeWithTag("admin_alert_confirm_button").performClick()

        assertTrue(viewed)
        assertTrue(confirmed)
    }

    @Test
    fun `checkout dialog shows Pedido en curso and order code on occupied tables`() {
        val completedOrder = tableOrder.copy(
            id = "ord_mesa_1_done",
            code = "0500",
            tableNumber = 1,
            address = "Mesa #1",
            status = OrderStatus.ENTREGADO
        )
        val cancelledOrder = tableOrder.copy(
            id = "ord_mesa_2_cancel",
            code = "0501",
            tableNumber = 2,
            address = "Mesa #2",
            status = OrderStatus.CANCELADO
        )
        val activeMap = activeOrdersByTable(listOf(tableOrder, completedOrder, cancelledOrder))
        assertEquals(setOf(4), activeMap.keys)
        assertEquals("0777", activeMap[4]?.code)

        val cart = listOf(
            CartItem(
                product = Product(
                    id = "p3",
                    name = "Lomo al trapo",
                    categoryId = "cat_fuertes",
                    price = 42000.0,
                    description = "Corte premium"
                ),
                quantity = 1
            )
        )

        composeTestRule.setContent {
            MyApplicationTheme {
                CheckoutDialog(
                    cartItems = cart,
                    settings = sampleSettings,
                    orders = listOf(tableOrder, completedOrder, cancelledOrder),
                    onDismiss = {},
                    onSubmit = { _, _, _, _, _, _, _ -> }
                )
            }
        }

        composeTestRule.onNodeWithTag("delivery_option_mesa").performClick()
        composeTestRule.onNodeWithTag("checkout_table_btn_4").performScrollTo()
        composeTestRule.onNodeWithTag("checkout_table_occupied_badge_4", useUnmergedTree = true)
            .assertIsDisplayed()
        composeTestRule.onNodeWithTag("checkout_table_order_code_4", useUnmergedTree = true)
            .assertIsDisplayed()
        composeTestRule.onNodeWithTag("checkout_table_occupied_badge_1", useUnmergedTree = true)
            .assertDoesNotExist()

        composeTestRule.onNodeWithTag("checkout_table_btn_4").performClick()
        composeTestRule.onNodeWithTag("checkout_table_occupied_notice")
            .performScrollTo()
            .assertIsDisplayed()
    }
}
