package com.example.util

import com.example.data.models.Order
import com.example.data.models.OrderStatus
import java.util.Calendar
import kotlin.math.max
import kotlin.math.roundToInt

enum class TableHeatmapMetric(val label: String) {
    ROTATION("Rotación"),
    OCCUPANCY("Tiempo prom.")
}

enum class TableHeatmapPeriod(val label: String) {
    TODAY("Hoy"),
    SEVEN_DAYS("7 días"),
    THIRTY_DAYS("30 días"),
    ALL("Todo")
}

enum class TableHeatLevel {
    IDLE,
    LOW,
    MEDIUM,
    HIGH,
    PEAK
}

data class TableMetrics(
    val tableNumber: Int,
    val totalOrders: Int,
    val completedOrders: Int,
    val activeOrder: Order?,
    val isOccupied: Boolean,
    val currentElapsedMinutes: Int?,
    val avgOccupancyMinutes: Int?,
    val totalRevenue: Double,
    val heatIntensity: Float,
    val heatLevel: TableHeatLevel
)

data class TableHeatmapSummary(
    val tableCount: Int,
    val occupiedCount: Int,
    val freeCount: Int,
    val totalRotations: Int,
    val avgRotationPerTable: Double,
    val overallAvgOccupancyMinutes: Int?,
    val busiestTableNumber: Int?,
    val longestStayTableNumber: Int?,
    val tables: List<TableMetrics>
)

object TableAnalyticsHelper {

    fun isActiveTableOrder(order: Order): Boolean {
        return order.status != OrderStatus.ENTREGADO && order.status != OrderStatus.CANCELADO
    }

    fun getPeriodStartTimestamp(period: TableHeatmapPeriod, nowMillis: Long = System.currentTimeMillis()): Long? {
        if (period == TableHeatmapPeriod.ALL) return null
        val cal = Calendar.getInstance().apply {
            timeInMillis = nowMillis
            set(Calendar.HOUR_OF_DAY, 0)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        when (period) {
            TableHeatmapPeriod.TODAY -> Unit
            TableHeatmapPeriod.SEVEN_DAYS -> cal.add(Calendar.DAY_OF_YEAR, -6)
            TableHeatmapPeriod.THIRTY_DAYS -> cal.add(Calendar.DAY_OF_YEAR, -29)
            TableHeatmapPeriod.ALL -> return null
        }
        return cal.timeInMillis
    }

    fun estimateOrderOccupancyMinutes(
        order: Order,
        nowMillis: Long = System.currentTimeMillis()
    ): Int? {
        if (order.status == OrderStatus.CANCELADO) return null

        val sortedHistory = order.statusHistory
            .filter { it.changedAt > 0L }
            .sortedBy { it.changedAt }

        val startAt = if (sortedHistory.isNotEmpty()) {
            minOf(order.createdAt, sortedHistory.first().changedAt)
        } else {
            order.createdAt
        }

        if (order.status == OrderStatus.ENTREGADO) {
            val deliveredEntry = sortedHistory.lastOrNull { it.status == OrderStatus.ENTREGADO }
            val latestEntry = sortedHistory.lastOrNull()
            val endAt = deliveredEntry?.changedAt ?: latestEntry?.changedAt ?: return null
            if (endAt <= startAt) return null
            return max(1, ((endAt - startAt) / 60000.0).roundToInt())
        }

        if (nowMillis <= startAt) return 1
        return max(1, ((nowMillis - startAt) / 60000.0).roundToInt())
    }

    fun resolveHeatLevel(intensity: Float, hasValue: Boolean): TableHeatLevel {
        if (!hasValue || intensity <= 0f) return TableHeatLevel.IDLE
        return when {
            intensity <= 0.25f -> TableHeatLevel.LOW
            intensity <= 0.55f -> TableHeatLevel.MEDIUM
            intensity <= 0.80f -> TableHeatLevel.HIGH
            else -> TableHeatLevel.PEAK
        }
    }

    fun formatDurationMinutes(minutes: Int?): String {
        if (minutes == null || minutes < 0) return "—"
        if (minutes < 60) return "$minutes min"
        val hours = minutes / 60
        val mins = minutes % 60
        return if (mins > 0) "${hours}h ${mins}m" else "${hours}h"
    }

    fun computeTableHeatmap(
        orders: List<Order>,
        tableCount: Int,
        metric: TableHeatmapMetric = TableHeatmapMetric.ROTATION,
        period: TableHeatmapPeriod = TableHeatmapPeriod.THIRTY_DAYS,
        nowMillis: Long = System.currentTimeMillis()
    ): TableHeatmapSummary {
        val safeTableCount = tableCount.coerceIn(0, 200)
        val periodStart = getPeriodStartTimestamp(period, nowMillis)

        val validMesaOrders = orders.filter { order ->
            order.deliveryType == "mesa" &&
                order.tableNumber != null &&
                order.tableNumber in 1..safeTableCount &&
                order.status != OrderStatus.CANCELADO
        }

        val activeOrderByTable = mutableMapOf<Int, Order>()
        validMesaOrders
            .sortedByDescending { it.createdAt }
            .forEach { order ->
                val tNum = order.tableNumber ?: return@forEach
                if (isActiveTableOrder(order) && !activeOrderByTable.containsKey(tNum)) {
                    activeOrderByTable[tNum] = order
                }
            }

        val periodOrders = validMesaOrders.filter { order ->
            periodStart == null || order.createdAt >= periodStart || isActiveTableOrder(order)
        }
        val ordersByTable = periodOrders.groupBy { it.tableNumber ?: 0 }

        var maxMetricValue = 0
        var totalRotations = 0
        var allDurationsSum = 0
        var allDurationsCount = 0

        data class RawEntry(
            val tableNumber: Int,
            val totalOrders: Int,
            val completedOrders: Int,
            val activeOrder: Order?,
            val currentElapsedMinutes: Int?,
            val avgOccupancyMinutes: Int?,
            val totalRevenue: Double
        )

        val rawEntries = (1..safeTableCount).map { tableNum ->
            val tableOrders = ordersByTable[tableNum].orEmpty()
            val activeOrder = activeOrderByTable[tableNum]
            val completedOrders = tableOrders.count { it.status == OrderStatus.ENTREGADO }
            val totalRevenue = tableOrders.sumOf { it.total }

            val durations = tableOrders.mapNotNull { estimateOrderOccupancyMinutes(it, nowMillis) }
            allDurationsSum += durations.sum()
            allDurationsCount += durations.size

            val avgOccupancy = if (durations.isNotEmpty()) {
                (durations.sum().toDouble() / durations.size).roundToInt()
            } else {
                null
            }

            val currentElapsed = activeOrder?.let { estimateOrderOccupancyMinutes(it, nowMillis) }
            val totalOrders = tableOrders.size
            totalRotations += totalOrders

            val candidateValue = if (metric == TableHeatmapMetric.ROTATION) totalOrders else (avgOccupancy ?: 0)
            if (candidateValue > maxMetricValue) {
                maxMetricValue = candidateValue
            }

            RawEntry(
                tableNumber = tableNum,
                totalOrders = totalOrders,
                completedOrders = completedOrders,
                activeOrder = activeOrder,
                currentElapsedMinutes = currentElapsed,
                avgOccupancyMinutes = avgOccupancy,
                totalRevenue = totalRevenue
            )
        }

        val tables = rawEntries.map { entry ->
            val rawValue = if (metric == TableHeatmapMetric.ROTATION) {
                entry.totalOrders
            } else {
                entry.avgOccupancyMinutes ?: 0
            }
            val hasValue = rawValue > 0 && maxMetricValue > 0
            val intensity = if (hasValue) (rawValue.toFloat() / maxMetricValue.toFloat()).coerceIn(0f, 1f) else 0f
            TableMetrics(
                tableNumber = entry.tableNumber,
                totalOrders = entry.totalOrders,
                completedOrders = entry.completedOrders,
                activeOrder = entry.activeOrder,
                isOccupied = entry.activeOrder != null,
                currentElapsedMinutes = entry.currentElapsedMinutes,
                avgOccupancyMinutes = entry.avgOccupancyMinutes,
                totalRevenue = entry.totalRevenue,
                heatIntensity = intensity,
                heatLevel = resolveHeatLevel(intensity, hasValue)
            )
        }

        val occupiedCount = tables.count { it.isOccupied }
        val freeCount = (safeTableCount - occupiedCount).coerceAtLeast(0)
        val avgRotationPerTable = if (safeTableCount > 0) {
            ((totalRotations.toDouble() / safeTableCount) * 10.0).roundToInt() / 10.0
        } else {
            0.0
        }
        val overallAvgOccupancy = if (allDurationsCount > 0) {
            (allDurationsSum.toDouble() / allDurationsCount).roundToInt()
        } else {
            null
        }
        val busiest = tables
            .filter { it.totalOrders > 0 }
            .maxWithOrNull(compareBy<TableMetrics> { it.totalOrders }.thenBy { it.totalRevenue })
        val longestStay = tables
            .filter { (it.avgOccupancyMinutes ?: 0) > 0 }
            .maxByOrNull { it.avgOccupancyMinutes ?: 0 }

        return TableHeatmapSummary(
            tableCount = safeTableCount,
            occupiedCount = occupiedCount,
            freeCount = freeCount,
            totalRotations = totalRotations,
            avgRotationPerTable = avgRotationPerTable,
            overallAvgOccupancyMinutes = overallAvgOccupancy,
            busiestTableNumber = busiest?.tableNumber,
            longestStayTableNumber = longestStay?.tableNumber,
            tables = tables
        )
    }
}
