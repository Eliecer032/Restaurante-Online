package com.example.data.models

data class Category(
    val id: String,
    val name: String,
    val order: Int = 0
)

data class Product(
    val id: String,
    val name: String,
    val categoryId: String,
    val price: Double,
    val description: String,
    val ingredients: String = "",
    val image: String = "",
    val active: Boolean = true,
    val featured: Boolean = false,
    val stock: Int? = null,
    val lowStockThreshold: Int = 5
) {
    fun effectiveLowStockThreshold(): Int = lowStockThreshold.coerceAtLeast(1)
    fun isOutOfStock(): Boolean = !active || (stock != null && stock <= 0)
    fun isLowStock(): Boolean = active && stock != null && stock > 0 && stock <= effectiveLowStockThreshold()
}

data class DailyMenu(
    val id: String,
    val date: String, // YYYY-MM-DD
    val name: String = "Menú del día",
    val image: String = "",
    val sopa: String = "",
    val principio: String = "",
    val proteina: String = "",
    val acompanamientos: String = "",
    val ensalada: String = "",
    val bebida: String = "",
    val price: Double = 18000.0,
    val available: Boolean = true
)

data class CartItem(
    val product: Product,
    val quantity: Int
) {
    val total: Double get() = product.price * quantity
}

enum class OrderStatus(val label: String, val colorHex: Long) {
    PENDIENTE("Pendiente", 0xFF8A6B09),
    CONFIRMADO("Confirmado", 0xFF1A5FA8),
    PREPARACION("En preparación", 0xFF6231A8),
    CAMINO("En camino", 0xFF0D6F96),
    ENTREGADO("Entregado", 0xFF1F7A4D),
    CANCELADO("Cancelado", 0xFFC0392B);

    companion object {
        fun fromString(value: String): OrderStatus {
            return entries.firstOrNull { it.name.equals(value, ignoreCase = true) || it.label.equals(value, ignoreCase = true) } ?: PENDIENTE
        }
    }
}

data class OrderStatusChange(
    val status: OrderStatus,
    val changedAt: Long
)

data class OrderItem(
    val id: String,
    val name: String,
    val price: Double,
    val quantity: Int
)

data class Order(
    val id: String,
    val code: String, // e.g. "0001"
    val customer: String,
    val phone: String,
    val deliveryType: String, // "domicilio", "recoger", or "mesa"
    val tableNumber: Int? = null,
    val address: String,
    val paymentMethod: String,
    val notes: String = "",
    val items: List<OrderItem>,
    val subtotal: Double,
    val deliveryCost: Double,
    val total: Double,
    val status: OrderStatus = OrderStatus.PENDIENTE,
    val createdAt: Long = System.currentTimeMillis(),
    val statusHistory: List<OrderStatusChange> = emptyList()
) {
    fun effectiveStatusHistory(): List<OrderStatusChange> {
        val sorted = statusHistory.sortedBy { it.changedAt }
        if (sorted.isNotEmpty()) {
            return if (sorted.last().status != status) {
                sorted + OrderStatusChange(status, System.currentTimeMillis())
            } else {
                sorted
            }
        }
        val base = mutableListOf(OrderStatusChange(OrderStatus.PENDIENTE, createdAt))
        if (status != OrderStatus.PENDIENTE) {
            base.add(OrderStatusChange(status, createdAt))
        }
        return base
    }
}

data class DaySchedule(
    val dayOfWeek: Int, // 0 = Domingo, 1 = Lunes, ..., 6 = Sábado
    val enabled: Boolean = true,
    val openTime: String = DEFAULT_OPEN_TIME,
    val closeTime: String = DEFAULT_CLOSE_TIME
) {
    companion object {
        const val DEFAULT_OPEN_TIME = "12:00"
        const val DEFAULT_CLOSE_TIME = "22:00"
        val ORDERED_WEEKDAYS = listOf(1, 2, 3, 4, 5, 6, 0)

        fun defaultWeek(): List<DaySchedule> = ORDERED_WEEKDAYS.map { day ->
            DaySchedule(
                dayOfWeek = day,
                enabled = true,
                openTime = DEFAULT_OPEN_TIME,
                closeTime = DEFAULT_CLOSE_TIME
            )
        }
    }
}

data class RestaurantSettings(
    val name: String = "Restaurante Online",
    val tagline: String = "Cocina de autor con alma casera",
    val description: String = "Somos un restaurante familiar que celebra los sabores de la cocina colombiana e internacional. Cada plato se prepara al momento con ingredientes frescos de proveedores locales.",
    val logo: String = "",
    val heroImage: String = "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1600&q=75",
    val aboutImage: String = "https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=1000&q=70",
    val phone: String = "+57 601 555 0134",
    val whatsapp: String = "+573005199637",
    val address: String = "Calle 10 #25-30, Barrio Centro, Bogotá",
    val hours: String = "Domingo a domingo: 12:00 - 22:00",
    val weeklySchedule: List<DaySchedule> = DaySchedule.defaultWeek(),
    val email: String = "hola@restauranteonline.com",
    val deliveryCost: Double = 6000.0,
    val currency: String = "$",
    val payments: List<String> = listOf("Efectivo", "Nequi", "Tarjeta débito/crédito", "Transferencia"),
    val instagram: String = "https://instagram.com",
    val facebook: String = "https://facebook.com",
    val tiktok: String = "",
    val adminPin: String = "2398",
    val tableCount: Int = 10
)

data class FirestoreSyncState(
    val isLoading: Boolean = true,
    val isSyncedFromCloud: Boolean = false,
    val errorMessage: String? = null
)

