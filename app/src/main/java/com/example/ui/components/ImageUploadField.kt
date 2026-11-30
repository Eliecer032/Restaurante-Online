package com.example.ui.components

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddPhotoAlternate
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.Image
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import coil.request.ImageRequest
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CreamBackground
import com.example.ui.theme.CreamSurface
import com.example.ui.theme.DangerRed
import com.example.ui.theme.EmeraldPrimary
import com.example.ui.theme.GoldAccent
import com.example.ui.theme.InkText
import com.example.ui.theme.MutedText
import com.example.util.ImageUploadHelper
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
fun ImageUploadField(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    isCircularPreview: Boolean = false,
    maxDimension: Int = 800,
    preserveTransparency: Boolean = false,
    hintText: String? = null,
    fallbackBadgeText: String? = null,
    testTagPrefix: String = ""
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var isProcessing by remember { mutableStateOf(false) }
    var errorText by remember { mutableStateOf<String?>(null) }

    val isDataUri = remember(value) { ImageUploadHelper.isDataImageUri(value) }
    val hasImage = value.isNotBlank()
    val previewModel = remember(value) {
        ImageUploadHelper.decodeDataUriToBytes(value) ?: value
    }
    val previewShape = if (isCircularPreview) CircleShape else RoundedCornerShape(10.dp)

    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            isProcessing = true
            errorText = null
            val encoded = withContext(Dispatchers.IO) {
                ImageUploadHelper.encodeUriToDataUrl(
                    context = context,
                    uri = uri,
                    maxDimension = maxDimension,
                    preserveTransparency = preserveTransparency
                )
            }
            isProcessing = false
            if (encoded != null) {
                onValueChange(encoded)
            } else {
                errorText = "No se pudo procesar la foto seleccionada"
            }
        }
    }

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Text(
            text = label,
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold,
            color = EmeraldPrimary
        )

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(CreamBackground)
                .border(1.dp, CardBorder, RoundedCornerShape(14.dp))
                .padding(10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(76.dp)
                    .clip(previewShape)
                    .background(if (isCircularPreview && !hasImage && !fallbackBadgeText.isNullOrBlank()) EmeraldPrimary else CreamSurface)
                    .border(
                        width = if (isCircularPreview) 2.dp else 1.dp,
                        color = if (isCircularPreview) GoldAccent else CardBorder,
                        shape = previewShape
                    ),
                contentAlignment = Alignment.Center
            ) {
                when {
                    isProcessing -> {
                        CircularProgressIndicator(
                            modifier = Modifier.size(22.dp),
                            strokeWidth = 2.dp,
                            color = EmeraldPrimary
                        )
                    }
                    hasImage -> {
                        AsyncImage(
                            model = ImageRequest.Builder(context)
                                .data(previewModel)
                                .crossfade(true)
                                .build(),
                            contentDescription = "Vista previa de la foto",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize()
                        )
                    }
                    !fallbackBadgeText.isNullOrBlank() -> {
                        Text(
                            text = fallbackBadgeText,
                            fontFamily = FontFamily.Serif,
                            fontWeight = FontWeight.Bold,
                            fontSize = 28.sp,
                            color = GoldAccent
                        )
                    }
                    else -> {
                        Icon(
                            imageVector = Icons.Default.Image,
                            contentDescription = "Sin foto",
                            tint = MutedText,
                            modifier = Modifier.size(28.dp)
                        )
                    }
                }
            }

            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Button(
                        onClick = {
                            photoPickerLauncher.launch(
                                PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                            )
                        },
                        enabled = !isProcessing,
                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary),
                        shape = RoundedCornerShape(999.dp),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                        modifier = Modifier
                            .height(36.dp)
                            .testTag("${testTagPrefix}upload_photo_button")
                    ) {
                        Icon(
                            imageVector = Icons.Default.AddPhotoAlternate,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = if (hasImage) "Cambiar" else "Galería",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }

                    if (hasImage) {
                        OutlinedButton(
                            onClick = {
                                errorText = null
                                onValueChange("")
                            },
                            shape = RoundedCornerShape(999.dp),
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                            modifier = Modifier
                                .height(36.dp)
                                .testTag("${testTagPrefix}remove_photo_button")
                        ) {
                            Icon(
                                imageVector = Icons.Default.DeleteOutline,
                                contentDescription = "Quitar foto",
                                tint = DangerRed,
                                modifier = Modifier.size(15.dp)
                            )
                        }
                    }
                }

                if (isDataUri) {
                    Text(
                        text = "Foto subida desde el dispositivo",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = EmeraldPrimary,
                        modifier = Modifier.testTag("${testTagPrefix}uploaded_photo_badge")
                    )
                } else {
                    Text(
                        text = hintText ?: "Selecciona una foto de la galería o pega una URL abajo",
                        fontSize = 11.sp,
                        color = MutedText
                    )
                }
            }
        }

        if (errorText != null) {
            Text(
                text = errorText ?: "",
                fontSize = 11.sp,
                color = DangerRed,
                fontWeight = FontWeight.Medium
            )
        }

        OutlinedTextField(
            value = if (isDataUri) "" else value,
            onValueChange = {
                errorText = null
                onValueChange(it)
            },
            label = { Text("URL de imagen (opcional)") },
            placeholder = {
                Text(
                    if (isDataUri) "Pega una URL para reemplazar la foto subida"
                    else "https://images.unsplash.com/..."
                )
            },
            modifier = Modifier
                .fillMaxWidth()
                .testTag("${testTagPrefix}image_url_input"),
            shape = RoundedCornerShape(12.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = GoldAccent,
                unfocusedBorderColor = CardBorder,
                focusedContainerColor = CreamBackground,
                unfocusedContainerColor = CreamBackground,
                focusedTextColor = InkText,
                unfocusedTextColor = InkText
            ),
            singleLine = true
        )
    }
}
