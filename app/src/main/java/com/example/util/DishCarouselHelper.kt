package com.example.util

import com.example.data.models.Product
import kotlin.math.abs

data class CarouselPageVisuals(
    val scale: Float,
    val alpha: Float,
    val rotationY: Float,
    val translationYDp: Float,
    val isFocused: Boolean
)

object DishCarouselHelper {

    fun prioritizeCarouselDishes(
        products: List<Product>,
        featuredOverride: List<Product> = emptyList()
    ): List<Product> {
        val merged = linkedMapOf<String, Product>()
        for (p in featuredOverride) {
            if (p.active) merged[p.id] = p
        }
        for (p in products) {
            if (p.active && p.featured && !merged.containsKey(p.id)) {
                merged[p.id] = p
            }
        }
        for (p in products) {
            if (p.active && !merged.containsKey(p.id)) {
                merged[p.id] = p
            }
        }
        return merged.values.toList()
    }

    fun nextCarouselPage(currentPage: Int, totalCount: Int): Int {
        if (totalCount <= 0) return 0
        return (currentPage + 1) % totalCount
    }

    fun previousCarouselPage(currentPage: Int, totalCount: Int): Int {
        if (totalCount <= 0) return 0
        return ((currentPage - 1) % totalCount + totalCount) % totalCount
    }

    /**
     * Computes 3D stage visuals given signed page offset:
     * 0f = center focused card, +1f = card to the right, -1f = card to the left.
     */
    fun computePageTransform(signedOffset: Float): CarouselPageVisuals {
        val fraction = abs(signedOffset).coerceIn(0f, 1f)
        val scale = 1f - 0.14f * fraction
        val alpha = 1f - 0.36f * fraction
        val rotationY = (-10f * signedOffset.coerceIn(-1f, 1f))
        val translationYDp = 10f * fraction
        return CarouselPageVisuals(
            scale = scale,
            alpha = alpha,
            rotationY = rotationY,
            translationYDp = translationYDp,
            isFocused = abs(signedOffset) < 0.35f
        )
    }
}
