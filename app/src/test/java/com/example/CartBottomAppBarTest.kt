package com.example

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.example.ui.components.CartBottomAppBar
import com.example.ui.theme.MyApplicationTheme
import com.example.util.WhatsAppHelper
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class CartBottomAppBarTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    @Test
    fun `bottom app bar disables checkout when cart is empty`() {
        composeTestRule.setContent {
            MyApplicationTheme {
                CartBottomAppBar(
                    itemCount = 0,
                    totalAmount = 0.0,
                    currency = "$",
                    onOpenCart = {},
                    onCheckout = {}
                )
            }
        }

        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("cart_bottom_app_bar").assertIsDisplayed()
        composeTestRule.onNodeWithText("Tu carrito está vacío").assertIsDisplayed()
        composeTestRule.onNodeWithText(WhatsAppHelper.formatMoney(0.0, "$")).assertIsDisplayed()
        composeTestRule.onNodeWithTag("bottom_bar_checkout_button").assertIsNotEnabled()
    }

    @Test
    fun `bottom app bar displays accumulated total and triggers checkout and cart actions`() {
        var checkoutClicked = false
        var openCartClicked = false

        composeTestRule.setContent {
            MyApplicationTheme {
                CartBottomAppBar(
                    itemCount = 3,
                    totalAmount = 56000.0,
                    currency = "$",
                    onOpenCart = { openCartClicked = true },
                    onCheckout = { checkoutClicked = true }
                )
            }
        }

        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("cart_bottom_app_bar").assertIsDisplayed()
        composeTestRule.onNodeWithText("Total acumulado · 3 platos").assertIsDisplayed()
        composeTestRule.onNodeWithText(WhatsAppHelper.formatMoney(56000.0, "$")).assertIsDisplayed()

        composeTestRule.onNodeWithTag("bottom_bar_cart_summary").performClick()
        assertTrue(openCartClicked)

        composeTestRule.onNodeWithTag("bottom_bar_checkout_button")
            .assertIsEnabled()
            .performClick()
        assertTrue(checkoutClicked)
    }
}
