package com.example

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performScrollTo
import com.example.data.models.Order
import com.example.data.models.OrderItem
import com.example.data.models.OrderStatus
import com.example.data.models.RestaurantSettings
import com.example.ui.screens.admin.OrderTicketPreviewDialog
import com.example.ui.theme.MyApplicationTheme
import com.example.util.OrderTicketPrinter
import com.example.util.WhatsAppHelper
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class OrderTicketPrinterTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    private val sampleSettings = RestaurantSettings(
        name = "La Casona Gourmet",
        address = "Calle 10 #25-30",
        phone = "+57 601 555 0134",
        currency = "$"
    )

    private val sampleOrder = Order(
        id = "ord_1",
        code = "0104",
        customer = "María Gómez",
        phone = "3009876543",
        deliveryType = "domicilio",
        address = "Carrera 15 #80-20",
        paymentMethod = "Nequi",
        notes = "Sin cebolla por favor",
        items = listOf(
            OrderItem(id = "p1", name = "Bandeja Paisa", price = 32000.0, quantity = 2),
            OrderItem(id = "p2", name = "Limonada de Coco", price = 9000.0, quantity = 1)
        ),
        subtotal = 73000.0,
        deliveryCost = 6000.0,
        total = 79000.0,
        status = OrderStatus.CONFIRMADO,
        createdAt = 1763500000000L
    )

    @Test
    fun `plain text ticket includes restaurant name, items and totals`() {
        val text = OrderTicketPrinter.buildPlainTextTicket(sampleOrder, sampleSettings)

        assertTrue(text.contains("LA CASONA GOURMET"))
        assertTrue(text.contains("TICKET PEDIDO #0104"))
        assertTrue(text.contains("2x Bandeja Paisa"))
        assertTrue(text.contains("1x Limonada de Coco"))
        assertTrue(text.contains(WhatsAppHelper.formatMoney(73000.0, "$")))
        assertTrue(text.contains(WhatsAppHelper.formatMoney(6000.0, "$")))
        assertTrue(text.contains(WhatsAppHelper.formatMoney(79000.0, "$")))
    }

    @Test
    fun `html ticket escapes special characters and renders summary`() {
        val unsafeOrder = sampleOrder.copy(
            customer = "<script>alert(1)</script>",
            notes = "A & B"
        )
        val html = OrderTicketPrinter.buildTicketHtml(unsafeOrder, sampleSettings)

        assertTrue(html.contains("La Casona Gourmet"))
        assertTrue(html.contains("Bandeja Paisa"))
        assertTrue(html.contains("&lt;script&gt;alert(1)&lt;/script&gt;"))
        assertTrue(html.contains("A &amp; B"))
        assertFalse(html.contains("<script>alert(1)</script>"))
    }

    @Test
    fun `ticket preview dialog displays restaurant name, order items, totals and print button`() {
        val secondOrder = sampleOrder.copy(id = "ord_2", code = "0105", customer = "Carlos Ruiz")

        composeTestRule.setContent {
            MyApplicationTheme {
                OrderTicketPreviewDialog(
                    orders = listOf(sampleOrder, secondOrder),
                    selectedOrder = sampleOrder,
                    settings = sampleSettings,
                    onSelectOrder = {},
                    onDismiss = {}
                )
            }
        }

        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("order_ticket_preview_dialog").assertIsDisplayed()
        composeTestRule.onNodeWithTag("ticket_order_selector").assertIsDisplayed()
        composeTestRule.onNodeWithText("La Casona Gourmet").assertIsDisplayed()
        composeTestRule.onNodeWithText("#0104").assertIsDisplayed()
        composeTestRule.onNodeWithText("2x Bandeja Paisa").performScrollTo().assertIsDisplayed()
        composeTestRule.onNodeWithText(WhatsAppHelper.formatMoney(79000.0, "$")).performScrollTo().assertIsDisplayed()
        composeTestRule.onNodeWithTag("ticket_preview_print_button").assertIsDisplayed()
    }
}
