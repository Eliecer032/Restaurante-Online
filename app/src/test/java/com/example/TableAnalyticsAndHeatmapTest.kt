package com.example

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import com.example.data.models.Order
import com.example.data.models.OrderStatus
import com.example.data.models.OrderStatusChange
import com.example.ui.screens.admin.AdminTablesScreen
import com.example.ui.theme.MyApplicationTheme
import com.example.util.TableAnalyticsHelper
import com.example.util.TableHeatLevel
import com.example.util.TableHeatmapMetric
import com.example.util.TableHeatmapPeriod
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class TableAnalyticsAndHeatmapTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    private val now = 1_700_000_000_000L
    private val minMs = 60_000L

    private val sampleOrders = listOf(
        Order(
            id = "o1",
            code = "0001",
            customer = "Cliente Uno",
            phone = "3001112233",
            deliveryType = "mesa",
            tableNumber = 1,
            address = "Mesa #1",
            paymentMethod = "Efectivo",
            items = emptyList(),
            subtotal = 30000.0,
            deliveryCost = 0.0,
            total = 30000.0,
            status = OrderStatus.ENTREGADO,
            createdAt = now - 120 * minMs,
            statusHistory = listOf(
                OrderStatusChange(OrderStatus.PENDIENTE, now - 120 * minMs),
                OrderStatusChange(OrderStatus.ENTREGADO, now - 90 * minMs)
            )
        ),
        Order(
            id = "o2",
            code = "0002",
            customer = "Cliente Dos",
            phone = "3001112244",
            deliveryType = "mesa",
            tableNumber = 1,
            address = "Mesa #1",
            paymentMethod = "Nequi",
            items = emptyList(),
            subtotal = 40000.0,
            deliveryCost = 0.0,
            total = 40000.0,
            status = OrderStatus.ENTREGADO,
            createdAt = now - 70 * minMs,
            statusHistory = listOf(
                OrderStatusChange(OrderStatus.PENDIENTE, now - 70 * minMs),
                OrderStatusChange(OrderStatus.ENTREGADO, now - 20 * minMs)
            )
        ),
        Order(
            id = "o3",
            code = "0003",
            customer = "Cliente Tres",
            phone = "3001112255",
            deliveryType = "mesa",
            tableNumber = 2,
            address = "Mesa #2",
            paymentMethod = "Efectivo",
            items = emptyList(),
            subtotal = 55000.0,
            deliveryCost = 0.0,
            total = 55000.0,
            status = OrderStatus.PREPARACION,
            createdAt = now - 80 * minMs,
            statusHistory = listOf(OrderStatusChange(OrderStatus.PENDIENTE, now - 80 * minMs))
        )
    )

    @Test
    fun `table analytics computes rotation and average occupancy heatmap accurately`() {
        val summary = TableAnalyticsHelper.computeTableHeatmap(
            orders = sampleOrders,
            tableCount = 4,
            metric = TableHeatmapMetric.ROTATION,
            period = TableHeatmapPeriod.THIRTY_DAYS,
            nowMillis = now
        )

        assertEquals(4, summary.tableCount)
        assertEquals(1, summary.occupiedCount)
        assertEquals(3, summary.freeCount)
        assertEquals(3, summary.totalRotations)
        assertEquals(1, summary.busiestTableNumber)
        assertEquals(2, summary.longestStayTableNumber)

        val mesa1 = summary.tables[0]
        assertEquals(2, mesa1.totalOrders)
        assertEquals(40, mesa1.avgOccupancyMinutes)
        assertEquals(TableHeatLevel.PEAK, mesa1.heatLevel)

        val mesa2 = summary.tables[1]
        assertTrue(mesa2.isOccupied)
        assertEquals("0003", mesa2.activeOrder?.code)
        assertEquals(80, mesa2.avgOccupancyMinutes)

        val mesa4 = summary.tables[3]
        assertEquals(0, mesa4.totalOrders)
        assertNull(mesa4.avgOccupancyMinutes)
        assertEquals(TableHeatLevel.IDLE, mesa4.heatLevel)

        assertEquals("1h 20m", TableAnalyticsHelper.formatDurationMinutes(80))
        assertEquals("—", TableAnalyticsHelper.formatDurationMinutes(null))
    }

    @Test
    fun `admin tables screen renders heatmap cells and updates selected table detail`() {
        composeTestRule.setContent {
            MyApplicationTheme {
                AdminTablesScreen(
                    orders = sampleOrders,
                    tableCount = 4,
                    currency = "$",
                    onClickOrder = {},
                    onConfigureTables = {}
                )
            }
        }

        composeTestRule.onNodeWithText("Rotación y tiempo promedio por mesa").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_tables_lazy_list")
            .performScrollToNode(hasTestTag("table_heatmap_cell_1"))
        composeTestRule.onNodeWithTag("table_heatmap_cell_1").performClick()

        composeTestRule.onNodeWithTag("admin_tables_lazy_list")
            .performScrollToNode(hasTestTag("selected_table_detail_card"))
        composeTestRule.onNodeWithText("Detalle Mesa #1").assertIsDisplayed()

        composeTestRule.onNodeWithTag("admin_tables_lazy_list")
            .performScrollToNode(hasTestTag("tables_metric_occupancy"))
        composeTestRule.onNodeWithTag("tables_metric_occupancy").performClick()

        composeTestRule.onNodeWithTag("admin_tables_lazy_list")
            .performScrollToNode(hasTestTag("table_heatmap_cell_2"))
        composeTestRule.onNodeWithTag("table_heatmap_cell_2").performClick()

        composeTestRule.onNodeWithTag("admin_tables_lazy_list")
            .performScrollToNode(hasTestTag("selected_table_detail_card"))
        composeTestRule.onNodeWithText("Detalle Mesa #2").assertIsDisplayed()
    }
}
