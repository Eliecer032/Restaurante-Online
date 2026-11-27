package com.example.util

import com.example.data.models.Order
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone

enum class OrderDatePreset(val label: String) {
    ALL("Todas"),
    TODAY("Hoy"),
    LAST_7_DAYS("7 días"),
    THIS_MONTH("Este mes"),
    CUSTOM("Rango")
}

object OrderDateFilter {

    fun utcPickerMillisToLocalDayBounds(utcMillis: Long, endOfDay: Boolean): Long {
        val utcCal = Calendar.getInstance(TimeZone.getTimeZone("UTC")).apply {
            timeInMillis = utcMillis
        }
        return localDayBounds(
            year = utcCal.get(Calendar.YEAR),
            monthZeroBased = utcCal.get(Calendar.MONTH),
            dayOfMonth = utcCal.get(Calendar.DAY_OF_MONTH),
            endOfDay = endOfDay
        )
    }

    fun localDayBounds(
        year: Int,
        monthZeroBased: Int,
        dayOfMonth: Int,
        endOfDay: Boolean
    ): Long {
        val localCal = Calendar.getInstance().apply {
            set(Calendar.YEAR, year)
            set(Calendar.MONTH, monthZeroBased)
            set(Calendar.DAY_OF_MONTH, dayOfMonth)
            set(Calendar.HOUR_OF_DAY, if (endOfDay) 23 else 0)
            set(Calendar.MINUTE, if (endOfDay) 59 else 0)
            set(Calendar.SECOND, if (endOfDay) 59 else 0)
            set(Calendar.MILLISECOND, if (endOfDay) 999 else 0)
        }
        return localCal.timeInMillis
    }

    fun presetRange(preset: OrderDatePreset, referenceNowMillis: Long = System.currentTimeMillis()): Pair<Long?, Long?> {
        if (preset == OrderDatePreset.ALL || preset == OrderDatePreset.CUSTOM) {
            return null to null
        }

        val nowCal = Calendar.getInstance().apply { timeInMillis = referenceNowMillis }
        val endMillis = localDayBounds(
            year = nowCal.get(Calendar.YEAR),
            monthZeroBased = nowCal.get(Calendar.MONTH),
            dayOfMonth = nowCal.get(Calendar.DAY_OF_MONTH),
            endOfDay = true
        )

        val startCal = Calendar.getInstance().apply { timeInMillis = referenceNowMillis }
        when (preset) {
            OrderDatePreset.TODAY -> Unit
            OrderDatePreset.LAST_7_DAYS -> startCal.add(Calendar.DAY_OF_MONTH, -6)
            OrderDatePreset.THIS_MONTH -> startCal.set(Calendar.DAY_OF_MONTH, 1)
            else -> Unit
        }

        val startMillis = localDayBounds(
            year = startCal.get(Calendar.YEAR),
            monthZeroBased = startCal.get(Calendar.MONTH),
            dayOfMonth = startCal.get(Calendar.DAY_OF_MONTH),
            endOfDay = false
        )
        return startMillis to endMillis
    }

    fun filterOrdersByDateRange(
        orders: List<Order>,
        startMillis: Long?,
        endMillis: Long?
    ): List<Order> {
        if (startMillis == null && endMillis == null) return orders
        val effectiveStart = if (startMillis != null && endMillis != null && startMillis > endMillis) {
            endMillis
        } else {
            startMillis
        }
        val effectiveEnd = if (startMillis != null && endMillis != null && startMillis > endMillis) {
            startMillis
        } else {
            endMillis
        }

        return orders.filter { order ->
            val afterStart = effectiveStart == null || order.createdAt >= effectiveStart
            val beforeEnd = effectiveEnd == null || order.createdAt <= effectiveEnd
            afterStart && beforeEnd
        }
    }

    fun formatRangeLabel(startMillis: Long?, endMillis: Long?): String {
        if (startMillis == null && endMillis == null) return "Todas las fechas"
        val fmt = SimpleDateFormat("dd MMM yyyy", Locale.forLanguageTag("es-CO"))
        return when {
            startMillis != null && endMillis != null -> {
                val startTxt = fmt.format(Date(startMillis))
                val endTxt = fmt.format(Date(endMillis))
                if (startTxt == endTxt) startTxt else "$startTxt – $endTxt"
            }
            startMillis != null -> "Desde ${fmt.format(Date(startMillis))}"
            else -> "Hasta ${fmt.format(Date(endMillis!!))}"
        }
    }
}
