package com.example.util

import com.example.data.models.DaySchedule
import com.example.data.models.RestaurantSettings
import java.util.Calendar
import java.util.TimeZone

data class RestaurantOpenStatus(
    val isOpen: Boolean,
    val badgeLabel: String,
    val detailText: String,
    val todaySchedule: DaySchedule
)

object RestaurantScheduleHelper {

    private val TIME_REGEX = Regex("^([01]\\d|2[0-3]):([0-5]\\d)$")

    fun weekdayLabel(dayOfWeek: Int): String = when (dayOfWeek) {
        0 -> "Domingo"
        1 -> "Lunes"
        2 -> "Martes"
        3 -> "Miércoles"
        4 -> "Jueves"
        5 -> "Viernes"
        6 -> "Sábado"
        else -> "Día $dayOfWeek"
    }

    fun weekdayShortLabel(dayOfWeek: Int): String = when (dayOfWeek) {
        0 -> "Dom"
        1 -> "Lun"
        2 -> "Mar"
        3 -> "Mié"
        4 -> "Jue"
        5 -> "Vie"
        6 -> "Sáb"
        else -> "Día"
    }

    fun normalizeTimeString(raw: String?, fallback: String): String {
        val trimmed = raw?.trim().orEmpty()
        return if (TIME_REGEX.matches(trimmed)) trimmed else fallback
    }

    fun formatHourMinute(hour: Int, minute: Int): String {
        val h = hour.coerceIn(0, 23)
        val m = minute.coerceIn(0, 59)
        return String.format("%02d:%02d", h, m)
    }

    fun parseHourMinute(timeStr: String): Pair<Int, Int> {
        val match = TIME_REGEX.matchEntire(timeStr.trim()) ?: return 12 to 0
        val h = match.groupValues[1].toIntOrNull() ?: 12
        val m = match.groupValues[2].toIntOrNull() ?: 0
        return h to m
    }

    fun parseTimeToMinutes(timeStr: String): Int? {
        val match = TIME_REGEX.matchEntire(timeStr.trim()) ?: return null
        val h = match.groupValues[1].toIntOrNull() ?: return null
        val m = match.groupValues[2].toIntOrNull() ?: return null
        return h * 60 + m
    }

    fun normalizeWeeklySchedule(raw: List<DaySchedule>?): List<DaySchedule> {
        if (raw.isNullOrEmpty()) return DaySchedule.defaultWeek()
        val byDay = mutableMapOf<Int, DaySchedule>()
        for (item in raw) {
            if (item.dayOfWeek !in 0..6) continue
            byDay[item.dayOfWeek] = DaySchedule(
                dayOfWeek = item.dayOfWeek,
                enabled = item.enabled,
                openTime = normalizeTimeString(item.openTime, DaySchedule.DEFAULT_OPEN_TIME),
                closeTime = normalizeTimeString(item.closeTime, DaySchedule.DEFAULT_CLOSE_TIME)
            )
        }
        return DaySchedule.ORDERED_WEEKDAYS.map { day ->
            byDay[day] ?: DaySchedule(dayOfWeek = day)
        }
    }

    fun isOvernightSchedule(day: DaySchedule): Boolean {
        val openMin = parseTimeToMinutes(day.openTime) ?: return false
        val closeMin = parseTimeToMinutes(day.closeTime) ?: return false
        return closeMin < openMin
    }

    fun getOpenStatus(
        settings: RestaurantSettings,
        nowMillis: Long = System.currentTimeMillis(),
        timeZone: TimeZone = TimeZone.getDefault()
    ): RestaurantOpenStatus {
        val schedule = normalizeWeeklySchedule(settings.weeklySchedule)
        val byDay = schedule.associateBy { it.dayOfWeek }

        val cal = Calendar.getInstance(timeZone).apply { timeInMillis = nowMillis }
        val currentDay = cal.get(Calendar.DAY_OF_WEEK) - 1 // 0 = Sunday .. 6 = Saturday
        val currentMinutes = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)
        val todaySchedule = byDay[currentDay] ?: DaySchedule(dayOfWeek = currentDay)

        // 1. Check yesterday's overnight shift
        val yesterdayDay = (currentDay + 6) % 7
        val yesterdaySchedule = byDay[yesterdayDay]
        if (yesterdaySchedule != null && yesterdaySchedule.enabled) {
            val yOpen = parseTimeToMinutes(yesterdaySchedule.openTime)
            val yClose = parseTimeToMinutes(yesterdaySchedule.closeTime)
            if (yOpen != null && yClose != null && yClose < yOpen && currentMinutes < yClose) {
                return RestaurantOpenStatus(
                    isOpen = true,
                    badgeLabel = "Abierto",
                    detailText = "Cierra ${yesterdaySchedule.closeTime}",
                    todaySchedule = todaySchedule
                )
            }
        }

        // 2. Check today's regular or overnight window
        if (todaySchedule.enabled) {
            val tOpen = parseTimeToMinutes(todaySchedule.openTime)
            val tClose = parseTimeToMinutes(todaySchedule.closeTime)
            if (tOpen != null && tClose != null) {
                when {
                    tClose == tOpen -> {
                        return RestaurantOpenStatus(
                            isOpen = true,
                            badgeLabel = "Abierto",
                            detailText = "Abierto 24 horas",
                            todaySchedule = todaySchedule
                        )
                    }
                    tClose > tOpen -> {
                        if (currentMinutes in tOpen until tClose) {
                            return RestaurantOpenStatus(
                                isOpen = true,
                                badgeLabel = "Abierto",
                                detailText = "Cierra ${todaySchedule.closeTime}",
                                todaySchedule = todaySchedule
                            )
                        }
                        if (currentMinutes < tOpen) {
                            return RestaurantOpenStatus(
                                isOpen = false,
                                badgeLabel = "Cerrado",
                                detailText = "Abre hoy ${todaySchedule.openTime}",
                                todaySchedule = todaySchedule
                            )
                        }
                    }
                    else -> {
                        if (currentMinutes >= tOpen) {
                            return RestaurantOpenStatus(
                                isOpen = true,
                                badgeLabel = "Abierto",
                                detailText = "Cierra ${todaySchedule.closeTime}",
                                todaySchedule = todaySchedule
                            )
                        }
                        return RestaurantOpenStatus(
                            isOpen = false,
                            badgeLabel = "Cerrado",
                            detailText = "Abre hoy ${todaySchedule.openTime}",
                            todaySchedule = todaySchedule
                        )
                    }
                }
            }
        }

        // 3. Find next open day
        for (offset in 1..7) {
            val nextDay = (currentDay + offset) % 7
            val nextSchedule = byDay[nextDay]
            if (nextSchedule != null && nextSchedule.enabled) {
                val prefix = if (offset == 1) "mañana" else weekdayShortLabel(nextDay)
                return RestaurantOpenStatus(
                    isOpen = false,
                    badgeLabel = "Cerrado",
                    detailText = "Abre $prefix ${nextSchedule.openTime}",
                    todaySchedule = todaySchedule
                )
            }
        }

        return RestaurantOpenStatus(
            isOpen = false,
            badgeLabel = "Cerrado",
            detailText = "Cerrado temporalmente",
            todaySchedule = todaySchedule
        )
    }

    fun formatWeeklyScheduleSummary(raw: List<DaySchedule>?): String {
        val schedule = normalizeWeeklySchedule(raw)
        val first = schedule.first()
        if (schedule.all { it.enabled && it.openTime == first.openTime && it.closeTime == first.closeTime }) {
            return "Domingo a domingo: ${first.openTime} - ${first.closeTime}"
        }

        data class Group(val startIdx: Int, var endIdx: Int, val label: String)
        val groups = mutableListOf<Group>()
        for (i in schedule.indices) {
            val item = schedule[i]
            val valueText = if (item.enabled) "${item.openTime} - ${item.closeTime}" else "Cerrado"
            val last = groups.lastOrNull()
            if (last != null && last.label == valueText) {
                last.endIdx = i
            } else {
                groups.add(Group(startIdx = i, endIdx = i, label = valueText))
            }
        }

        return groups.joinToString(" · ") { group ->
            val startDay = weekdayShortLabel(schedule[group.startIdx].dayOfWeek)
            val endDay = weekdayShortLabel(schedule[group.endIdx].dayOfWeek)
            val dayRange = if (group.startIdx == group.endIdx) startDay else "$startDay–$endDay"
            "$dayRange: ${group.label}"
        }
    }
}
