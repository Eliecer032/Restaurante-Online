package com.example.ui.screens.admin

import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.example.data.models.RestaurantSettings
import com.example.ui.components.ImageUploadField
import com.example.ui.theme.CardBorder
import com.example.ui.theme.EmeraldPrimary
import com.example.ui.theme.GoldAccent
import com.example.ui.theme.MutedText

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminSettingsScreen(
    settings: RestaurantSettings,
    onSaveSettings: (RestaurantSettings) -> Unit,
    modifier: Modifier = Modifier
) {
    var name by remember(settings) { mutableStateOf(settings.name) }
    var tagline by remember(settings) { mutableStateOf(settings.tagline) }
    var description by remember(settings) { mutableStateOf(settings.description) }
    var email by remember(settings) { mutableStateOf(settings.email) }

    var phone by remember(settings) { mutableStateOf(settings.phone) }
    var whatsapp by remember(settings) { mutableStateOf(settings.whatsapp) }
    var address by remember(settings) { mutableStateOf(settings.address) }
    var hours by remember(settings) { mutableStateOf(settings.hours) }

    var deliveryCost by remember(settings) { mutableStateOf(settings.deliveryCost.toInt().toString()) }
    var currency by remember(settings) { mutableStateOf(settings.currency) }
    var paymentsStr by remember(settings) { mutableStateOf(settings.payments.joinToString(", ")) }

    var instagram by remember(settings) { mutableStateOf(settings.instagram) }
    var facebook by remember(settings) { mutableStateOf(settings.facebook) }
    var tiktok by remember(settings) { mutableStateOf(settings.tiktok) }

    var heroImage by remember(settings) { mutableStateOf(settings.heroImage) }
    var aboutImage by remember(settings) { mutableStateOf(settings.aboutImage) }
    var logo by remember(settings) { mutableStateOf(settings.logo) }

    var adminPin by remember(settings) { mutableStateOf(settings.adminPin) }
    var showPin by remember { mutableStateOf(false) }
    var tableCountText by remember(settings) { mutableStateOf(settings.tableCount.toString()) }

    var savedNotice by remember { mutableStateOf(false) }
    val scrollState = rememberScrollState()

    Scaffold(
        modifier = modifier.fillMaxSize(),
        bottomBar = {
            Surface(
                shadowElevation = 8.dp,
                color = MaterialTheme.colorScheme.surface
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp)
                ) {
                    Button(
                        onClick = {
                            val cost = deliveryCost.toDoubleOrNull() ?: 6000.0
                            val paymentsList = paymentsStr.split(",")
                                .map { it.trim() }
                                .filter { it.isNotEmpty() }
                            val updated = settings.copy(
                                name = name.trim(),
                                tagline = tagline.trim(),
                                description = description.trim(),
                                email = email.trim(),
                                phone = phone.trim(),
                                whatsapp = whatsapp.trim(),
                                address = address.trim(),
                                hours = hours.trim(),
                                deliveryCost = cost,
                                currency = currency.trim().ifBlank { "$" },
                                payments = if (paymentsList.isNotEmpty()) paymentsList else settings.payments,
                                instagram = instagram.trim(),
                                facebook = facebook.trim(),
                                tiktok = tiktok.trim(),
                                heroImage = heroImage.trim(),
                                aboutImage = aboutImage.trim(),
                                logo = logo.trim(),
                                adminPin = adminPin.trim().ifBlank { "2398" },
                                tableCount = (tableCountText.toIntOrNull() ?: settings.tableCount).coerceIn(0, 200)
                            )
                            onSaveSettings(updated)
                            savedNotice = true
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(50.dp)
                            .testTag("save_settings_button")
                    ) {
                        Icon(Icons.Default.CloudUpload, contentDescription = null)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Guardar y Sincronizar en la Nube", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .verticalScroll(scrollState)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text(
                text = "Información Completa del Restaurante",
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold
            )
            Text(
                text = "Todo lo que edites aquí se actualiza en tiempo real y se sincroniza en todos los dispositivos conectados a la web.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            if (savedNotice) {
                Card(
                    colors = CardDefaults.cardColors(
                        containerColor = MaterialTheme.colorScheme.primaryContainer
                    ),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.CheckCircle,
                            contentDescription = null,
                            tint = EmeraldPrimary
                        )
                        Column {
                            Text(
                                text = "¡Información guardada!",
                                style = MaterialTheme.typography.bodyMedium,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onPrimaryContainer
                            )
                            Text(
                                text = "Sincronizada con Firebase Cloud Firestore y disponible en todos los dispositivos.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onPrimaryContainer
                            )
                        }
                    }
                }
            }

            // 1. Perfil General
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.Storefront, contentDescription = null, tint = EmeraldPrimary)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Datos de la Empresa", fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                    }

                    OutlinedTextField(
                        value = name,
                        onValueChange = { name = it },
                        label = { Text("Nombre comercial del restaurante") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("settings_name_input")
                    )

                    OutlinedTextField(
                        value = tagline,
                        onValueChange = { tagline = it },
                        label = { Text("Eslogan o frase descriptiva") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("settings_tagline_input")
                    )

                    OutlinedTextField(
                        value = description,
                        onValueChange = { description = it },
                        label = { Text("Descripción completa / Historia") },
                        minLines = 3,
                        maxLines = 5,
                        modifier = Modifier.fillMaxWidth().testTag("settings_description_input")
                    )

                    OutlinedTextField(
                        value = email,
                        onValueChange = { email = it },
                        label = { Text("Correo electrónico de contacto") },
                        leadingIcon = { Icon(Icons.Default.Email, contentDescription = null) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("settings_email_input")
                    )
                }
            }

            // 2. Contacto y Pedidos
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.PhoneInTalk, contentDescription = null, tint = EmeraldPrimary)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Recepción de Pedidos y Atención", fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                    }

                    OutlinedTextField(
                        value = whatsapp,
                        onValueChange = { whatsapp = it },
                        label = { Text("WhatsApp para recibir pedidos") },
                        supportingText = { Text("Ingresa el número con prefijo (Ej: +573005199637)") },
                        leadingIcon = { Icon(Icons.Default.Chat, contentDescription = null) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("settings_whatsapp_input")
                    )

                    OutlinedTextField(
                        value = phone,
                        onValueChange = { phone = it },
                        label = { Text("Teléfono fijo / móvil de atención") },
                        leadingIcon = { Icon(Icons.Default.Phone, contentDescription = null) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("settings_phone_input")
                    )

                    OutlinedTextField(
                        value = address,
                        onValueChange = { address = it },
                        label = { Text("Dirección del local (para recoger)") },
                        leadingIcon = { Icon(Icons.Default.LocationOn, contentDescription = null) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("settings_address_input")
                    )

                    OutlinedTextField(
                        value = hours,
                        onValueChange = { hours = it },
                        label = { Text("Horario de atención al público") },
                        leadingIcon = { Icon(Icons.Default.AccessTime, contentDescription = null) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("settings_hours_input")
                    )
                }
            }

            // 3. Tarifas y Medios de Pago
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.MonetizationOn, contentDescription = null, tint = EmeraldPrimary)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Precios y Pagos", fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        OutlinedTextField(
                            value = deliveryCost,
                            onValueChange = { deliveryCost = it },
                            label = { Text("Costo Domicilio") },
                            leadingIcon = { Icon(Icons.Default.DeliveryDining, contentDescription = null) },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            singleLine = true,
                            modifier = Modifier.weight(1f).testTag("settings_delivery_cost_input")
                        )

                        OutlinedTextField(
                            value = currency,
                            onValueChange = { currency = it },
                            label = { Text("Símbolo") },
                            singleLine = true,
                            modifier = Modifier.width(90.dp).testTag("settings_currency_input")
                        )
                    }

                    OutlinedTextField(
                        value = paymentsStr,
                        onValueChange = { paymentsStr = it },
                        label = { Text("Medios de pago (separados por coma)") },
                        supportingText = { Text("Ej: Efectivo, Nequi, Daviplata, Tarjeta débito/crédito, Transferencia") },
                        leadingIcon = { Icon(Icons.Default.Payment, contentDescription = null) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("settings_payment_input")
                    )
                }
            }

            // 3b. Mesas Numeradas del Restaurante
            val parsedTableCount = (tableCountText.toIntOrNull() ?: 0).coerceIn(0, 200)
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.Restaurant, contentDescription = null, tint = EmeraldPrimary)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            "Mesas del Restaurante",
                            fontWeight = FontWeight.Bold,
                            style = MaterialTheme.typography.titleMedium
                        )
                    }
                    Text(
                        text = "Define cuántas mesas numeradas tiene el restaurante (1 a N) para que los clientes puedan pedir directamente desde su mesa.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MutedText
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedIconButton(
                            onClick = {
                                val next = (parsedTableCount - 1).coerceAtLeast(0)
                                tableCountText = next.toString()
                            },
                            modifier = Modifier
                                .minimumInteractiveComponentSize()
                                .testTag("settings_table_count_minus")
                        ) {
                            Icon(Icons.Default.Remove, contentDescription = "Disminuir mesas")
                        }

                        OutlinedTextField(
                            value = tableCountText,
                            onValueChange = { raw ->
                                val filtered = raw.filter { it.isDigit() }.take(3)
                                tableCountText = filtered
                            },
                            label = { Text("Cantidad de mesas") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            singleLine = true,
                            modifier = Modifier
                                .weight(1f)
                                .testTag("settings_table_count_input")
                        )

                        OutlinedIconButton(
                            onClick = {
                                val next = (parsedTableCount + 1).coerceAtMost(200)
                                tableCountText = next.toString()
                            },
                            modifier = Modifier
                                .minimumInteractiveComponentSize()
                                .testTag("settings_table_count_plus")
                        ) {
                            Icon(Icons.Default.Add, contentDescription = "Aumentar mesas")
                        }
                    }

                    if (parsedTableCount > 0) {
                        Text(
                            text = "Mesas habilitadas: 1 a $parsedTableCount",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.SemiBold,
                            color = EmeraldPrimary
                        )
                        LazyRow(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("settings_tables_preview_row")
                        ) {
                            val previewLimit = minOf(parsedTableCount, 30)
                            items((1..previewLimit).toList()) { num ->
                                AssistChip(
                                    onClick = {},
                                    label = { Text("Mesa #$num", fontSize = 11.sp, fontWeight = FontWeight.SemiBold) }
                                )
                            }
                            if (parsedTableCount > 30) {
                                item {
                                    AssistChip(
                                        onClick = {},
                                        label = { Text("+${parsedTableCount - 30} más", fontSize = 11.sp) }
                                    )
                                }
                            }
                        }
                    } else {
                        Text(
                            text = "Servicio en mesa deshabilitado (0 mesas)",
                            style = MaterialTheme.typography.bodySmall,
                            color = MutedText
                        )
                    }
                }
            }

            // 4. Redes Sociales
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.Share, contentDescription = null, tint = EmeraldPrimary)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Redes Sociales", fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                    }

                    OutlinedTextField(
                        value = instagram,
                        onValueChange = { instagram = it },
                        label = { Text("Enlace de Instagram") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("settings_instagram_input")
                    )

                    OutlinedTextField(
                        value = facebook,
                        onValueChange = { facebook = it },
                        label = { Text("Enlace de Facebook") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("settings_facebook_input")
                    )

                    OutlinedTextField(
                        value = tiktok,
                        onValueChange = { tiktok = it },
                        label = { Text("Enlace de TikTok") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("settings_tiktok_input")
                    )
                }
            }

            // 5. Imágenes y Banners
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.Image, contentDescription = null, tint = EmeraldPrimary)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Imágenes y Portadas", fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                    }

                    OutlinedTextField(
                        value = heroImage,
                        onValueChange = { heroImage = it },
                        label = { Text("URL de la foto de Banner Principal (Hero)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("settings_hero_image_input")
                    )

                    if (heroImage.isNotBlank()) {
                        AsyncImage(
                            model = heroImage,
                            contentDescription = "Vista previa portada",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(120.dp)
                                .clip(RoundedCornerShape(8.dp))
                                .border(1.dp, CardBorder, RoundedCornerShape(8.dp))
                        )
                    }

                    OutlinedTextField(
                        value = aboutImage,
                        onValueChange = { aboutImage = it },
                        label = { Text("URL de la foto 'Sobre Nosotros'") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("settings_about_image_input")
                    )

                    ImageUploadField(
                        label = "Logo del restaurante (reemplaza el badge de texto)",
                        value = logo,
                        onValueChange = { logo = it },
                        isCircularPreview = true,
                        maxDimension = 512,
                        preserveTransparency = true,
                        fallbackBadgeText = name.trim().firstOrNull()?.uppercaseChar()?.toString() ?: "R",
                        hintText = "Elige una foto de tu galería para reemplazar la inicial circular.",
                        testTagPrefix = "settings_logo_"
                    )
                }
            }

            // 6. Contraseña de Administrador (Seguridad)
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.4f)
                ),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.Lock, contentDescription = null, tint = EmeraldPrimary)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            "Seguridad: PIN / Contraseña del Administrador",
                            fontWeight = FontWeight.Bold,
                            style = MaterialTheme.typography.titleMedium
                        )
                    }
                    Text(
                        "Cambia el PIN de acceso al panel administrativo para proteger tu carta, precios y pedidos.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MutedText
                    )

                    OutlinedTextField(
                        value = adminPin,
                        onValueChange = { adminPin = it },
                        label = { Text("PIN / Contraseña secreta") },
                        visualTransformation = if (showPin) VisualTransformation.None else PasswordVisualTransformation(),
                        trailingIcon = {
                            IconButton(onClick = { showPin = !showPin }) {
                                Icon(
                                    imageVector = if (showPin) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                    contentDescription = if (showPin) "Ocultar" else "Mostrar",
                                    tint = MutedText
                                )
                            }
                        },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                        singleLine = true,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("settings_admin_pin_input")
                    )
                }
            }

            Spacer(modifier = Modifier.height(60.dp))
        }
    }
}
