package com.example

import android.graphics.Bitmap
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performScrollTo
import com.example.data.models.RestaurantSettings
import com.example.ui.components.ImageUploadField
import com.example.ui.components.RestaurantLogoBadge
import com.example.ui.screens.admin.AdminSettingsScreen
import com.example.ui.theme.MyApplicationTheme
import com.example.util.ImageUploadHelper
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class ImageUploadHelperTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    @Test
    fun `encodeBitmapToDataUrl produces valid jpeg data uri and decodes back to bytes`() {
        val bitmap = Bitmap.createBitmap(1200, 600, Bitmap.Config.ARGB_8888)
        val dataUrl = ImageUploadHelper.encodeBitmapToDataUrl(bitmap, maxDimension = 800, quality = 80)

        assertTrue(dataUrl.startsWith("data:image/jpeg;base64,"))
        assertTrue(ImageUploadHelper.isDataImageUri(dataUrl))

        val decoded = ImageUploadHelper.decodeDataUriToBytes(dataUrl)
        assertNotNull(decoded)
        assertTrue((decoded?.size ?: 0) > 0)
    }

    @Test
    fun `encodeBitmapToDataUrl preserves png transparency for logos when requested`() {
        val bitmap = Bitmap.createBitmap(256, 256, Bitmap.Config.ARGB_8888)
        val dataUrl = ImageUploadHelper.encodeBitmapToDataUrl(
            bitmap = bitmap,
            maxDimension = 512,
            preserveTransparency = true
        )

        assertTrue(dataUrl.startsWith("data:image/png;base64,"))
        assertNotNull(ImageUploadHelper.decodeDataUriToBytes(dataUrl))
    }

    @Test
    fun `decodeDataUriToBytes ignores regular https urls`() {
        assertFalse(ImageUploadHelper.isDataImageUri("https://images.unsplash.com/photo.jpg"))
        assertNull(ImageUploadHelper.decodeDataUriToBytes("https://images.unsplash.com/photo.jpg"))
    }

    @Test
    fun `image upload field displays upload button and uploaded photo indicator`() {
        val sampleBitmap = Bitmap.createBitmap(40, 40, Bitmap.Config.ARGB_8888)
        val sampleDataUrl = ImageUploadHelper.encodeBitmapToDataUrl(sampleBitmap)

        composeTestRule.setContent {
            MyApplicationTheme {
                ImageUploadField(
                    label = "Foto del plato",
                    value = sampleDataUrl,
                    onValueChange = {}
                )
            }
        }

        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithText("Foto del plato").assertIsDisplayed()
        composeTestRule.onNodeWithTag("upload_photo_button").assertIsDisplayed()
        composeTestRule.onNodeWithTag("remove_photo_button").assertIsDisplayed()
        composeTestRule.onNodeWithTag("uploaded_photo_badge").assertIsDisplayed()
        composeTestRule.onNodeWithTag("image_url_input").assertIsDisplayed()
    }

    @Test
    fun `restaurant logo badge switches from text initial to uploaded logo image`() {
        val sampleBitmap = Bitmap.createBitmap(64, 64, Bitmap.Config.ARGB_8888)
        val sampleDataUrl = ImageUploadHelper.encodeBitmapToDataUrl(
            bitmap = sampleBitmap,
            maxDimension = 512,
            preserveTransparency = true
        )

        composeTestRule.setContent {
            MyApplicationTheme {
                RestaurantLogoBadge(
                    logoUrl = sampleDataUrl,
                    restaurantName = "La Casona"
                )
            }
        }

        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("restaurant_logo_image").assertIsDisplayed()
    }

    @Test
    fun `restaurant logo badge shows initial letter when logo is blank`() {
        composeTestRule.setContent {
            MyApplicationTheme {
                RestaurantLogoBadge(
                    logoUrl = "",
                    restaurantName = "La Casona"
                )
            }
        }

        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("restaurant_logo_text_badge").assertIsDisplayed()
        composeTestRule.onNodeWithText("L").assertIsDisplayed()
    }

    @Test
    fun `admin settings screen exposes gallery upload button for restaurant logo`() {
        composeTestRule.setContent {
            MyApplicationTheme {
                AdminSettingsScreen(
                    settings = RestaurantSettings(name = "La Casona", logo = ""),
                    onSaveSettings = {}
                )
            }
        }

        composeTestRule.onNodeWithTag("settings_logo_upload_photo_button")
            .performScrollTo()
            .assertIsDisplayed()
    }
}
