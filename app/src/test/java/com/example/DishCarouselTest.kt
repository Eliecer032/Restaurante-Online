package com.example

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.example.data.models.Product
import com.example.ui.components.DishCarousel
import com.example.ui.theme.MyApplicationTheme
import com.example.util.DishCarouselHelper
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class DishCarouselTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    private val sampleDishes = listOf(
        Product(
            id = "p1",
            name = "Bruschettas de la casa",
            categoryId = "cat_1",
            price = 14000.0,
            description = "Pan artesanal con tomate y albahaca",
            active = true,
            featured = false
        ),
        Product(
            id = "p2",
            name = "Lomo al trapo",
            categoryId = "cat_2",
            price = 42000.0,
            description = "Corte sellado a la brasa",
            active = true,
            featured = true
        ),
        Product(
            id = "p3",
            name = "Inactivo",
            categoryId = "cat_2",
            price = 10000.0,
            description = "Oculto",
            active = false,
            featured = true
        )
    )

    @Test
    fun prioritizeAndTransformMathProduceExpectedCarouselBehavior() {
        val ordered = DishCarouselHelper.prioritizeCarouselDishes(sampleDishes)
        assertEquals(listOf("p2", "p1"), ordered.map { it.id })

        assertEquals(1, DishCarouselHelper.nextCarouselPage(0, 3))
        assertEquals(0, DishCarouselHelper.nextCarouselPage(2, 3))
        assertEquals(2, DishCarouselHelper.previousCarouselPage(0, 3))

        val center = DishCarouselHelper.computePageTransform(0f)
        assertEquals(1f, center.scale, 0.001f)
        assertEquals(1f, center.alpha, 0.001f)
        assertEquals(1f, center.zIndex, 0.001f)
        assertTrue(center.isFocused)

        val side = DishCarouselHelper.computePageTransform(1f)
        assertTrue(side.scale < center.scale)
        assertTrue(side.alpha < center.alpha)
        assertTrue(side.zIndex < center.zIndex)
        assertFalse(side.isFocused)
    }

    @Test
    fun dishCarouselRendersControlsAndTriggersAddToCart() {
        var addedId: String? = null
        val ordered = DishCarouselHelper.prioritizeCarouselDishes(sampleDishes)

        composeTestRule.setContent {
            MyApplicationTheme {
                DishCarousel(
                    dishes = ordered,
                    categoryMap = mapOf("cat_1" to "Entradas", "cat_2" to "Fuertes"),
                    currency = "$",
                    onAddToCart = { addedId = it.id },
                    onClickDetail = {}
                )
            }
        }

        composeTestRule.onNodeWithTag("dish_carousel_container").assertIsDisplayed()
        composeTestRule.onNodeWithTag("dish_carousel_autoplay_toggle").assertIsDisplayed()
        composeTestRule.onNodeWithText("Lomo al trapo").assertIsDisplayed()
        composeTestRule.onNodeWithTag("carousel_add_button_p2").performClick()

        assertEquals("p2", addedId)
    }
}
