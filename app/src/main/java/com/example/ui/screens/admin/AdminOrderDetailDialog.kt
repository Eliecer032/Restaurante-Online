package com.example.ui.screens.admin

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Print
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.*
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
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.example.data.models.Order
import com.example.data.models.OrderStatus
import com.example.data.models.RestaurantSettings
import com.example.ui.components.OrderStatusBadge
import com.example.ui.components.OrderStatusTimeline
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CreamBackground
import com.example.ui.theme.CreamSurface
import com.example.ui.theme.DangerRed
import com.example.ui.theme.EmeraldPrimary
import com.example.ui.theme.GoldAccent
import com.example.ui.theme.InkText
import com.example.ui.theme.MutedText
import com.example.util.OrderTicketPrinter
import com.example.util.WhatsAppHelper
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminOrderDetailDialog(
    order: Order,
    currency: String,
    settings: RestaurantSettings = RestaurantSettings(),
    onDismiss: () -> Unit,
    onStatusChange: (OrderStatus) -> Unit,
    onDelete: () -> Unit,
    onPrintTicket: (() -> Unit)? = null
) {
    val context = LocalContext.current
    var statusDropdownExpanded by remember { mutableStateOf(false) }
    val sdf = SimpleDateFormat("EEEE, d 'de' MMMM yyyy, HH:mm", Locale("es", "CO"))

    Dialog(onDismissRequest = onDismiss) {
        Card(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .border(1.dp, CardBorder, RoundedCornerShape(24.dp))
                .testTag("admin_order_detail_dialog"),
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
                    Column {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = "Pedido #${order.code}",
                                style = MaterialTheme.typography.titleLarge.copy(
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Serif
                                ),
                                color = InkText
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            OrderStatusBadge(status = order.status)
                        }
                        Text(
                            text = sdf.format(Date(order.createdAt)),
                            fontSize = 11.sp,
                            color = MutedText
                        )
                    }

                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Default.Close, contentDescription = "Cerrar")
                    }
                }

                HorizontalDivider(color = CardBorder, modifier = Modifier.padding(vertical = 10.dp))

                // Customer info card
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(CreamBackground)
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(text = "DATOS DEL CLIENTE", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = EmeraldPrimary, letterSpacing = 1.sp)
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("Cliente:", fontSize = 12.sp, color = MutedText)
                        Text(order.customer, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = InkText)
                    }
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("Teléfono:", fontSize = 12.sp, color = MutedText)
                        Text(order.phone, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = EmeraldPrimary)
                    }
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("Entrega:", fontSize = 12.sp, color = MutedText)
                        val deliveryText = when (order.deliveryType) {
                            "domicilio" -> "🛵 Domicilio"
                            "mesa" -> if ((order.tableNumber ?: 0) > 0) "🍽️ En mesa (Mesa #${order.tableNumber})" else "🍽️ En mesa"
                            else -> "🏠 Recoger"
                        }
                        Text(deliveryText, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }
                    if (order.deliveryType == "mesa" && (order.tableNumber ?: 0) > 0) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Mesa:", fontSize = 12.sp, color = MutedText)
                            Text("Mesa #${order.tableNumber}", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = EmeraldPrimary)
                        }
                    }
                    if (order.deliveryType == "domicilio") {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Dirección:", fontSize = 12.sp, color = MutedText)
                            Text(order.address, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = InkText)
                        }
                    }
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("Método de pago:", fontSize = 12.sp, color = MutedText)
                        Text(order.paymentMethod, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }
                    if (order.notes.isNotBlank()) {
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(text = "Notas: ${order.notes}", fontSize = 11.sp, color = InkText, fontWeight = FontWeight.Medium)
                    }
                }

                Spacer(modifier = Modifier.height(12.dp))

                // Visual status history timeline
                OrderStatusTimeline(order = order)

                Spacer(modifier = Modifier.height(12.dp))

                // Items list
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(CreamBackground)
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(text = "PRODUCTOS", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = EmeraldPrimary, letterSpacing = 1.sp)
                    order.items.forEach { item ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text("${item.quantity} x ${item.name}", fontSize = 12.sp, color = InkText, modifier = Modifier.weight(1f))
                            Text(WhatsAppHelper.formatMoney(item.price * item.quantity, currency), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }
                    HorizontalDivider(color = CardBorder, modifier = Modifier.padding(vertical = 4.dp))
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("Subtotal", fontSize = 12.sp, color = MutedText)
                        Text(WhatsAppHelper.formatMoney(order.subtotal, currency), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }
                    if (order.deliveryCost > 0) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Domicilio", fontSize = 12.sp, color = MutedText)
                            Text(WhatsAppHelper.formatMoney(order.deliveryCost, currency), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("Total", fontSize = 14.sp, fontWeight = FontWeight.Bold)
                        Text(
                            WhatsAppHelper.formatMoney(order.total, currency),
                            fontSize = 16.sp,
                            fontWeight = FontWeight.Bold,
                            color = EmeraldPrimary,
                            fontFamily = FontFamily.Serif
                        )
                    }
                }

                Spacer(modifier = Modifier.height(14.dp))

                // Status Selector
                ExposedDropdownMenuBox(
                    expanded = statusDropdownExpanded,
                    onExpandedChange = { statusDropdownExpanded = it },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    OutlinedTextField(
                        value = "Estado: ${order.status.label}",
                        onValueChange = {},
                        readOnly = true,
                        trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = statusDropdownExpanded) },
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
                        expanded = statusDropdownExpanded,
                        onDismissRequest = { statusDropdownExpanded = false }
                    ) {
                        OrderStatus.entries.forEach { st ->
                            DropdownMenuItem(
                                text = { Text(st.label, fontWeight = FontWeight.Medium) },
                                onClick = {
                                    onStatusChange(st)
                                    statusDropdownExpanded = false
                                }
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(14.dp))

                // Actions: Call, WhatsApp, Share, Delete
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedButton(
                        onClick = {
                            val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:${WhatsAppHelper.cleanPhone(order.phone)}"))
                            context.startActivity(intent)
                        },
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(999.dp)
                    ) {
                        Icon(Icons.Default.Phone, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Llamar", fontSize = 12.sp)
                    }

                    Button(
                        onClick = {
                            val restaurantName = settings.name.ifBlank { "Restaurante Online" }
                            val msg = "Hola ${order.customer}, te escribimos de $restaurantName respecto a tu pedido #${order.code}."
                            WhatsAppHelper.openWhatsApp(context, WhatsAppHelper.cleanPhone(order.phone), msg)
                        },
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(999.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary)
                    ) {
                        Text("WhatsApp", fontSize = 12.sp)
                    }

                    OutlinedButton(
                        onClick = {
                            val receipt = WhatsAppHelper.buildOrderMessage(order, currency)
                            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                                putExtra(Intent.EXTRA_TEXT, receipt)
                                type = "text/plain"
                            }
                            context.startActivity(Intent.createChooser(sendIntent, "Compartir comprobante"))
                        },
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(999.dp)
                    ) {
                        Icon(Icons.Default.Share, contentDescription = "Compartir", modifier = Modifier.size(16.dp))
                    }
                }

                Spacer(modifier = Modifier.height(8.dp))

                Button(
                    onClick = {
                        if (onPrintTicket != null) {
                            onPrintTicket()
                        } else {
                            OrderTicketPrinter.printOrderTicket(context, order, settings)
                        }
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("admin_print_ticket_button"),
                    shape = RoundedCornerShape(999.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = GoldAccent,
                        contentColor = Color(0xFF241B06)
                    )
                ) {
                    Icon(Icons.Default.Print, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Imprimir ticket del pedido", fontSize = 13.sp, fontWeight = FontWeight.Bold)
                }

                Spacer(modifier = Modifier.height(8.dp))

                TextButton(
                    onClick = {
                        onDelete()
                        onDismiss()
                    },
                    modifier = Modifier.align(Alignment.CenterHorizontally)
                ) {
                    Icon(Icons.Default.DeleteOutline, contentDescription = null, tint = DangerRed, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("Eliminar este pedido", color = DangerRed, fontSize = 12.sp)
                }
            }
        }
    }
}
