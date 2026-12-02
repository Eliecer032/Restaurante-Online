package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import coil.request.ImageRequest
import androidx.compose.ui.graphics.Color
import com.example.ui.theme.EmeraldPrimary
import com.example.util.ImageUploadHelper

@Composable
fun RestaurantLogoBadge(
    logoUrl: String,
    restaurantName: String,
    modifier: Modifier = Modifier,
    size: Dp = 38.dp
) {
    val context = LocalContext.current
    val trimmedLogo = remember(logoUrl) { logoUrl.trim() }
    val decodedModel = remember(trimmedLogo) {
        if (trimmedLogo.isNotBlank()) {
            ImageUploadHelper.decodeDataUriToBytes(trimmedLogo) ?: trimmedLogo
        } else {
            null
        }
    }
    var imageFailed by remember(trimmedLogo) { mutableStateOf(false) }

    val initial = remember(restaurantName) {
        restaurantName.trim().firstOrNull()?.uppercaseChar()?.toString() ?: "R"
    }

    Surface(
        shape = CircleShape,
        color = EmeraldPrimary,
        border = BorderStroke(1.5.dp, Color.White),
        modifier = modifier.size(size)
    ) {
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .fillMaxSize()
                .clip(CircleShape)
        ) {
            if (decodedModel != null && !imageFailed) {
                AsyncImage(
                    model = ImageRequest.Builder(context)
                        .data(decodedModel)
                        .crossfade(true)
                        .build(),
                    contentDescription = "Logo de $restaurantName",
                    contentScale = ContentScale.Crop,
                    onError = { imageFailed = true },
                    modifier = Modifier
                        .fillMaxSize()
                        .clip(CircleShape)
                        .testTag("restaurant_logo_image")
                )
            } else {
                Text(
                    text = initial,
                    fontFamily = FontFamily.Serif,
                    fontWeight = FontWeight.Bold,
                    fontSize = (size.value * 0.52f).sp,
                    color = Color.White,
                    modifier = Modifier.testTag("restaurant_logo_text_badge")
                )
            }
        }
    }
}
