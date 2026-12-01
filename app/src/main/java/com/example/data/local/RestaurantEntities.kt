package com.example.data.local

import androidx.room.Entity
import androidx.room.PrimaryKey
import com.example.data.models.Category
import com.example.data.models.DailyMenu
import com.example.data.models.DaySchedule
import com.example.data.models.Order
import com.example.data.models.OrderItem
import com.example.data.models.OrderStatus
import com.example.data.models.OrderStatusChange
import com.example.data.models.Product
import com.example.data.models.RestaurantSettings

@Entity(tableName = "categories")
data class CategoryEntity(
    @PrimaryKey val id: String,
    val name: String,
    val order: Int
) {
    fun toDomain() = Category(id = id, name = name, order = order)
    companion object {
        fun fromDomain(cat: Category) = CategoryEntity(id = cat.id, name = cat.name, order = cat.order)
    }
}

@Entity(tableName = "products")
data class ProductEntity(
    @PrimaryKey val id: String,
    val name: String,
    val categoryId: String,
    val price: Double,
    val description: String,
    val ingredients: String,
    val image: String,
    val active: Boolean,
    val featured: Boolean,
    val stock: Int? = null,
    val lowStockThreshold: Int = 5
) {
    fun toDomain() = Product(
        id = id,
        name = name,
        categoryId = categoryId,
        price = price,
        description = description,
        ingredients = ingredients,
        image = image,
        active = active,
        featured = featured,
        stock = stock,
        lowStockThreshold = lowStockThreshold
    )
    companion object {
        fun fromDomain(prod: Product) = ProductEntity(
            id = prod.id,
            name = prod.name,
            categoryId = prod.categoryId,
            price = prod.price,
            description = prod.description,
            ingredients = prod.ingredients,
            image = prod.image,
            active = prod.active,
            featured = prod.featured,
            stock = prod.stock,
            lowStockThreshold = prod.effectiveLowStockThreshold()
        )
    }
}

@Entity(tableName = "daily_menus")
data class DailyMenuEntity(
    @PrimaryKey val id: String,
    val date: String,
    val name: String,
    val image: String,
    val sopa: String,
    val principio: String,
    val proteina: String,
    val acompanamientos: String,
    val ensalada: String,
    val bebida: String,
    val price: Double,
    val available: Boolean
) {
    fun toDomain() = DailyMenu(
        id = id,
        date = date,
        name = name,
        image = image,
        sopa = sopa,
        principio = principio,
        proteina = proteina,
        acompanamientos = acompanamientos,
        ensalada = ensalada,
        bebida = bebida,
        price = price,
        available = available
    )
    companion object {
        fun fromDomain(m: DailyMenu) = DailyMenuEntity(
            id = m.id,
            date = m.date,
            name = m.name,
            image = m.image,
            sopa = m.sopa,
            principio = m.principio,
            proteina = m.proteina,
            acompanamientos = m.acompanamientos,
            ensalada = m.ensalada,
            bebida = m.bebida,
            price = m.price,
            available = m.available
        )
    }
}

@Entity(tableName = "orders")
data class OrderEntity(
    @PrimaryKey val id: String,
    val code: String,
    val customer: String,
    val phone: String,
    val deliveryType: String,
    val tableNumber: Int? = null,
    val address: String,
    val paymentMethod: String,
    val notes: String,
    val items: List<OrderItem>,
    val subtotal: Double,
    val deliveryCost: Double,
    val total: Double,
    val status: OrderStatus,
    val createdAt: Long,
    val statusHistory: List<OrderStatusChange> = emptyList()
) {
    fun toDomain() = Order(
        id = id,
        code = code,
        customer = customer,
        phone = phone,
        deliveryType = deliveryType,
        tableNumber = tableNumber,
        address = address,
        paymentMethod = paymentMethod,
        notes = notes,
        items = items,
        subtotal = subtotal,
        deliveryCost = deliveryCost,
        total = total,
        status = status,
        createdAt = createdAt,
        statusHistory = statusHistory
    )
    companion object {
        fun fromDomain(o: Order) = OrderEntity(
            id = o.id,
            code = o.code,
            customer = o.customer,
            phone = o.phone,
            deliveryType = o.deliveryType,
            tableNumber = o.tableNumber,
            address = o.address,
            paymentMethod = o.paymentMethod,
            notes = o.notes,
            items = o.items,
            subtotal = o.subtotal,
            deliveryCost = o.deliveryCost,
            total = o.total,
            status = o.status,
            createdAt = o.createdAt,
            statusHistory = o.statusHistory
        )
    }
}

@Entity(tableName = "restaurant_settings")
data class SettingsEntity(
    @PrimaryKey val id: Int = 1,
    val name: String,
    val tagline: String,
    val description: String,
    val logo: String,
    val heroImage: String,
    val aboutImage: String,
    val phone: String,
    val whatsapp: String,
    val address: String,
    val hours: String,
    val weeklySchedule: List<DaySchedule> = DaySchedule.defaultWeek(),
    val email: String,
    val deliveryCost: Double,
    val currency: String,
    val payments: List<String>,
    val instagram: String,
    val facebook: String,
    val tiktok: String,
    val adminPin: String = "2398",
    val tableCount: Int = 10
) {
    fun toDomain() = RestaurantSettings(
        name = name,
        tagline = tagline,
        description = description,
        logo = logo,
        heroImage = heroImage,
        aboutImage = aboutImage,
        phone = phone,
        whatsapp = whatsapp,
        address = address,
        hours = hours,
        weeklySchedule = weeklySchedule,
        email = email,
        deliveryCost = deliveryCost,
        currency = currency,
        payments = payments,
        instagram = instagram,
        facebook = facebook,
        tiktok = tiktok,
        adminPin = adminPin,
        tableCount = tableCount
    )
    companion object {
        fun fromDomain(s: RestaurantSettings) = SettingsEntity(
            id = 1,
            name = s.name,
            tagline = s.tagline,
            description = s.description,
            logo = s.logo,
            heroImage = s.heroImage,
            aboutImage = s.aboutImage,
            phone = s.phone,
            whatsapp = s.whatsapp,
            address = s.address,
            hours = s.hours,
            weeklySchedule = s.weeklySchedule,
            email = s.email,
            deliveryCost = s.deliveryCost,
            currency = s.currency,
            payments = s.payments,
            instagram = s.instagram,
            facebook = s.facebook,
            tiktok = s.tiktok,
            adminPin = s.adminPin,
            tableCount = s.tableCount
        )
    }
}
