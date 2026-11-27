package com.example

import android.graphics.Bitmap
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import com.example.ui.components.ImageUploadField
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
}
