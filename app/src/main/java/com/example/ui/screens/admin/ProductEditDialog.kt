package com.example.ui.screens.admin

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedIconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.example.data.models.Category
import com.example.data.models.Product
import com.example.ui.components.ImageUploadField
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CreamBackground
import com.example.ui.theme.CreamSurface
import com.example.ui.theme.DangerRed
import com.example.ui.theme.EmeraldPrimary
import com.example.ui.theme.GoldAccent
import com.example.ui.theme.InkText
import com.example.ui.theme.MutedText
import com.example.ui.theme.OkGreen

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProductEditDialog(
    initialProduct: Product?,
    categories: List<Category>,
    onDismiss: () -> Unit,
    onSave: (Product) -> Unit
) {
    var name by remember { mutableStateOf(initialProduct?.name ?: "") }
    var selectedCategoryId by remember {
        mutableStateOf(initialProduct?.categoryId ?: categories.firstOrNull()?.id ?: "")
    }
    var priceText by remember {
        mutableStateOf(initialProduct?.let { if (it.price > 0) it.price.toLong().toString() else "" } ?: "")
    }
    var description by remember { mutableStateOf(initialProduct?.description ?: "") }
    var ingredients by remember { mutableStateOf(initialProduct?.ingredients ?: "") }
    var image by remember { mutableStateOf(initialProduct?.image ?: "") }
    var active by remember { mutableStateOf(initialProduct?.active ?: true) }
    var featured by remember { mutableStateOf(initialProduct?.featured ?: false) }
    var stockEnabled by remember { mutableStateOf(initialProduct?.stock != null) }
    var stockQtyText by remember { mutableStateOf((initialProduct?.stock ?: 10).toString()) }
    var lowStockThresholdText by remember {
        mutableStateOf((initialProduct?.effectiveLowStockThreshold() ?: 5).toString())
    }

    var categoryDropdownExpanded by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    val selectedCategoryName = categories.firstOrNull { it.id == selectedCategoryId }?.name ?: "Selecciona categoría"

    Dialog(onDismissRequest = onDismiss) {
        Card(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .border(1.dp, CardBorder, RoundedCornerShape(24.dp))
                .testTag("product_edit_dialog"),
            colors = CardDefaults.cardColors(containerColor = CreamSurface)
        ) {
            Column(
                modifier = Modifier
                    .padding(20.dp)
                    .verticalScroll(rememberScrollState())
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = if (initialProduct == null) "Nuevo Plato" else "Editar Plato",
                        style = MaterialTheme.typography.titleLarge.copy(
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Serif
                        ),
                        color = InkText
                    )
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Default.Close, contentDescription = "Cerrar")
                    }
                }

                HorizontalDivider(color = CardBorder, modifier = Modifier.padding(vertical = 8.dp))

                // Name
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it; errorMessage = null },
                    label = { Text("Nombre del plato *") },
                    placeholder = { Text("Ej. Salmón a las finas hierbas") },
                    modifier = Modifier.fillMaxWidth().testTag("product_edit_name"),
                    shape = RoundedCornerShape(12.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = GoldAccent,
                        unfocusedBorderColor = CardBorder,
                        focusedContainerColor = CreamBackground,
                        unfocusedContainerColor = CreamBackground
                    ),
                    singleLine = true
                )

                Spacer(modifier = Modifier.height(10.dp))

                // Category selector
                ExposedDropdownMenuBox(
                    expanded = categoryDropdownExpanded,
                    onExpandedChange = { categoryDropdownExpanded = it },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    OutlinedTextField(
                        value = selectedCategoryName,
                        onValueChange = {},
                        readOnly = true,
                        label = { Text("Categoría *") },
                        trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = categoryDropdownExpanded) },
                        modifier = Modifier.fillMaxWidth().menuAnchor(),
                        shape = RoundedCornerShape(12.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = GoldAccent,
                            unfocusedBorderColor = CardBorder,
                            focusedContainerColor = CreamBackground,
                            unfocusedContainerColor = CreamBackground
                        )
                    )

                    ExposedDropdownMenu(
                        expanded = categoryDropdownExpanded,
                        onDismissRequest = { categoryDropdownExpanded = false }
                    ) {
                        categories.forEach { cat ->
                            DropdownMenuItem(
                                text = { Text(cat.name) },
                                onClick = {
                                    selectedCategoryId = cat.id
                                    categoryDropdownExpanded = false
                                }
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(10.dp))

                // Price
                OutlinedTextField(
                    value = priceText,
                    onValueChange = { priceText = it; errorMessage = null },
                    label = { Text("Precio (COP) *") },
                    placeholder = { Text("Ej. 35000") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    modifier = Modifier.fillMaxWidth().testTag("product_edit_price"),
                    shape = RoundedCornerShape(12.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = GoldAccent,
                        unfocusedBorderColor = CardBorder,
                        focusedContainerColor = CreamBackground,
                        unfocusedContainerColor = CreamBackground
                    ),
                    singleLine = true
                )

                Spacer(modifier = Modifier.height(10.dp))

                // Description
                OutlinedTextField(
                    value = description,
                    onValueChange = { description = it },
                    label = { Text("Descripción") },
                    placeholder = { Text("Detalles del plato...") },
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = GoldAccent,
                        unfocusedBorderColor = CardBorder,
                        focusedContainerColor = CreamBackground,
                        unfocusedContainerColor = CreamBackground
                    ),
                    maxLines = 3
                )

                Spacer(modifier = Modifier.height(10.dp))

                // Ingredients
                OutlinedTextField(
                    value = ingredients,
                    onValueChange = { ingredients = it },
                    label = { Text("Ingredientes") },
                    placeholder = { Text("Tomate, albahaca, queso...") },
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = GoldAccent,
                        unfocusedBorderColor = CardBorder,
                        focusedContainerColor = CreamBackground,
                        unfocusedContainerColor = CreamBackground
                    ),
                    maxLines = 2
                )

                Spacer(modifier = Modifier.height(10.dp))

                // Photo Upload / URL
                ImageUploadField(
                    label = "Foto del plato",
                    value = image,
                    onValueChange = { image = it }
                )

                Spacer(modifier = Modifier.height(14.dp))

                // Toggles
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text("Disponible para clientes", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        Text("Muestra el plato en la carta", fontSize = 11.sp, color = MutedText)
                    }
                    Switch(
                        checked = active,
                        onCheckedChange = { active = it },
                        colors = SwitchDefaults.colors(checkedThumbColor = EmeraldPrimary)
                    )
                }

                Spacer(modifier = Modifier.height(8.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text("Plato destacado ⭐", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        Text("Se muestra en la portada", fontSize = 11.sp, color = MutedText)
                    }
                    Switch(
                        checked = featured,
                        onCheckedChange = { featured = it },
                        colors = SwitchDefaults.colors(checkedThumbColor = GoldAccent)
                    )
                }

                Spacer(modifier = Modifier.height(14.dp))

                // Stock & low-inventory alert configuration
                val parsedStock = (stockQtyText.toIntOrNull() ?: 0).coerceAtLeast(0)
                val parsedThreshold = (lowStockThresholdText.toIntOrNull() ?: 5).coerceAtLeast(1)

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(CreamBackground)
                        .border(1.dp, CardBorder, RoundedCornerShape(14.dp))
                        .padding(12.dp)
                        .testTag("product_edit_stock_card"),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Inventory2,
                                contentDescription = null,
                                tint = EmeraldPrimary,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Column {
                                Text(
                                    text = "Control de inventario y stock",
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 13.sp,
                                    color = InkText
                                )
                                Text(
                                    text = "Activa alertas de bajo inventario en la carta",
                                    fontSize = 11.sp,
                                    color = MutedText
                                )
                            }
                        }
                        Switch(
                            checked = stockEnabled,
                            onCheckedChange = { enabled ->
                                stockEnabled = enabled
                                if (enabled && stockQtyText.toIntOrNull() == null) {
                                    stockQtyText = "10"
                                }
                                errorMessage = null
                            },
                            colors = SwitchDefaults.colors(checkedThumbColor = EmeraldPrimary),
                            modifier = Modifier.testTag("product_edit_stock_toggle")
                        )
                    }

                    if (stockEnabled) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            OutlinedIconButton(
                                onClick = {
                                    val next = (parsedStock - 1).coerceAtLeast(0)
                                    stockQtyText = next.toString()
                                    errorMessage = null
                                },
                                modifier = Modifier
                                    .minimumInteractiveComponentSize()
                                    .testTag("product_edit_stock_minus")
                            ) {
                                Icon(Icons.Default.Remove, contentDescription = "Reducir stock")
                            }

                            OutlinedTextField(
                                value = stockQtyText,
                                onValueChange = { raw ->
                                    val filtered = raw.filter { it.isDigit() }
                                    stockQtyText = filtered
                                    errorMessage = null
                                },
                                label = { Text("Stock disp.", fontSize = 11.sp) },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                textStyle = MaterialTheme.typography.titleMedium.copy(
                                    fontWeight = FontWeight.Bold,
                                    textAlign = TextAlign.Center
                                ),
                                singleLine = true,
                                shape = RoundedCornerShape(12.dp),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedBorderColor = GoldAccent,
                                    unfocusedBorderColor = CardBorder,
                                    focusedContainerColor = CreamSurface,
                                    unfocusedContainerColor = CreamSurface
                                ),
                                modifier = Modifier
                                    .weight(1f)
                                    .testTag("product_edit_stock_input")
                            )

                            OutlinedIconButton(
                                onClick = {
                                    val next = parsedStock + 1
                                    stockQtyText = next.toString()
                                    errorMessage = null
                                },
                                modifier = Modifier
                                    .minimumInteractiveComponentSize()
                                    .testTag("product_edit_stock_plus")
                            ) {
                                Icon(Icons.Default.Add, contentDescription = "Aumentar stock")
                            }
                        }

                        OutlinedTextField(
                            value = lowStockThresholdText,
                            onValueChange = { raw ->
                                lowStockThresholdText = raw.filter { it.isDigit() }
                                errorMessage = null
                            },
                            label = { Text("Alerta stock bajo (≤ unidades)") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            singleLine = true,
                            shape = RoundedCornerShape(12.dp),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedBorderColor = GoldAccent,
                                unfocusedBorderColor = CardBorder,
                                focusedContainerColor = CreamSurface,
                                unfocusedContainerColor = CreamSurface
                            ),
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("product_edit_low_stock_threshold_input")
                        )

                        val (badgeBg, badgeTextColor, badgeLabel) = when {
                            parsedStock <= 0 -> Triple(
                                Color(0xFFFDECEA),
                                DangerRed,
                                "Agotado (0 unidades disponibles)"
                            )
                            parsedStock <= parsedThreshold -> Triple(
                                Color(0xFFFFF3CD),
                                Color(0xFF7C4D03),
                                "Alerta: Nivel bajo de inventario ($parsedStock un.)"
                            )
                            else -> Triple(
                                Color(0xFFE4F5EC),
                                OkGreen,
                                "Stock saludable ($parsedStock un.)"
                            )
                        }
                        androidx.compose.foundation.layout.Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(badgeBg)
                                .padding(horizontal = 10.dp, vertical = 5.dp)
                                .testTag("product_edit_stock_status_badge")
                        ) {
                            Text(
                                text = badgeLabel,
                                color = badgeTextColor,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }

                if (errorMessage != null) {
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = errorMessage ?: "",
                        color = MaterialTheme.colorScheme.error,
                        style = MaterialTheme.typography.bodySmall,
                        fontWeight = FontWeight.Bold
                    )
                }

                Spacer(modifier = Modifier.height(16.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    TextButton(onClick = onDismiss, modifier = Modifier.weight(1f)) {
                        Text("Cancelar", color = MutedText)
                    }

                    Button(
                        onClick = {
                            if (name.trim().isBlank()) {
                                errorMessage = "El nombre es obligatorio"
                                return@Button
                            }
                            val priceVal = priceText.toDoubleOrNull()
                            if (priceVal == null || priceVal <= 0) {
                                errorMessage = "Ingresa un precio válido"
                                return@Button
                            }
                            if (selectedCategoryId.isBlank()) {
                                errorMessage = "Selecciona una categoría"
                                return@Button
                            }
                            val normalizedStock = if (stockEnabled) {
                                val s = stockQtyText.toIntOrNull()
                                if (s == null || s < 0) {
                                    errorMessage = "Ingresa una cantidad de stock válida"
                                    return@Button
                                }
                                s
                            } else {
                                null
                            }
                            val normalizedThreshold = (lowStockThresholdText.toIntOrNull() ?: 5).coerceAtLeast(1)

                            val product = Product(
                                id = initialProduct?.id ?: "",
                                name = name.trim(),
                                categoryId = selectedCategoryId,
                                price = priceVal,
                                description = description.trim(),
                                ingredients = ingredients.trim(),
                                image = image.trim().ifBlank {
                                    // Default placeholder photo if blank
                                    "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=70"
                                },
                                active = active,
                                featured = featured,
                                stock = normalizedStock,
                                lowStockThreshold = normalizedThreshold
                            )
                            onSave(product)
                            onDismiss()
                        },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = GoldAccent,
                            contentColor = Color(0xFF241B06)
                        ),
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier.weight(1.5f).height(46.dp).testTag("save_product_button")
                    ) {
                        Text("Guardar plato", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    }
                }
            }
        }
    }
}
