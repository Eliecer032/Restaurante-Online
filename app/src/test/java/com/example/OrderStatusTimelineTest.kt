package com.example

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performScrollTo
import com.example.data.models.Order
import com.example.data.models.OrderItem
import com.example.data.models.OrderStatus
import com.example.data.models.OrderStatusChange
import com.example.data.models.RestaurantSettings
import com.example.ui.components.OrderStatusTimeline
import com.example.ui.screens.admin.AdminOrderDetailDialog
import com.example.ui.theme.MyApplicationTheme
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class OrderStatusTimelineTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    private fun baseOrder(
        status: OrderStatus = OrderStatus.PREPARACION,
        history: List<OrderStatusChange> = emptyList()
    ): Order = Order(
        id = "ord_timeline_1",
        code = "0245",
        customer = "Laura Martínez",
        phone = "3014567890",
        deliveryType = "domicilio",
        address = "Calle 45 #12-10",
        paymentMethod = "Nequi",
        notes = "Timbre dañado",
        items = listOf(
            OrderItem(id = "p1", name = "Ajiaco Santafereño", price = 28000.0, quantity = 1)
        ),
        subtotal = 28000.0,
        deliveryCost = 6000.0,
        total = 34000.0,
        status = status,
        createdAt = 1763500000000L,
        statusHistory = history
    )

    @Test
    fun `effectiveStatusHistory sorts entries chronologically`() {
        val order = baseOrder(
            status = OrderStatus.CAMINO,
            history = listOf(
                OrderStatusChange(OrderStatus.CAMINO, 1763500900000L),
                OrderStatusChange(OrderStatus.PENDIENTE, 1763500000000L),
                OrderStatusChange(OrderStatus.PREPARACION, 1763500400000L)
            )
        )

        val effective = order.effectiveStatusHistory()
        assertEquals(
            listOf(OrderStatus.PENDIENTE, OrderStatus.PREPARACION, OrderStatus.CAMINO),
            effective.map { it.status }
        )
    }

    @Test
    fun `effectiveStatusHistory synthesizes legacy fallback when history is empty`() {
        val legacyOrder = baseOrder(
            status = OrderStatus.PREPARACION,
            history = emptyList()
        )

        val effective = legacyOrder.effectiveStatusHistory()
        assertEquals(
            listOf(OrderStatus.PENDIENTE, OrderStatus.PREPARACION),
            effective.map { it.status }
        )
    }

    @Test
    fun `timeline component renders stepper, change count and history entries`() {
        val order = baseOrder(
            status = OrderStatus.CAMINO,
            history = listOf(
                OrderStatusChange(OrderStatus.PENDIENTE, 1763500000000L),
                OrderStatusChange(OrderStatus.PREPARACION, 1763500400000L),
                OrderStatusChange(OrderStatus.CAMINO, 1763500900000L)
            )
        )

        composeTestRule.setContent {
            MyApplicationTheme {
                OrderStatusTimeline(order = order)
            }
        }

        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("order_status_timeline").assertIsDisplayed()
        composeTestRule.onNodeWithTag("order_timeline_stepper").assertIsDisplayed()
        composeTestRule.onNodeWithText("LÍNEA DE TIEMPO").assertIsDisplayed()
        composeTestRule.onNodeWithText("3 cambios").assertIsDisplayed()
        composeTestRule.onNodeWithText("ACTUAL").assertIsDisplayed()
        composeTestRule.onNodeWithTag("timeline_entry_pendiente_0").assertIsDisplayed()
        composeTestRule.onNodeWithTag("timeline_entry_preparacion_1").assertIsDisplayed()
        composeTestRule.onNodeWithTag("timeline_entry_camino_2").assertIsDisplayed()
    }

    @Test
    fun `admin order detail dialog displays timeline inside detail modal`() {
        val order = baseOrder(
            status = OrderStatus.CANCELADO,
            history = listOf(
                OrderStatusChange(OrderStatus.PENDIENTE, 1763500000000L),
                OrderStatusChange(OrderStatus.CANCELADO, 1763500500000L)
            )
        )

        composeTestRule.setContent {
            MyApplicationTheme {
                AdminOrderDetailDialog(
                    order = order,
                    currency = "$",
                    settings = RestaurantSettings(),
                    onDismiss = {},
                    onStatusChange = {},
                    onDelete = {}
                )
            }
        }

        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("admin_order_detail_dialog").assertIsDisplayed()
        composeTestRule.onNodeWithTag("order_status_timeline").performScrollTo().assertIsDisplayed()
        composeTestRule.onNodeWithText("Pedido cancelado").performScrollTo().assertIsDisplayed()
        composeTestRule.onNodeWithTag("timeline_entry_cancelado_1").performScrollTo().assertIsDisplayed()
    }
}
