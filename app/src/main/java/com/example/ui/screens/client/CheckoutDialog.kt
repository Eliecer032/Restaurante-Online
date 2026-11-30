package com.example.ui.screens.client

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.DeliveryDining
import androidx.compose.material.icons.filled.Restaurant
import androidx.compose.material.icons.filled.Store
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
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.example.data.models.CartItem
import com.example.data.models.Order
import com.example.data.models.OrderStatus
import com.example.data.models.RestaurantSettings
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CreamBackground
import com.example.ui.theme.CreamSurface
import com.example.ui.theme.EmeraldPrimary
import com.example.ui.theme.GoldAccent
import com.example.ui.theme.GoldDark
import com.example.ui.theme.InkText
import com.example.ui.theme.MutedText
import com.example.util.WhatsAppHelper

fun activeOrdersByTable(orders: List<Order>): Map<Int, Order> {
    val result = LinkedHashMap<Int, Order>()
    orders
        .asSequence()
        .filter {
            it.deliveryType == "mesa" &&
                (it.tableNumber ?: 0) > 0 &&
                it.status != OrderStatus.ENTREGADO &&
                it.status != OrderStatus.CANCELADO
        }
        .sortedByDescending { it.createdAt }
        .forEach { order ->
            val table = order.tableNumber ?: return@forEach
            if (!result.containsKey(table)) {
                result[table] = order
            }
        }
    return result
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CheckoutDialog(
    cartItems: List<CartItem>,
    settings: RestaurantSettings,
    orders: List<Order> = emptyList(),
    onDismiss: () -> Unit,
    onSubmit: (
        name: String,
        phone: String,
        deliveryType: String,
        tableNumber: Int?,
        address: String,
        paymentMethod: String,
        notes: String
    ) -> Unit
) {
    var name by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var deliveryType by remember { mutableStateOf("domicilio") } // "domicilio", "recoger", or "mesa"
    var selectedTableNumber by remember { mutableStateOf<Int?>(null) }
    var address by remember { mutableStateOf("") }
    var selectedPayment by remember { mutableStateOf(settings.payments.firstOrNull() ?: "Efectivo") }
    var notes by remember { mutableStateOf("") }

    var paymentDropdownExpanded by remember { mutableStateOf(false) }

    var errorMessage by remember { mutableStateOf<String?>(null) }

    val configuredTableCount = settings.tableCount.coerceIn(0, 200)
    val occupiedTablesMap = remember(orders) { activeOrdersByTable(orders) }
    val selectedActiveOrder = selectedTableNumber?.let { occupiedTablesMap[it] }
    val subtotal = cartItems.sumOf { it.total }
    val effectiveDelivery = if (deliveryType == "domicilio") settings.deliveryCost else 0.0
    val total = subtotal + effectiveDelivery

    Dialog(onDismissRequest = onDismiss) {
        Card(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .border(1.dp, CardBorder, RoundedCornerShape(24.dp))
                .testTag("checkout_dialog"),
            colors = CardDefaults.cardColors(containerColor = CreamSurface)
        ) {
            Column(
                modifier = Modifier
                    .padding(20.dp)
                    .verticalScroll(rememberScrollState())
            ) {
                // Header
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Finalizar Pedido",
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

                // Name field
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it; errorMessage = null },
                    label = { Text("Nombre completo *") },
                    placeholder = { Text("Ej. Ana Pérez") },
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("checkout_name_input"),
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

                // Phone field
                OutlinedTextField(
                    value = phone,
                    onValueChange = { phone = it; errorMessage = null },
                    label = { Text("Teléfono de contacto *") },
                    placeholder = { Text("300 123 4567") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("checkout_phone_input"),
                    shape = RoundedCornerShape(12.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = GoldAccent,
                        unfocusedBorderColor = CardBorder,
                        focusedContainerColor = CreamBackground,
                        unfocusedContainerColor = CreamBackground
                    ),
                    singleLine = true
                )

                Spacer(modifier = Modifier.height(14.dp))

                // Delivery Selector
                Text(
                    text = "Método de entrega",
                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                    color = InkText
                )
                Spacer(modifier = Modifier.height(6.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    val isDomicilio = deliveryType == "domicilio"
                    val isRecoger = deliveryType == "recoger"
                    val isMesa = deliveryType == "mesa"
                    DeliveryOptionCard(
                        title = "Domicilio",
                        subtitle = "+ ${WhatsAppHelper.formatMoney(settings.deliveryCost, settings.currency)}",
                        icon = Icons.Default.DeliveryDining,
                        isSelected = isDomicilio,
                        onClick = { deliveryType = "domicilio"; errorMessage = null },
                        modifier = Modifier
                            .weight(1f)
                            .testTag("delivery_option_domicilio")
                    )

                    DeliveryOptionCard(
                        title = "Recoger",
                        subtitle = "En el local",
                        icon = Icons.Default.Store,
                        isSelected = isRecoger,
                        onClick = { deliveryType = "recoger"; errorMessage = null },
                        modifier = Modifier
                            .weight(1f)
                            .testTag("delivery_option_recoger")
                    )

                    if (configuredTableCount > 0) {
                        DeliveryOptionCard(
                            title = "En mesa",
                            subtitle = "1 - $configuredTableCount",
                            icon = Icons.Default.Restaurant,
                            isSelected = isMesa,
                            onClick = { deliveryType = "mesa"; errorMessage = null },
                            modifier = Modifier
                                .weight(1f)
                                .testTag("delivery_option_mesa")
                        )
                    }
                }

                if (deliveryType == "mesa" && configuredTableCount > 0) {
                    Spacer(modifier = Modifier.height(10.dp))
                    Text(
                        text = "Selecciona tu mesa (1 - $configuredTableCount) *",
                        style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                        color = InkText
                    )
                    if (occupiedTablesMap.isNotEmpty()) {
                        Spacer(modifier = Modifier.height(4.dp))
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(8.dp)
                                        .clip(CircleShape)
                                        .background(CardBorder)
                                )
                                Text("Disponible", fontSize = 11.sp, color = MutedText)
                            }
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(8.dp)
                                        .clip(CircleShape)
                                        .background(GoldDark)
                                )
                                Text(
                                    "Pedido en curso",
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = GoldDark
                                )
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(6.dp))
                    Column(
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("checkout_table_selector_grid")
                    ) {
                        (1..configuredTableCount).toList().chunked(2).forEach { rowTables ->
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                rowTables.forEach { tableNum ->
                                    val activeOrder = occupiedTablesMap[tableNum]
                                    val isOccupied = activeOrder != null
                                    val isChosen = selectedTableNumber == tableNum
                                    val containerColor = when {
                                        isChosen -> EmeraldPrimary
                                        isOccupied -> GoldAccent.copy(alpha = 0.14f)
                                        else -> CreamBackground
                                    }
                                    val borderColor = when {
                                        isChosen -> GoldAccent
                                        isOccupied -> GoldDark.copy(alpha = 0.55f)
                                        else -> CardBorder
                                    }
                                    Box(
                                        modifier = Modifier
                                            .weight(1f)
                                            .heightIn(min = 60.dp)
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(containerColor)
                                            .border(
                                                width = if (isChosen || isOccupied) 1.5.dp else 1.dp,
                                                color = borderColor,
                                                shape = RoundedCornerShape(12.dp)
                                            )
                                            .clickable {
                                                selectedTableNumber = tableNum
                                                errorMessage = null
                                            }
                                            .padding(horizontal = 10.dp, vertical = 8.dp)
                                            .testTag("checkout_table_btn_$tableNum")
                                    ) {
                                        Column(
                                            verticalArrangement = Arrangement.spacedBy(4.dp),
                                            modifier = Modifier.fillMaxWidth()
                                        ) {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Text(
                                                    text = "Mesa #$tableNum",
                                                    fontSize = 13.sp,
                                                    fontWeight = FontWeight.Bold,
                                                    color = if (isChosen) Color.White else InkText
                                                )
                                                if (isOccupied) {
                                                    Box(
                                                        modifier = Modifier
                                                            .size(8.dp)
                                                            .clip(CircleShape)
                                                            .background(
                                                                if (isChosen) GoldAccent else GoldDark
                                                            )
                                                    )
                                                }
                                            }
                                            if (activeOrder != null) {
                                                Box(
                                                    modifier = Modifier
                                                        .clip(RoundedCornerShape(999.dp))
                                                        .background(
                                                            if (isChosen) GoldAccent.copy(alpha = 0.28f)
                                                            else GoldAccent.copy(alpha = 0.24f)
                                                        )
                                                        .padding(horizontal = 6.dp, vertical = 2.dp)
                                                        .testTag("checkout_table_occupied_badge_$tableNum")
                                                ) {
                                                    Text(
                                                        text = "Pedido en curso",
                                                        fontSize = 10.sp,
                                                        fontWeight = FontWeight.Bold,
                                                        color = if (isChosen) Color(0xFFFFF3CC) else Color(0xFF7C5808)
                                                    )
                                                }
                                                Text(
                                                    text = "#${activeOrder.code}",
                                                    fontSize = 11.sp,
                                                    fontWeight = FontWeight.Bold,
                                                    fontFamily = FontFamily.Monospace,
                                                    color = if (isChosen) Color.White else EmeraldPrimary,
                                                    modifier = Modifier.testTag("checkout_table_order_code_$tableNum")
                                                )
                                            } else {
                                                Text(
                                                    text = "Disponible",
                                                    fontSize = 10.sp,
                                                    color = if (isChosen) Color(0xFFC4D5CC) else MutedText
                                                )
                                            }
                                        }
                                    }
                                }
                                if (rowTables.size == 1) {
                                    Spacer(modifier = Modifier.weight(1f))
                                }
                            }
                        }
                    }

                    if (selectedActiveOrder != null) {
                        Spacer(modifier = Modifier.height(8.dp))
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(GoldAccent.copy(alpha = 0.14f))
                                .border(1.dp, GoldDark.copy(alpha = 0.4f), RoundedCornerShape(10.dp))
                                .padding(horizontal = 10.dp, vertical = 8.dp)
                                .testTag("checkout_table_occupied_notice")
                        ) {
                            Text(
                                text = "La Mesa #${selectedActiveOrder.tableNumber} tiene un Pedido en curso (#${selectedActiveOrder.code}). Si deseas agregar más platos a esta mesa, puedes continuar.",
                                fontSize = 11.sp,
                                color = Color(0xFF6C4D07),
                                lineHeight = 15.sp
                            )
                        }
                    }
                }

                if (deliveryType == "domicilio") {
                    Spacer(modifier = Modifier.height(10.dp))
                    OutlinedTextField(
                        value = address,
                        onValueChange = { address = it; errorMessage = null },
                        label = { Text("Dirección de entrega *") },
                        placeholder = { Text("Calle 00 #00-00, barrio, apto") },
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("checkout_address_input"),
                        shape = RoundedCornerShape(12.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = GoldAccent,
                            unfocusedBorderColor = CardBorder,
                            focusedContainerColor = CreamBackground,
                            unfocusedContainerColor = CreamBackground
                        )
                    )
                }

                Spacer(modifier = Modifier.height(14.dp))

                // Payment Method
                ExposedDropdownMenuBox(
                    expanded = paymentDropdownExpanded,
                    onExpandedChange = { paymentDropdownExpanded = it },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    OutlinedTextField(
                        value = selectedPayment,
                        onValueChange = {},
                        readOnly = true,
                        label = { Text("Método de pago") },
                        trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = paymentDropdownExpanded) },
                        modifier = Modifier
                            .fillMaxWidth()
                            .menuAnchor(),
                        shape = RoundedCornerShape(12.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = GoldAccent,
                            unfocusedBorderColor = CardBorder,
                            focusedContainerColor = CreamBackground,
                            unfocusedContainerColor = CreamBackground
                        )
                    )

                    ExposedDropdownMenu(
                        expanded = paymentDropdownExpanded,
                        onDismissRequest = { paymentDropdownExpanded = false }
                    ) {
                        settings.payments.forEach { payment ->
                            DropdownMenuItem(
                                text = { Text(payment) },
                                onClick = {
                                    selectedPayment = payment
                                    paymentDropdownExpanded = false
                                }
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(10.dp))

                // Notes
                OutlinedTextField(
                    value = notes,
                    onValueChange = { notes = it },
                    label = { Text("Observaciones (opcional)") },
                    placeholder = { Text("Sin cebolla, salsa aparte, cambio de $50k...") },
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

                // Summary
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(CreamBackground)
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("Subtotal", fontSize = 12.sp, color = MutedText)
                        Text(WhatsAppHelper.formatMoney(subtotal, settings.currency), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("Domicilio", fontSize = 12.sp, color = MutedText)
                        Text(WhatsAppHelper.formatMoney(effectiveDelivery, settings.currency), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }

                    HorizontalDivider(color = CardBorder, modifier = Modifier.padding(vertical = 4.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Total estimado", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = InkText)
                        Text(
                            WhatsAppHelper.formatMoney(total, settings.currency),
                            fontSize = 16.sp,
                            fontWeight = FontWeight.Bold,
                            color = EmeraldPrimary,
                            fontFamily = FontFamily.Serif
                        )
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    TextButton(
                        onClick = onDismiss,
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Cancelar", color = MutedText)
                    }

                    Button(
                        onClick = {
                            if (name.trim().length < 3) {
                                errorMessage = "Por favor ingresa tu nombre completo"
                                return@Button
                            }
                            if (phone.replace("[^0-9]".toRegex(), "").length < 7) {
                                errorMessage = "Por favor ingresa un número de teléfono válido"
                                return@Button
                            }
                            if (deliveryType == "domicilio" && address.trim().length < 5) {
                                errorMessage = "Por favor ingresa tu dirección de entrega"
                                return@Button
                            }
                            if (deliveryType == "mesa" && selectedTableNumber == null) {
                                errorMessage = "Por favor selecciona el número de tu mesa"
                                return@Button
                            }
                            onSubmit(
                                name.trim(),
                                phone.trim(),
                                deliveryType,
                                if (deliveryType == "mesa") selectedTableNumber else null,
                                address.trim(),
                                selectedPayment,
                                notes.trim()
                            )
                        },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = GoldAccent,
                            contentColor = Color(0xFF241B06)
                        ),
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier
                            .weight(2f)
                            .height(48.dp)
                            .testTag("submit_whatsapp_order_button")
                    ) {
                        Text("Enviar por WhatsApp", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    }
                }
            }
        }
    }
}

@Composable
private fun DeliveryOptionCard(
    title: String,
    subtitle: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    isSelected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .background(if (isSelected) EmeraldPrimary else CreamBackground)
            .border(
                width = if (isSelected) 2.dp else 1.dp,
                color = if (isSelected) EmeraldPrimary else CardBorder,
                shape = RoundedCornerShape(12.dp)
            )
            .clickable { onClick() }
            .padding(10.dp)
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = if (isSelected) GoldAccent else InkText,
                modifier = Modifier.size(22.dp)
            )
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = title,
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold,
                color = if (isSelected) Color.White else InkText
            )
            Text(
                text = subtitle,
                fontSize = 10.sp,
                color = if (isSelected) Color(0xFFC4D5CC) else MutedText
            )
        }
    }
}
