package com.example.util

import com.example.data.models.Product
import kotlin.math.abs

data class CarouselPageVisuals(
    val scale: Float,
    val alpha: Float,
    val rotationY: Float,
    val translationYDp: Float,
    val zIndex: Float,
    val isFocused: Boolean
)

object DishCarouselHelper {

    fun prioritizeCarouselDishes(
        products: List<Product>,
        featuredOverride: List<Product> = emptyList()
    ): List<Product> {
        val merged = linkedMapOf<String, Product>()
        val featuredWithImage = mutableListOf<Product>()
        val featuredWithoutImage = mutableListOf<Product>()
        val regularWithImage = mutableListOf<Product>()
        val regularWithoutImage = mutableListOf<Product>()

        for (p in featuredOverride) {
            if (p.active) merged[p.id] = p
        }
        for (p in products) {
            if (p.active && !merged.containsKey(p.id)) {
                merged[p.id] = p
            }
        }

        for (p in merged.values) {
            val hasImage = p.image.isNotBlank()
            when {
                p.featured && hasImage -> featuredWithImage.add(p)
                p.featured -> featuredWithoutImage.add(p)
                hasImage -> regularWithImage.add(p)
                else -> regularWithoutImage.add(p)
            }
        }

        return featuredWithImage + featuredWithoutImage + regularWithImage + regularWithoutImage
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
        val clamped = signedOffset.coerceIn(-1.5f, 1.5f)
        val fraction = abs(clamped).coerceIn(0f, 1f)
        val scale = 1f - 0.16f * fraction
        val alpha = 1f - 0.34f * fraction
        val rotationY = -14f * clamped.coerceIn(-1f, 1f)
        val translationYDp = 12f * fraction
        val zIndex = 1f - 0.5f * fraction
        return CarouselPageVisuals(
            scale = scale,
            alpha = alpha,
            rotationY = rotationY,
            translationYDp = translationYDp,
            zIndex = zIndex,
            isFocused = abs(signedOffset) < 0.35f
        )
    }
}
