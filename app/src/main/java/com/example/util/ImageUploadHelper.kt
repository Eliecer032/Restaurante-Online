package com.example.util

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import coil.map.Mapper
import coil.request.Options
import java.io.ByteArrayOutputStream
import kotlin.math.max
import kotlin.math.roundToInt

object ImageUploadHelper {

    fun isDataImageUri(value: String): Boolean {
        return value.trim().startsWith("data:image/", ignoreCase = true)
    }

    fun decodeDataUriToBytes(data: String): ByteArray? {
        val trimmed = data.trim()
        if (!trimmed.startsWith("data:image/", ignoreCase = true)) return null
        val marker = ";base64,"
        val markerIndex = trimmed.indexOf(marker, ignoreCase = true)
        if (markerIndex < 0) return null
        val base64Part = trimmed.substring(markerIndex + marker.length)
        if (base64Part.isBlank()) return null
        return try {
            Base64.decode(base64Part, Base64.DEFAULT)
        } catch (_: IllegalArgumentException) {
            null
        }
    }

    fun encodeBitmapToDataUrl(
        bitmap: Bitmap,
        maxDimension: Int = 800,
        quality: Int = 78,
        preserveTransparency: Boolean = false
    ): String {
        val width = bitmap.width.coerceAtLeast(1)
        val height = bitmap.height.coerceAtLeast(1)
        val longestSide = max(width, height)
        val scaledBitmap = if (longestSide > maxDimension) {
            val scale = maxDimension.toFloat() / longestSide.toFloat()
            val targetWidth = (width * scale).roundToInt().coerceAtLeast(1)
            val targetHeight = (height * scale).roundToInt().coerceAtLeast(1)
            Bitmap.createScaledBitmap(bitmap, targetWidth, targetHeight, true)
        } else {
            bitmap
        }

        return try {
            val output = ByteArrayOutputStream()
            val usePng = preserveTransparency && scaledBitmap.hasAlpha()
            if (usePng) {
                scaledBitmap.compress(Bitmap.CompressFormat.PNG, 100, output)
                val base64 = Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)
                "data:image/png;base64,$base64"
            } else {
                scaledBitmap.compress(Bitmap.CompressFormat.JPEG, quality.coerceIn(10, 100), output)
                val base64 = Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)
                "data:image/jpeg;base64,$base64"
            }
        } finally {
            if (scaledBitmap !== bitmap) {
                scaledBitmap.recycle()
            }
        }
    }

    fun encodeUriToDataUrl(
        context: Context,
        uri: Uri,
        maxDimension: Int = 800,
        quality: Int = 78,
        preserveTransparency: Boolean = false
    ): String? {
        val boundsOptions = BitmapFactory.Options().apply {
            inJustDecodeBounds = true
        }
        context.contentResolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream, null, boundsOptions)
        }

        val rawWidth = boundsOptions.outWidth
        val rawHeight = boundsOptions.outHeight
        if (rawWidth <= 0 || rawHeight <= 0) return null

        var sampleSize = 1
        while ((rawWidth / sampleSize) > maxDimension * 2 || (rawHeight / sampleSize) > maxDimension * 2) {
            sampleSize *= 2
        }

        val decodeOptions = BitmapFactory.Options().apply {
            inSampleSize = sampleSize
        }
        val decoded = context.contentResolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream, null, decodeOptions)
        } ?: return null

        return try {
            encodeBitmapToDataUrl(
                decoded,
                maxDimension = maxDimension,
                quality = quality,
                preserveTransparency = preserveTransparency
            )
        } finally {
            decoded.recycle()
        }
    }
}

class DataUriCoilMapper : Mapper<String, ByteArray> {
    override fun map(data: String, options: Options): ByteArray? {
        return ImageUploadHelper.decodeDataUriToBytes(data)
    }
}
