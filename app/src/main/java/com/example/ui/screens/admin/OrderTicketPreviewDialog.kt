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
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Print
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
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.example.data.models.Order
import com.example.data.models.RestaurantSettings
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CreamBackground
import com.example.ui.theme.CreamSurface
import com.example.ui.theme.EmeraldPrimary
import com.example.ui.theme.GoldAccent
import com.example.ui.theme.InkText
import com.example.ui.theme.MutedText
import com.example.util.OrderTicketPrinter
import com.example.util.WhatsAppHelper

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun OrderTicketPreviewDialog(
    orders: List<Order>,
    selectedOrder: Order,
    settings: RestaurantSettings,
    onSelectOrder: (Order) -> Unit,
    onDismiss: () -> Unit,
    onNotify: (String) -> Unit = {}
) {
    val context = LocalContext.current
    var dropdownExpanded by remember { mutableStateOf(false) }
    val restaurantName = settings.name.trim().ifBlank { "Restaurante Online" }

    Dialog(onDismissRequest = onDismiss) {
        Card(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .border(1.dp, CardBorder, RoundedCornerShape(24.dp))
                .testTag("order_ticket_preview_dialog"),
            colors = CardDefaults.cardColors(containerColor = CreamSurface)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(20.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Default.Print,
                            contentDescription = null,
                            tint = EmeraldPrimary,
                            modifier = Modifier.size(20.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = "Ticket de Pedido",
                            style = MaterialTheme.typography.titleMedium.copy(
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Serif
                            ),
                            color = InkText
                        )
                    }
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Default.Close, contentDescription = "Cerrar")
                    }
                }

                if (orders.size > 1) {
                    Spacer(modifier = Modifier.height(8.dp))
                    ExposedDropdownMenuBox(
                        expanded = dropdownExpanded,
                        onExpandedChange = { dropdownExpanded = it },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        OutlinedTextField(
                            value = "#${selectedOrder.code} · ${selectedOrder.customer}",
                            onValueChange = {},
                            readOnly = true,
                            label = { Text("Pedido seleccionado") },
                            trailingIcon = {
                                ExposedDropdownMenuDefaults.TrailingIcon(expanded = dropdownExpanded)
                            },
                            modifier = Modifier
                                .fillMaxWidth()
                                .menuAnchor()
                                .testTag("ticket_order_selector"),
                            shape = RoundedCornerShape(12.dp),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedBorderColor = GoldAccent,
                                unfocusedBorderColor = CardBorder,
                                focusedContainerColor = CreamBackground,
                                unfocusedContainerColor = CreamBackground
                            )
                        )

                        ExposedDropdownMenu(
                            expanded = dropdownExpanded,
                            onDismissRequest = { dropdownExpanded = false }
                        ) {
                            orders.forEach { orderItem ->
                                DropdownMenuItem(
                                    text = {
                                        Text(
                                            "#${orderItem.code} · ${orderItem.customer} · ${
                                                WhatsAppHelper.formatMoney(orderItem.total, settings.currency)
                                            }",
                                            fontSize = 13.sp
                                        )
                                    },
                                    onClick = {
                                        onSelectOrder(orderItem)
                                        dropdownExpanded = false
                                    }
                                )
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(12.dp))

                // Thermal receipt paper preview (scrollable for long orders)
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f, fill = false)
                        .verticalScroll(rememberScrollState())
                        .clip(RoundedCornerShape(14.dp))
                        .background(Color(0xFFFFFDF8))
                        .border(1.dp, Color(0xFFCFC6B5), RoundedCornerShape(14.dp))
                        .padding(16.dp)
                        .testTag("ticket_paper_preview")
                ) {
                    Text(
                        text = restaurantName,
                        fontFamily = FontFamily.Serif,
                        fontWeight = FontWeight.Bold,
                        fontSize = 18.sp,
                        color = EmeraldPrimary,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth()
                    )
                    if (settings.address.isNotBlank()) {
                        Text(
                            text = settings.address,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 11.sp,
                            color = MutedText,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    if (settings.phone.isNotBlank()) {
                        Text(
                            text = "Tel: ${settings.phone}",
                            fontFamily = FontFamily.Monospace,
                            fontSize = 11.sp,
                            color = MutedText,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }

                    HorizontalDivider(
                        color = Color(0xFFCFC6B5),
                        modifier = Modifier.padding(vertical = 10.dp)
                    )

                    TicketKeyValueRow("Pedido:", "#${selectedOrder.code}", bold = true)
                    TicketKeyValueRow("Fecha:", OrderTicketPrinter.formatDateTime(selectedOrder.createdAt))
                    TicketKeyValueRow("Estado:", selectedOrder.status.label)
                    TicketKeyValueRow("Cliente:", selectedOrder.customer)
                    TicketKeyValueRow("Teléfono:", selectedOrder.phone)
                    val deliveryPreviewText = when (selectedOrder.deliveryType) {
                        "domicilio" -> "Domicilio"
                        "mesa" -> if ((selectedOrder.tableNumber ?: 0) > 0) "En mesa (Mesa #${selectedOrder.tableNumber})" else "En mesa"
                        else -> "Recoger en local"
                    }
                    TicketKeyValueRow("Entrega:", deliveryPreviewText)
                    if (selectedOrder.deliveryType == "mesa" && (selectedOrder.tableNumber ?: 0) > 0) {
                        TicketKeyValueRow("Mesa:", "Mesa #${selectedOrder.tableNumber}", bold = true)
                    }
                    if (selectedOrder.deliveryType == "domicilio" && selectedOrder.address.isNotBlank()) {
                        TicketKeyValueRow("Dirección:", selectedOrder.address)
                    }
                    TicketKeyValueRow("Pago:", selectedOrder.paymentMethod)
                    if (selectedOrder.notes.isNotBlank()) {
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "Notas: ${selectedOrder.notes}",
                            fontFamily = FontFamily.Monospace,
                            fontSize = 11.sp,
                            color = InkText
                        )
                    }

                    HorizontalDivider(
                        color = Color(0xFFCFC6B5),
                        modifier = Modifier.padding(vertical = 10.dp)
                    )

                    Text(
                        text = "RESUMEN DE ARTÍCULOS",
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Bold,
                        fontSize = 11.sp,
                        color = InkText
                    )
                    Spacer(modifier = Modifier.height(6.dp))

                    selectedOrder.items.forEach { item ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 2.dp),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "${item.quantity}x ${item.name}",
                                    fontFamily = FontFamily.Monospace,
                                    fontSize = 12.sp,
                                    color = InkText
                                )
                                Text(
                                    text = "  ${WhatsAppHelper.formatMoney(item.price, settings.currency)} c/u",
                                    fontFamily = FontFamily.Monospace,
                                    fontSize = 10.sp,
                                    color = MutedText
                                )
                            }
                            Text(
                                text = WhatsAppHelper.formatMoney(
                                    item.price * item.quantity,
                                    settings.currency
                                ),
                                fontFamily = FontFamily.Monospace,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                                color = InkText
                            )
                        }
                    }

                    HorizontalDivider(
                        color = Color(0xFFCFC6B5),
                        modifier = Modifier.padding(vertical = 10.dp)
                    )

                    TicketKeyValueRow(
                        "Subtotal:",
                        WhatsAppHelper.formatMoney(selectedOrder.subtotal, settings.currency)
                    )
                    if (selectedOrder.deliveryCost > 0) {
                        TicketKeyValueRow(
                            "Domicilio:",
                            WhatsAppHelper.formatMoney(selectedOrder.deliveryCost, settings.currency)
                        )
                    }
                    Spacer(modifier = Modifier.height(4.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "TOTAL",
                            fontFamily = FontFamily.Monospace,
                            fontWeight = FontWeight.Bold,
                            fontSize = 15.sp,
                            color = EmeraldPrimary
                        )
                        Text(
                            text = WhatsAppHelper.formatMoney(selectedOrder.total, settings.currency),
                            fontFamily = FontFamily.Monospace,
                            fontWeight = FontWeight.Bold,
                            fontSize = 15.sp,
                            color = EmeraldPrimary
                        )
                    }
                }

                Spacer(modifier = Modifier.height(14.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedButton(
                        onClick = {
                            val text = OrderTicketPrinter.buildPlainTextTicket(selectedOrder, settings)
                            WhatsAppHelper.copyToClipboard(context, text)
                            onNotify("Ticket copiado al portapapeles")
                        },
                        modifier = Modifier
                            .weight(1f)
                            .testTag("ticket_preview_copy_button"),
                        shape = RoundedCornerShape(999.dp)
                    ) {
                        Icon(
                            Icons.Default.ContentCopy,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Copiar", fontSize = 12.sp)
                    }

                    Button(
                        onClick = {
                            OrderTicketPrinter.printOrderTicket(
                                context = context,
                                order = selectedOrder,
                                settings = settings,
                                onPrintStarted = { onNotify("Preparando impresión del ticket #${selectedOrder.code}") },
                                onError = { msg -> onNotify(msg) }
                            )
                        },
                        modifier = Modifier
                            .weight(1f)
                            .testTag("ticket_preview_print_button"),
                        shape = RoundedCornerShape(999.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = EmeraldPrimary,
                            contentColor = Color.White
                        )
                    ) {
                        Icon(
                            Icons.Default.Print,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Imprimir", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
private fun TicketKeyValueRow(
    label: String,
    value: String,
    bold: Boolean = false
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 1.dp),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(
            text = label,
            fontFamily = FontFamily.Monospace,
            fontSize = 11.sp,
            color = MutedText
        )
        Spacer(modifier = Modifier.width(8.dp))
        Text(
            text = value,
            fontFamily = FontFamily.Monospace,
            fontWeight = if (bold) FontWeight.Bold else FontWeight.Medium,
            fontSize = 11.sp,
            color = InkText,
            textAlign = TextAlign.End
        )
    }
}
