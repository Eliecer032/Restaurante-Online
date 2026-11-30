package com.example.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Transaction
import androidx.room.Update
import kotlinx.coroutines.flow.Flow

@Dao
interface RestaurantDao {

    // Categories
    @Query("SELECT * FROM categories ORDER BY `order` ASC")
    fun getAllCategories(): Flow<List<CategoryEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertCategories(categories: List<CategoryEntity>)

    @Query("DELETE FROM categories")
    suspend fun deleteAllCategories()

    @Transaction
    suspend fun replaceCategories(categories: List<CategoryEntity>) {
        deleteAllCategories()
        insertCategories(categories)
    }

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertCategory(category: CategoryEntity)

    @Query("DELETE FROM categories WHERE id = :id")
    suspend fun deleteCategory(id: String)

    // Products
    @Query("SELECT * FROM products ORDER BY name ASC")
    fun getAllProducts(): Flow<List<ProductEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertProducts(products: List<ProductEntity>)

    @Query("DELETE FROM products")
    suspend fun deleteAllProducts()

    @Transaction
    suspend fun replaceProducts(products: List<ProductEntity>) {
        deleteAllProducts()
        insertProducts(products)
    }

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertProduct(product: ProductEntity)

    @Query("DELETE FROM products WHERE id = :id")
    suspend fun deleteProduct(id: String)

    @Query("UPDATE products SET active = :active WHERE id = :id")
    suspend fun updateProductActive(id: String, active: Boolean)

    @Query("UPDATE products SET featured = :featured WHERE id = :id")
    suspend fun updateProductFeatured(id: String, featured: Boolean)

    // Daily Menus
    @Query("SELECT * FROM daily_menus ORDER BY date DESC")
    fun getAllDailyMenus(): Flow<List<DailyMenuEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertDailyMenus(menus: List<DailyMenuEntity>)

    @Query("DELETE FROM daily_menus")
    suspend fun deleteAllDailyMenus()

    @Transaction
    suspend fun replaceDailyMenus(menus: List<DailyMenuEntity>) {
        deleteAllDailyMenus()
        insertDailyMenus(menus)
    }

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertDailyMenu(menu: DailyMenuEntity)

    @Query("DELETE FROM daily_menus WHERE id = :id")
    suspend fun deleteDailyMenu(id: String)

    // Orders
    @Query("SELECT * FROM orders ORDER BY createdAt DESC")
    fun getAllOrders(): Flow<List<OrderEntity>>

    @Query("SELECT * FROM orders WHERE id = :id LIMIT 1")
    suspend fun getOrderById(id: String): OrderEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertOrders(orders: List<OrderEntity>)

    @Query("DELETE FROM orders")
    suspend fun deleteAllOrders()

    @Transaction
    suspend fun replaceOrders(orders: List<OrderEntity>) {
        deleteAllOrders()
        insertOrders(orders)
    }

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertOrder(order: OrderEntity)

    @Query("UPDATE orders SET status = :status WHERE id = :id")
    suspend fun updateOrderStatus(id: String, status: String)

    @Query("UPDATE orders SET status = :status, statusHistory = :statusHistory WHERE id = :id")
    suspend fun updateOrderStatusAndHistory(
        id: String,
        status: String,
        statusHistory: List<com.example.data.models.OrderStatusChange>
    )

    @Query("DELETE FROM orders WHERE id = :id")
    suspend fun deleteOrder(id: String)

    // Settings
    @Query("SELECT * FROM restaurant_settings WHERE id = 1 LIMIT 1")
    fun getSettings(): Flow<SettingsEntity?>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertSettings(settings: SettingsEntity)

    @Query("SELECT COUNT(*) FROM products")
    suspend fun getProductCount(): Int
}
