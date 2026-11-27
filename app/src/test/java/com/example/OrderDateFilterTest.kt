package com.example

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.example.data.models.Order
import com.example.data.models.OrderItem
import com.example.data.models.OrderStatus
import com.example.ui.screens.admin.AdminOrdersScreen
import com.example.ui.theme.MyApplicationTheme
import com.example.util.OrderDateFilter
import com.example.util.OrderDatePreset
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.util.Calendar

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class OrderDateFilterTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    private fun orderAt(id: String, code: String, customer: String, createdAt: Long): Order {
        return Order(
            id = id,
            code = code,
            customer = customer,
            phone = "3001234567",
            deliveryType = "domicilio",
            address = "Calle 10",
            paymentMethod = "Efectivo",
            items = listOf(OrderItem(id = "p1", name = "Ajiaco", price = 25000.0, quantity = 1)),
            subtotal = 25000.0,
            deliveryCost = 0.0,
            total = 25000.0,
            status = OrderStatus.CONFIRMADO,
            createdAt = createdAt
        )
    }

    @Test
    fun `filterOrdersByDateRange respects inclusive day boundaries`() {
        val day1Morning = OrderDateFilter.localDayBounds(2026, Calendar.NOVEMBER, 10, endOfDay = false) + 3_600_000L
        val day2End = OrderDateFilter.localDayBounds(2026, Calendar.NOVEMBER, 12, endOfDay = true)
        val dayOutside = OrderDateFilter.localDayBounds(2026, Calendar.NOVEMBER, 15, endOfDay = false)

        val orders = listOf(
            orderAt("1", "0001", "Ana", day1Morning),
            orderAt("2", "0002", "Luis", day2End),
            orderAt("3", "0003", "Sofía", dayOutside)
        )

        val start = OrderDateFilter.localDayBounds(2026, Calendar.NOVEMBER, 10, endOfDay = false)
        val end = OrderDateFilter.localDayBounds(2026, Calendar.NOVEMBER, 12, endOfDay = true)

        val filtered = OrderDateFilter.filterOrdersByDateRange(orders, start, end)
        assertEquals(listOf("1", "2"), filtered.map { it.id })
    }

    @Test
    fun `preset TODAY returns start and end of reference day`() {
        val ref = OrderDateFilter.localDayBounds(2026, Calendar.NOVEMBER, 27, endOfDay = false) + 10_000L
        val (start, end) = OrderDateFilter.presetRange(OrderDatePreset.TODAY, ref)
        assertEquals(
            OrderDateFilter.localDayBounds(2026, Calendar.NOVEMBER, 27, endOfDay = false),
            start
        )
        assertEquals(
            OrderDateFilter.localDayBounds(2026, Calendar.NOVEMBER, 27, endOfDay = true),
            end
        )
    }

    @Test
    fun `admin orders screen filters orders when selecting today preset and clears filter`() {
        val now = System.currentTimeMillis()
        val tenDaysAgo = now - 10L * 24L * 60L * 60L * 1000L

        val orders = listOf(
            orderAt("today_1", "1001", "Cliente Hoy", now),
            orderAt("old_1", "1002", "Cliente Anterior", tenDaysAgo)
        )

        composeTestRule.setContent {
            MyApplicationTheme {
                AdminOrdersScreen(
                    orders = orders,
                    currency = "$",
                    onStatusChange = { _, _ -> },
                    onClickOrder = {}
                )
            }
        }

        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithText("2 pedidos encontrados").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_orders_date_preset_today").performClick()

        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithText("1 pedidos encontrados").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_orders_active_date_label").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_orders_clear_date_button").performClick()

        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithText("2 pedidos encontrados").assertIsDisplayed()
    }

    @Test
    fun `admin orders screen displays live status indicator and triggers auto refresh toggle and manual refresh`() {
        var toggled = false
        var refreshed = false

        composeTestRule.setContent {
            MyApplicationTheme {
                AdminOrdersScreen(
                    orders = emptyList(),
                    currency = "$",
                    onStatusChange = { _, _ -> },
                    onClickOrder = {},
                    autoRefreshEnabled = true,
                    secondsUntilRefresh = 42,
                    onToggleAutoRefresh = { toggled = true },
                    onManualRefresh = { refreshed = true }
                )
            }
        }

        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("admin_orders_live_status_card").assertIsDisplayed()
        composeTestRule.onNodeWithText("Auto-refresco 60s · próx. en 42s").assertIsDisplayed()

        composeTestRule.onNodeWithTag("admin_orders_auto_refresh_toggle").performClick()
        composeTestRule.onNodeWithTag("admin_orders_manual_refresh_button").performClick()

        assertEquals(true, toggled)
        assertEquals(true, refreshed)
    }
}
