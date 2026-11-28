package com.example

import android.content.Intent
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import com.example.data.models.Category
import com.example.data.models.DefaultData
import com.example.data.models.FirestoreSyncState
import com.example.data.models.RestaurantSettings
import com.example.ui.screens.client.HomeScreen
import com.example.ui.theme.MyApplicationTheme
import com.example.util.WhatsAppHelper
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class HomeScreenTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    @Test
    fun `home screen displays firestore menu dishes with prices and triggers add to cart`() {
        val sampleProducts = DefaultData.defaultProducts.take(3)
        val categories = listOf(
            Category(id = "cat_entradas", name = "Entradas", order = 1),
            Category(id = "cat_fuertes", name = "Platos fuertes", order = 2)
        )
        var addedProductId: String? = null

        composeTestRule.setContent {
            MyApplicationTheme {
                HomeScreen(
                    settings = RestaurantSettings(),
                    products = sampleProducts,
                    featuredProducts = emptyList(),
                    categories = categories,
                    selectedCategoryId = "all",
                    dailyMenus = emptyList(),
                    syncState = FirestoreSyncState(isLoading = false, isSyncedFromCloud = true),
                    onSelectCategory = {},
                    onRefresh = {},
                    onAddToCart = { addedProductId = it.id },
                    onClickProduct = {},
                    onNavigateToMenu = {},
                    onOrderDailyMenu = {}
                )
            }
        }

        // Verify Firestore sync banner is visible
        composeTestRule.onNodeWithTag("firestore_sync_banner").assertIsDisplayed()

        // Scroll LazyColumn to dish item and verify name and formatted price are shown
        composeTestRule.onNodeWithTag("home_screen_list")
            .performScrollToNode(hasTestTag("home_menu_list_item_p1"))
        composeTestRule.onNodeWithTag("home_menu_list_item_p1").assertIsDisplayed()
        composeTestRule.onNodeWithText("Bruschettas de la casa", substring = true).assertIsDisplayed()
        composeTestRule.onNodeWithTag("home_dish_price_p1", useUnmergedTree = true).assertIsDisplayed()
        composeTestRule.onNodeWithText("$ 14.000", substring = true).assertIsDisplayed()

        // Tap Add button and verify callback
        composeTestRule.onNodeWithTag("home_add_button_p1").performClick()
        assertEquals("p1", addedProductId)
    }

    @Test
    fun `contact section renders call button when phone is configured`() {
        composeTestRule.setContent {
            MyApplicationTheme {
                HomeScreen(
                    settings = RestaurantSettings(phone = "+57 601 555 0134"),
                    products = emptyList(),
                    featuredProducts = emptyList(),
                    categories = emptyList(),
                    selectedCategoryId = "all",
                    dailyMenus = emptyList(),
                    syncState = FirestoreSyncState(isLoading = false, isSyncedFromCloud = true),
                    onSelectCategory = {},
                    onRefresh = {},
                    onAddToCart = {},
                    onClickProduct = {},
                    onNavigateToMenu = {},
                    onOrderDailyMenu = {}
                )
            }
        }

        composeTestRule.onNodeWithTag("home_screen_list")
            .performScrollToNode(hasTestTag("contact_call_button"))
        composeTestRule.onNodeWithTag("contact_call_button").assertIsDisplayed()
        composeTestRule.onNodeWithText("Llamar al restaurante").assertIsDisplayed()
    }

    @Test
    fun `contact section omits call button when phone is blank`() {
        composeTestRule.setContent {
            MyApplicationTheme {
                HomeScreen(
                    settings = RestaurantSettings(phone = "   "),
                    products = emptyList(),
                    featuredProducts = emptyList(),
                    categories = emptyList(),
                    selectedCategoryId = "all",
                    dailyMenus = emptyList(),
                    syncState = FirestoreSyncState(isLoading = false, isSyncedFromCloud = true),
                    onSelectCategory = {},
                    onRefresh = {},
                    onAddToCart = {},
                    onClickProduct = {},
                    onNavigateToMenu = {},
                    onOrderDailyMenu = {}
                )
            }
        }

        composeTestRule.onNodeWithTag("contact_call_button").assertDoesNotExist()
    }

    @Test
    fun `buildDialIntent formats tel uri preserving leading plus`() {
        val intent = WhatsAppHelper.buildDialIntent(" +57 601-555 0134 ")
        assertNotNull(intent)
        assertEquals(Intent.ACTION_DIAL, intent?.action)
        assertEquals("tel:+576015550134", intent?.dataString)

        assertNull(WhatsAppHelper.buildDialIntent("   "))
    }
}
