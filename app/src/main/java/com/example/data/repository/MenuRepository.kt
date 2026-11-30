package com.example.data.repository

import android.content.Context
import android.util.Log
import com.example.R
import com.example.data.models.Product
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await
import org.json.JSONObject

enum class FirestoreOperationType(val value: String) {
    CREATE("create"),
    UPDATE("update"),
    DELETE("delete"),
    LIST("list"),
    GET("get"),
    WRITE("write")
}

fun handleFirestoreError(
    exception: Throwable,
    operationType: FirestoreOperationType,
    path: String?
): String {
    val causes = generateSequence(exception) { it.cause }
    val rootError = causes.firstOrNull { it is FirebaseFirestoreException }
        ?: causes.firstOrNull { it !is CancellationException }
        ?: exception

    val errorInfoJson = JSONObject().apply {
        put("error", rootError.message ?: rootError.toString())
        put("operationType", operationType.value)
        put("path", path)
    }

    val jsonString = errorInfoJson.toString()
    Log.e("FirestoreError", "Firestore Error: $jsonString")
    return jsonString
}

interface MenuRepository {
    fun observeProducts(): Flow<List<Product>>
    suspend fun fetchProductsOnce(): Result<List<Product>>
}

class FirestoreMenuRepository(
    private val db: FirebaseFirestore
) : MenuRepository {

    constructor(context: Context) : this(
        FirebaseFirestore.getInstance(
            context.applicationContext.getString(R.string.firestore_database_id)
        )
    )

    override fun observeProducts(): Flow<List<Product>> =
        db.collection(PRODUCTS_COLLECTION)
            .snapshots()
            .map { snapshot ->
                snapshot.documents.mapNotNull { doc -> doc.toProductOrNull() }
            }

    override suspend fun fetchProductsOnce(): Result<List<Product>> =
        try {
            val snapshot = db.collection(PRODUCTS_COLLECTION).get().await()
            val products = snapshot.documents.mapNotNull { doc -> doc.toProductOrNull() }
            Result.success(products)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, FirestoreOperationType.LIST, PRODUCTS_COLLECTION)
            Result.failure(e)
        }

    private fun DocumentSnapshot.toProductOrNull(): Product? {
        val name = getString("name") ?: return null
        val id = getString("id")?.takeIf { it.isNotBlank() } ?: this.id
        val categoryId = getString("categoryId") ?: ""
        val price = (get("price") as? Number)?.toDouble() ?: 0.0
        val description = getString("description") ?: ""
        val ingredients = getString("ingredients") ?: ""
        val image = getString("image") ?: ""
        val active = getBoolean("active") ?: true
        val featured = getBoolean("featured") ?: false
        val stock = (get("stock") as? Number)?.toInt()?.coerceAtLeast(0)
        val lowStockThreshold = ((get("lowStockThreshold") as? Number)?.toInt() ?: 5).coerceAtLeast(1)

        return Product(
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
    }

    companion object {
        const val PRODUCTS_COLLECTION = "products"
    }
}
