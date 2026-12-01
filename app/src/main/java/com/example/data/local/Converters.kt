package com.example.data.local

import androidx.room.TypeConverter
import com.example.data.models.DaySchedule
import com.example.data.models.OrderItem
import com.example.data.models.OrderStatus
import com.example.data.models.OrderStatusChange
import org.json.JSONArray
import org.json.JSONObject

class RestaurantTypeConverters {

    @TypeConverter
    fun fromOrderItemsList(items: List<OrderItem>?): String {
        if (items.isNullOrEmpty()) return "[]"
        val array = JSONArray()
        for (item in items) {
            val obj = JSONObject()
            obj.put("id", item.id)
            obj.put("name", item.name)
            obj.put("price", item.price)
            obj.put("quantity", item.quantity)
            array.put(obj)
        }
        return array.toString()
    }

    @TypeConverter
    fun toOrderItemsList(jsonStr: String?): List<OrderItem> {
        if (jsonStr.isNullOrBlank()) return emptyList()
        val list = mutableListOf<OrderItem>()
        try {
            val array = JSONArray(jsonStr)
            for (i in 0 until array.length()) {
                val obj = array.getJSONObject(i)
                list.add(
                    OrderItem(
                        id = obj.optString("id"),
                        name = obj.optString("name"),
                        price = obj.optDouble("price", 0.0),
                        quantity = obj.optInt("quantity", 1)
                    )
                )
            }
        } catch (_: Exception) {}
        return list
    }

    @TypeConverter
    fun fromOrderStatusHistoryList(history: List<OrderStatusChange>?): String {
        if (history.isNullOrEmpty()) return "[]"
        val array = JSONArray()
        for (entry in history) {
            val obj = JSONObject()
            obj.put("status", entry.status.name)
            obj.put("changedAt", entry.changedAt)
            array.put(obj)
        }
        return array.toString()
    }

    @TypeConverter
    fun toOrderStatusHistoryList(jsonStr: String?): List<OrderStatusChange> {
        if (jsonStr.isNullOrBlank()) return emptyList()
        val list = mutableListOf<OrderStatusChange>()
        try {
            val array = JSONArray(jsonStr)
            for (i in 0 until array.length()) {
                val obj = array.getJSONObject(i)
                list.add(
                    OrderStatusChange(
                        status = OrderStatus.fromString(obj.optString("status", "PENDIENTE")),
                        changedAt = obj.optLong("changedAt", System.currentTimeMillis())
                    )
                )
            }
        } catch (_: Exception) {}
        return list
    }

    @TypeConverter
    fun fromDayScheduleList(schedule: List<DaySchedule>?): String {
        val source = if (schedule.isNullOrEmpty()) DaySchedule.defaultWeek() else schedule
        val array = JSONArray()
        for (day in source) {
            val obj = JSONObject()
            obj.put("dayOfWeek", day.dayOfWeek)
            obj.put("enabled", day.enabled)
            obj.put("openTime", day.openTime)
            obj.put("closeTime", day.closeTime)
            array.put(obj)
        }
        return array.toString()
    }

    @TypeConverter
    fun toDayScheduleList(jsonStr: String?): List<DaySchedule> {
        if (jsonStr.isNullOrBlank()) return DaySchedule.defaultWeek()
        val list = mutableListOf<DaySchedule>()
        try {
            val array = JSONArray(jsonStr)
            for (i in 0 until array.length()) {
                val obj = array.getJSONObject(i)
                list.add(
                    DaySchedule(
                        dayOfWeek = obj.optInt("dayOfWeek", i),
                        enabled = obj.optBoolean("enabled", true),
                        openTime = obj.optString("openTime", DaySchedule.DEFAULT_OPEN_TIME),
                        closeTime = obj.optString("closeTime", DaySchedule.DEFAULT_CLOSE_TIME)
                    )
                )
            }
        } catch (_: Exception) {}
        return if (list.isEmpty()) DaySchedule.defaultWeek() else list
    }

    @TypeConverter
    fun fromStringList(strings: List<String>?): String {
        if (strings.isNullOrEmpty()) return ""
        return strings.joinToString(separator = "|||")
    }

    @TypeConverter
    fun toStringList(data: String?): List<String> {
        if (data.isNullOrBlank()) return emptyList()
        return data.split("|||").map { it.trim() }.filter { it.isNotEmpty() }
    }

    @TypeConverter
    fun fromOrderStatus(status: OrderStatus?): String {
        return (status ?: OrderStatus.PENDIENTE).name
    }

    @TypeConverter
    fun toOrderStatus(name: String?): OrderStatus {
        if (name.isNullOrBlank()) return OrderStatus.PENDIENTE
        return try {
            OrderStatus.valueOf(name)
        } catch (_: Exception) {
            OrderStatus.PENDIENTE
        }
    }
}
