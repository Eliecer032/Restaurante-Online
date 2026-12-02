package com.example.ui.screens.client

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Chat
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.ReceiptLong
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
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
import com.example.data.models.Order
import com.example.data.models.OrderStatus
import com.example.data.models.RestaurantSettings
import com.example.ui.components.OrderStatusBadge
import com.example.ui.components.OrderStatusTimeline
import com.example.ui.components.SectionHeader
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CreamBackground
import com.example.ui.theme.CreamSurface
import com.example.ui.theme.EmeraldPrimary
import com.example.ui.theme.GoldAccent
import com.example.ui.theme.GoldDark
import com.example.ui.theme.InkText
import com.example.ui.theme.MutedText
import com.example.util.WhatsAppHelper
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class ClientOrderStatusSummary(
    val headline: String,
    val description: String,
    val progress: Float
)

data class ClientOrderLookupResult(
    val trackedOrders: List<Order>,
    val searchMatches: List<Order>,
    val defaultOrder: Order?
)

fun isActiveClientOrder(status: OrderStatus): Boolean =
    status != OrderStatus.ENTREGADO && status != OrderStatus.CANCELADO

fun clientStatusCopy(order: Order): ClientOrderStatusSummary {
    val tableText = if (order.deliveryType == "mesa" && (order.tableNumber ?: 0) > 0) {
        " en tu Mesa #${order.tableNumber}"
    } else ""

    return when (order.status) {
        OrderStatus.PENDIENTE -> ClientOrderStatusSummary(
            headline = "Pedido recibido",
            description = "Tu pedido fue enviado al restaurante y está esperando confirmación.",
            progress = 0.2f
        )
        OrderStatus.CONFIRMADO -> ClientOrderStatusSummary(
            headline = "Pedido confirmado",
            description = "El restaurante confirmó tu pedido y pronto pasará a preparación.",
            progress = 0.4f
        )
        OrderStatus.PREPARACION -> ClientOrderStatusSummary(
            headline = "En preparación",
            description = "Nuestros cocineros están preparando tus platos al momento.",
            progress = 0.65f
        )
        OrderStatus.CAMINO -> when (order.deliveryType) {
            "recoger" -> ClientOrderStatusSummary(
                headline = "¡Listo para recoger!",
                description = "Tu pedido ya está listo y empacado esperando por ti en el local.",
                progress = 0.85f
            )
            "mesa" -> ClientOrderStatusSummary(
                headline = "¡Listo para servir$tableText!",
                description = "Tu pedido va rumbo a tu mesa en este momento.",
                progress = 0.85f
            )
            else -> ClientOrderStatusSummary(
                headline = "En camino",
                description = "El domiciliario ya salió hacia tu dirección.",
                progress = 0.85f
            )
        }
        OrderStatus.ENTREGADO -> ClientOrderStatusSummary(
            headline = "Pedido entregado",
            description = "¡Buen provecho! Esperamos que disfrutes tu pedido.",
            progress = 1f
        )
        OrderStatus.CANCELADO -> ClientOrderStatusSummary(
            headline = "Pedido cancelado",
            description = "Este pedido fue cancelado. Contáctanos por WhatsApp si necesitas ayuda.",
            progress = 0f
        )
    }
}

fun findClientOrders(
    orders: List<Order>,
    trackedOrderIds: List<String>,
    query: String
): ClientOrderLookupResult {
    val sorted = orders.sortedByDescending { it.createdAt }
    val trackedSet = trackedOrderIds.toSet()
    val trackedOrders = sorted.filter { trackedSet.contains(it.id) }

    val cleanQuery = query.trim().removePrefix("#").lowercase()
    val queryDigits = query.filter { it.isDigit() }

    val matches = if (cleanQuery.isBlank()) {
        emptyList()
    } else {
        sorted.filter { order ->
            order.code.trim().lowercase().contains(cleanQuery) ||
                order.id.lowercase() == cleanQuery ||
                (queryDigits.length >= 4 && order.phone.filter { it.isDigit() }.contains(queryDigits))
        }
    }

    val defaultOrder = matches.firstOrNull()
        ?: trackedOrders.firstOrNull { isActiveClientOrder(it.status) }
        ?: trackedOrders.firstOrNull()

    return ClientOrderLookupResult(
        trackedOrders = trackedOrders,
        searchMatches = matches,
        defaultOrder = defaultOrder
    )
}

@Composable
fun ClientOrderStatusScreen(
    orders: List<Order>,
    trackedOrderIds: List<String>,
    selectedOrderId: String?,
    settings: RestaurantSettings,
    onSelectOrder: (String) -> Unit,
    onRefresh: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    var searchQuery by remember { mutableStateOf("") }
    val timeFormatter = remember {
        SimpleDateFormat("dd MMM yyyy, HH:mm", Locale.forLanguageTag("es-CO"))
    }

    val lookup = remember(orders, trackedOrderIds, searchQuery) {
        findClientOrders(orders, trackedOrderIds, searchQuery)
    }

    val displayedOrder = remember(lookup, searchQuery, selectedOrderId, orders) {
        if (searchQuery.isNotBlank()) {
            lookup.searchMatches.firstOrNull { it.id == selectedOrderId }
                ?: lookup.searchMatches.firstOrNull()
        } else {
            orders.firstOrNull { it.id == selectedOrderId } ?: lookup.defaultOrder
        }
    }

    LaunchedEffect(lookup.defaultOrder?.id, searchQuery) {
        if (searchQuery.isBlank() && selectedOrderId == null && lookup.defaultOrder != null) {
            onSelectOrder(lookup.defaultOrder.id)
        }
    }

    val selectorOrders = remember(lookup, searchQuery) {
        if (searchQuery.isNotBlank()) lookup.searchMatches else lookup.trackedOrders
    }

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(CreamBackground)
            .testTag("client_order_status_screen"),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 104.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                SectionHeader(
                    eyebrow = "Seguimiento en tiempo real",
                    title = "Estado de tu pedido",
                    subtitle = "Consulta si está pendiente, confirmado, en cocina o en camino.",
                    modifier = Modifier.weight(1f)
                )
                OutlinedButton(
                    onClick = onRefresh,
                    shape = RoundedCornerShape(999.dp),
                    border = BorderStroke(1.dp, CardBorder),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                    modifier = Modifier
                        .minimumInteractiveComponentSize()
                        .testTag("client_order_refresh_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.Refresh,
                        contentDescription = "Actualizar estado",
                        tint = EmeraldPrimary,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("Actualizar", fontSize = 12.sp, color = EmeraldPrimary, fontWeight = FontWeight.Bold)
                }
            }
        }

        item {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = {
                    Text("Buscar por código (ej. 0001) o teléfono...", fontSize = 13.sp)
                },
                leadingIcon = {
                    Icon(Icons.Default.Search, contentDescription = null, tint = MutedText)
                },
                trailingIcon = {
                    if (searchQuery.isNotBlank()) {
                        IconButton(onClick = { searchQuery = "" }) {
                            Icon(Icons.Default.Clear, contentDescription = "Limpiar búsqueda", tint = MutedText)
                        }
                    }
                },
                singleLine = true,
                shape = RoundedCornerShape(999.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = GoldAccent,
                    unfocusedBorderColor = CardBorder,
                    focusedContainerColor = CreamSurface,
                    unfocusedContainerColor = CreamSurface
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("client_order_search_input")
            )
        }

        if (selectorOrders.isNotEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = if (searchQuery.isNotBlank()) "Coincidencias:" else "Tus pedidos recientes:",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = MutedText
                    )
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(selectorOrders, key = { it.id }) { itemOrder ->
                            val isSelected = displayedOrder?.id == itemOrder.id
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                modifier = Modifier
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(CreamSurface)
                                    .border(
                                        width = if (isSelected) 1.5.dp else 1.dp,
                                        color = if (isSelected) EmeraldPrimary else CardBorder,
                                        shape = RoundedCornerShape(999.dp)
                                    )
                                    .clickable { onSelectOrder(itemOrder.id) }
                                    .minimumInteractiveComponentSize()
                                    .padding(horizontal = 10.dp, vertical = 6.dp)
                                    .testTag("client_recent_order_${itemOrder.id}")
                            ) {
                                Text(
                                    text = "#${itemOrder.code}",
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp,
                                    color = InkText
                                )
                                OrderStatusBadge(status = itemOrder.status)
                            }
                        }
                    }
                }
            }
        }

        if (displayedOrder != null) {
            item(key = "active_card_${displayedOrder.id}") {
                val summary = clientStatusCopy(displayedOrder)
                Card(
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = CreamSurface),
                    border = BorderStroke(1.dp, CardBorder),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("client_order_status_card_${displayedOrder.id}")
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        // Hero Status Banner
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(Color(0xFFFFFBF7))
                                .border(1.dp, GoldAccent.copy(alpha = 0.45f), RoundedCornerShape(14.dp))
                                .padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.Top
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "PEDIDO #${displayedOrder.code} · EN VIVO",
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        letterSpacing = 1.sp,
                                        color = GoldDark
                                    )
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(
                                        text = summary.headline,
                                        style = MaterialTheme.typography.titleLarge.copy(
                                            fontWeight = FontWeight.Bold,
                                            fontFamily = FontFamily.Serif
                                        ),
                                        color = EmeraldPrimary,
                                        modifier = Modifier.testTag("client_order_status_headline")
                                    )
                                }
                                OrderStatusBadge(status = displayedOrder.status)
                            }

                            Text(
                                text = summary.description,
                                fontSize = 12.sp,
                                color = InkText,
                                lineHeight = 17.sp
                            )

                            if (displayedOrder.status != OrderStatus.CANCELADO) {
                                LinearProgressIndicator(
                                    progress = { summary.progress },
                                    color = EmeraldPrimary,
                                    trackColor = Color(0xFFFFEDD5),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(7.dp)
                                        .clip(RoundedCornerShape(999.dp))
                                )
                            }
                        }

                        // Visual 5-step Timeline
                        OrderStatusTimeline(order = displayedOrder)

                        // Order Details & Dishes
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(CreamBackground)
                                .border(1.dp, CardBorder, RoundedCornerShape(12.dp))
                                .padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text("Cliente", fontSize = 12.sp, color = MutedText)
                                Text(displayedOrder.customer, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text("Fecha", fontSize = 12.sp, color = MutedText)
                                Text(
                                    text = timeFormatter.format(Date(displayedOrder.createdAt)),
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Medium
                                )
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text("Entrega", fontSize = 12.sp, color = MutedText)
                                Text(
                                    text = when (displayedOrder.deliveryType) {
                                        "mesa" -> "En mesa (Mesa #${displayedOrder.tableNumber ?: "-"})"
                                        "recoger" -> "Recoger en local"
                                        else -> "Domicilio"
                                    },
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = EmeraldPrimary
                                )
                            }

                            HorizontalDivider(color = CardBorder, modifier = Modifier.padding(vertical = 4.dp))

                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    imageVector = Icons.Default.ReceiptLong,
                                    contentDescription = null,
                                    tint = EmeraldPrimary,
                                    modifier = Modifier.size(15.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = "Platos del pedido",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = EmeraldPrimary
                                )
                            }

                            displayedOrder.items.forEach { item ->
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text("${item.quantity}x ${item.name}", fontSize = 12.sp, color = InkText)
                                    Text(
                                        WhatsAppHelper.formatMoney(item.price * item.quantity, settings.currency),
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                }
                            }

                            HorizontalDivider(color = CardBorder, modifier = Modifier.padding(vertical = 4.dp))

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text("Total", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = InkText)
                                Text(
                                    text = WhatsAppHelper.formatMoney(displayedOrder.total, settings.currency),
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Serif,
                                    color = EmeraldPrimary
                                )
                            }
                        }

                        Button(
                            onClick = {
                                WhatsAppHelper.openWhatsApp(
                                    context,
                                    settings.whatsapp,
                                    "Hola ${settings.name}, quiero consultar por el estado de mi pedido #${displayedOrder.code}."
                                )
                            },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = EmeraldPrimary,
                                contentColor = Color.White
                            ),
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(46.dp)
                                .testTag("client_order_whatsapp_button")
                        ) {
                            Icon(Icons.Default.Chat, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Consultar por WhatsApp", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        }
                    }
                }
            }
        } else {
            item {
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = CreamSurface),
                    border = BorderStroke(1.dp, CardBorder),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("client_order_empty_state")
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Schedule,
                            contentDescription = null,
                            tint = EmeraldPrimary.copy(alpha = 0.65f),
                            modifier = Modifier.size(36.dp)
                        )
                        Text(
                            text = if (searchQuery.isNotBlank()) {
                                "No encontramos pedidos para \"${searchQuery.trim()}\""
                            } else {
                                "Consulta el estado de tu pedido"
                            },
                            fontWeight = FontWeight.Bold,
                            fontSize = 14.sp,
                            color = InkText
                        )
                        Text(
                            text = if (searchQuery.isNotBlank()) {
                                "Revisa tu código de pedido (ej. 0001) o los últimos dígitos de tu teléfono."
                            } else {
                                "Cuando hagas un pedido aparecerá aquí automáticamente. También puedes buscarlo con tu código o teléfono."
                            },
                            fontSize = 12.sp,
                            color = MutedText
                        )
                    }
                }
            }
        }
    }
}
