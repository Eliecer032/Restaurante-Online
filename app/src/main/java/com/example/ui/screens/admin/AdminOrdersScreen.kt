package com.example.ui.screens.admin

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material.icons.filled.Print
import androidx.compose.material.icons.filled.Receipt
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.DateRangePicker
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDateRangePickerState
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
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.models.Order
import com.example.data.models.OrderStatus
import com.example.ui.components.OrderStatusBadge
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CreamBackground
import com.example.ui.theme.CreamSurface
import com.example.ui.theme.DangerRed
import com.example.ui.theme.EmeraldPrimary
import com.example.ui.theme.GoldAccent
import com.example.ui.theme.InkText
import com.example.ui.theme.MutedText
import com.example.ui.theme.OkGreen
import com.example.util.OrderDateFilter
import com.example.util.OrderDatePreset
import com.example.util.WhatsAppHelper
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminOrdersScreen(
    orders: List<Order>,
    currency: String,
    tableCount: Int = 10,
    onStatusChange: (orderId: String, newStatus: OrderStatus) -> Unit,
    onClickOrder: (Order) -> Unit,
    onPrintOrder: (Order) -> Unit = {},
    autoRefreshEnabled: Boolean = true,
    isRefreshingOrders: Boolean = false,
    secondsUntilRefresh: Int = 60,
    lastOrdersSyncedAt: Long = System.currentTimeMillis(),
    hasSyncError: Boolean = false,
    onToggleAutoRefresh: () -> Unit = {},
    onManualRefresh: () -> Unit = {},
    modifier: Modifier = Modifier
) {
    var selectedFilter by remember { mutableStateOf<OrderStatus?>(null) }
    var selectedServiceFilter by remember { mutableStateOf<String>("all") } // "all", "domicilio", "recoger", "mesa", or "mesa:<N>"
    var selectedDatePreset by remember { mutableStateOf(OrderDatePreset.ALL) }
    var startDateMillis by remember { mutableStateOf<Long?>(null) }
    var endDateMillis by remember { mutableStateOf<Long?>(null) }
    var showDateRangeDialog by remember { mutableStateOf(false) }
    var knownOrderIds by remember { mutableStateOf<Set<String>?>(null) }
    var freshlyArrivedOrderIds by remember { mutableStateOf<Set<String>>(emptySet()) }

    LaunchedEffect(orders) {
        val currentIds = orders.map { it.id }.toSet()
        val previous = knownOrderIds
        if (previous == null) {
            knownOrderIds = currentIds
            return@LaunchedEffect
        }
        val newIds = currentIds.filterNot { it in previous }.toSet()
        knownOrderIds = currentIds
        if (newIds.isNotEmpty()) {
            freshlyArrivedOrderIds = freshlyArrivedOrderIds + newIds
            launch {
                delay(1800L)
                freshlyArrivedOrderIds = freshlyArrivedOrderIds - newIds
            }
        }
    }

    val dateFilteredOrders = remember(orders, startDateMillis, endDateMillis) {
        OrderDateFilter.filterOrdersByDateRange(orders, startDateMillis, endDateMillis)
    }
    val serviceFilteredOrders = remember(dateFilteredOrders, selectedServiceFilter) {
        when {
            selectedServiceFilter == "all" -> dateFilteredOrders
            selectedServiceFilter == "domicilio" -> dateFilteredOrders.filter { it.deliveryType == "domicilio" }
            selectedServiceFilter == "recoger" -> dateFilteredOrders.filter { it.deliveryType == "recoger" }
            selectedServiceFilter == "mesa" -> dateFilteredOrders.filter { it.deliveryType == "mesa" }
            selectedServiceFilter.startsWith("mesa:") -> {
                val targetTable = selectedServiceFilter.removePrefix("mesa:").toIntOrNull()
                dateFilteredOrders.filter { it.deliveryType == "mesa" && it.tableNumber == targetTable }
            }
            else -> dateFilteredOrders
        }
    }
    val filteredOrders = remember(serviceFilteredOrders, selectedFilter) {
        if (selectedFilter == null) {
            serviceFilteredOrders
        } else {
            serviceFilteredOrders.filter { it.status == selectedFilter }
        }
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(CreamBackground)
            .padding(horizontal = 16.dp)
    ) {
        Spacer(modifier = Modifier.height(12.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(
                    text = "Gestión de Pedidos",
                    style = MaterialTheme.typography.titleLarge.copy(
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Serif
                    ),
                    color = InkText
                )
                Text(
                    text = "${filteredOrders.size} pedidos encontrados",
                    fontSize = 12.sp,
                    color = MutedText
                )
            }

            if (filteredOrders.isNotEmpty()) {
                OutlinedButton(
                    onClick = { onPrintOrder(filteredOrders.first()) },
                    shape = RoundedCornerShape(999.dp),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                    modifier = Modifier.testTag("admin_orders_print_header_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.Print,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp),
                        tint = EmeraldPrimary
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Ticket", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = EmeraldPrimary)
                }
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        val syncTimeFormat = remember { SimpleDateFormat("HH:mm:ss", Locale.getDefault()) }
        val statusDotColor = when {
            isRefreshingOrders -> GoldAccent
            hasSyncError -> DangerRed
            autoRefreshEnabled -> OkGreen
            else -> MutedText
        }
        val statusText = when {
            isRefreshingOrders -> "Actualizando pedidos..."
            hasSyncError -> "Error de sincronización"
            autoRefreshEnabled -> "Auto-refresco 60s · próx. en ${secondsUntilRefresh}s"
            else -> "Auto-refresco pausado"
        }

        LazyColumn(
            contentPadding = PaddingValues(bottom = 90.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
            modifier = Modifier
                .weight(1f)
                .testTag("admin_orders_list")
        ) {
            item(key = "live_status") {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(CreamSurface)
                        .border(1.dp, CardBorder, RoundedCornerShape(12.dp))
                        .padding(horizontal = 12.dp, vertical = 8.dp)
                        .testTag("admin_orders_live_status_card"),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.weight(1f)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(10.dp)
                                .clip(CircleShape)
                                .background(statusDotColor)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Column {
                            Text(
                                text = statusText,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = InkText
                            )
                            Text(
                                text = "Última act.: ${syncTimeFormat.format(Date(lastOrdersSyncedAt))}",
                                fontSize = 10.sp,
                                color = MutedText
                            )
                        }
                    }

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        FilterChip(
                            selected = autoRefreshEnabled,
                            onClick = onToggleAutoRefresh,
                            label = { Text("Auto 60s", fontSize = 11.sp) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = EmeraldPrimary,
                                selectedLabelColor = Color.White,
                                containerColor = CreamBackground,
                                labelColor = InkText
                            ),
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.testTag("admin_orders_auto_refresh_toggle")
                        )
                        IconButton(
                            onClick = onManualRefresh,
                            enabled = !isRefreshingOrders,
                            modifier = Modifier.testTag("admin_orders_manual_refresh_button")
                        ) {
                            Icon(
                                imageVector = Icons.Default.Refresh,
                                contentDescription = "Actualizar pedidos ahora",
                                tint = EmeraldPrimary,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }
                }
            }

            item(key = "date_filters") {
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("admin_orders_date_filter_row")
                ) {
                    items(
                        listOf(
                            OrderDatePreset.ALL,
                            OrderDatePreset.TODAY,
                            OrderDatePreset.LAST_7_DAYS,
                            OrderDatePreset.THIS_MONTH
                        )
                    ) { preset ->
                        val isSelected = selectedDatePreset == preset
                        FilterChip(
                            selected = isSelected,
                            onClick = {
                                selectedDatePreset = preset
                                val (start, end) = OrderDateFilter.presetRange(preset)
                                startDateMillis = start
                                endDateMillis = end
                            },
                            label = {
                                Text(
                                    text = preset.label,
                                    fontSize = 12.sp,
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium
                                )
                            },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = EmeraldPrimary,
                                selectedLabelColor = Color.White,
                                containerColor = CreamSurface,
                                labelColor = InkText
                            ),
                            border = FilterChipDefaults.filterChipBorder(
                                enabled = true,
                                selected = isSelected,
                                borderColor = if (isSelected) EmeraldPrimary else CardBorder,
                                borderWidth = 1.dp
                            ),
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.testTag("admin_orders_date_preset_${preset.name.lowercase()}")
                        )
                    }

                    item {
                        val isCustom = selectedDatePreset == OrderDatePreset.CUSTOM
                        FilterChip(
                            selected = isCustom,
                            onClick = { showDateRangeDialog = true },
                            leadingIcon = {
                                Icon(
                                    imageVector = Icons.Default.DateRange,
                                    contentDescription = null,
                                    modifier = Modifier.size(16.dp)
                                )
                            },
                            label = {
                                Text(
                                    text = if (isCustom) {
                                        OrderDateFilter.formatRangeLabel(startDateMillis, endDateMillis)
                                    } else {
                                        "Elegir fechas"
                                    },
                                    fontSize = 12.sp,
                                    fontWeight = if (isCustom) FontWeight.Bold else FontWeight.Medium
                                )
                            },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = EmeraldPrimary,
                                selectedLabelColor = Color.White,
                                containerColor = CreamSurface,
                                labelColor = InkText
                            ),
                            border = FilterChipDefaults.filterChipBorder(
                                enabled = true,
                                selected = isCustom,
                                borderColor = if (isCustom) EmeraldPrimary else CardBorder,
                                borderWidth = 1.dp
                            ),
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.testTag("admin_orders_date_custom_button")
                        )
                    }
                }
            }

            if (startDateMillis != null || endDateMillis != null) {
                item(key = "active_date_range") {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Periodo: ${OrderDateFilter.formatRangeLabel(startDateMillis, endDateMillis)}",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = EmeraldPrimary,
                            modifier = Modifier.testTag("admin_orders_active_date_label")
                        )
                        TextButton(
                            onClick = {
                                selectedDatePreset = OrderDatePreset.ALL
                                startDateMillis = null
                                endDateMillis = null
                            },
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
                            modifier = Modifier.testTag("admin_orders_clear_date_button")
                        ) {
                            Text("Limpiar", fontSize = 11.sp, color = DangerRed)
                        }
                    }
                }
            }

            item(key = "service_table_filters") {
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("admin_orders_service_filter_row")
                ) {
                    val baseModes = listOf(
                        "all" to "Todas",
                        "domicilio" to "Domicilio",
                        "recoger" to "Recoger",
                        "mesa" to "En mesa"
                    )
                    items(baseModes) { (key, label) ->
                        val isSelected = selectedServiceFilter == key
                        FilterChip(
                            selected = isSelected,
                            onClick = { selectedServiceFilter = key },
                            label = {
                                Text(
                                    label,
                                    fontSize = 11.sp,
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium
                                )
                            },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = EmeraldPrimary,
                                selectedLabelColor = Color.White,
                                containerColor = CreamSurface,
                                labelColor = InkText
                            ),
                            border = FilterChipDefaults.filterChipBorder(
                                enabled = true,
                                selected = isSelected,
                                borderColor = if (isSelected) EmeraldPrimary else CardBorder,
                                borderWidth = 1.dp
                            ),
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.testTag("admin_orders_service_chip_$key")
                        )
                    }
                    val safeTables = tableCount.coerceIn(0, 200)
                    if (safeTables > 0) {
                        items((1..safeTables).toList()) { num ->
                            val key = "mesa:$num"
                            val isSelected = selectedServiceFilter == key
                            FilterChip(
                                selected = isSelected,
                                onClick = { selectedServiceFilter = if (isSelected) "mesa" else key },
                                label = {
                                    Text(
                                        "Mesa #$num",
                                        fontSize = 11.sp,
                                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium
                                    )
                                },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = EmeraldPrimary,
                                    selectedLabelColor = Color.White,
                                    containerColor = CreamSurface,
                                    labelColor = InkText
                                ),
                                border = FilterChipDefaults.filterChipBorder(
                                    enabled = true,
                                    selected = isSelected,
                                    borderColor = if (isSelected) EmeraldPrimary else CardBorder,
                                    borderWidth = 1.dp
                                ),
                                shape = RoundedCornerShape(999.dp),
                                modifier = Modifier.testTag("admin_orders_table_chip_$num")
                            )
                        }
                    }
                }
            }

            item(key = "status_filters") {
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    item {
                        val isSelected = selectedFilter == null
                        FilterChip(
                            selected = isSelected,
                            onClick = { selectedFilter = null },
                            label = {
                                Text(
                                    "Todos (${serviceFilteredOrders.size})",
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium
                                )
                            },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = EmeraldPrimary,
                                selectedLabelColor = Color.White,
                                containerColor = CreamSurface,
                                labelColor = InkText
                            ),
                            border = FilterChipDefaults.filterChipBorder(
                                enabled = true,
                                selected = isSelected,
                                borderColor = if (isSelected) EmeraldPrimary else CardBorder,
                                borderWidth = 1.dp
                            ),
                            shape = RoundedCornerShape(999.dp)
                        )
                    }

                    items(OrderStatus.entries.toTypedArray()) { st ->
                        val count = serviceFilteredOrders.count { it.status == st }
                        val isSelected = selectedFilter == st
                        FilterChip(
                            selected = isSelected,
                            onClick = { selectedFilter = st },
                            label = {
                                Text(
                                    "${st.label} ($count)",
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium
                                )
                            },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = EmeraldPrimary,
                                selectedLabelColor = Color.White,
                                containerColor = CreamSurface,
                                labelColor = InkText
                            ),
                            border = FilterChipDefaults.filterChipBorder(
                                enabled = true,
                                selected = isSelected,
                                borderColor = if (isSelected) EmeraldPrimary else CardBorder,
                                borderWidth = 1.dp
                            ),
                            shape = RoundedCornerShape(999.dp)
                        )
                    }
                }
            }

            if (filteredOrders.isEmpty()) {
                item(key = "empty_state") {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 32.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text(text = "🧾", fontSize = 36.sp)
                            Spacer(modifier = Modifier.height(8.dp))
                            Text(
                                text = "No hay pedidos con este filtro",
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                color = InkText
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = "Los nuevos pedidos aparecerán aquí automáticamente.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MutedText
                            )
                        }
                    }
                }
            } else {
                items(filteredOrders, key = { it.id }) { order ->
                    AdminOrderCard(
                        order = order,
                        currency = currency,
                        isNewArrival = freshlyArrivedOrderIds.contains(order.id),
                        onClick = { onClickOrder(order) },
                        onPrint = { onPrintOrder(order) },
                        onQuickConfirm = { onStatusChange(order.id, OrderStatus.CONFIRMADO) },
                        onQuickCancel = { onStatusChange(order.id, OrderStatus.CANCELADO) }
                    )
                }
            }
        }
    }

    if (showDateRangeDialog) {
        val dateRangePickerState = rememberDateRangePickerState()
        DatePickerDialog(
            onDismissRequest = { showDateRangeDialog = false },
            confirmButton = {
                TextButton(
                    onClick = {
                        val pickedStart = dateRangePickerState.selectedStartDateMillis
                        val pickedEnd = dateRangePickerState.selectedEndDateMillis ?: pickedStart
                        if (pickedStart != null) {
                            startDateMillis = OrderDateFilter.utcPickerMillisToLocalDayBounds(
                                pickedStart,
                                endOfDay = false
                            )
                            endDateMillis = pickedEnd?.let {
                                OrderDateFilter.utcPickerMillisToLocalDayBounds(it, endOfDay = true)
                            }
                            selectedDatePreset = OrderDatePreset.CUSTOM
                        }
                        showDateRangeDialog = false
                    }
                ) {
                    Text("Aplicar", color = EmeraldPrimary, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showDateRangeDialog = false }) {
                    Text("Cancelar")
                }
            }
        ) {
            DateRangePicker(
                state = dateRangePickerState,
                title = {
                    Text(
                        text = "Selecciona rango de fechas",
                        modifier = Modifier.padding(start = 20.dp, top = 16.dp),
                        fontWeight = FontWeight.Bold
                    )
                },
                showModeToggle = false,
                modifier = Modifier.height(460.dp)
            )
        }
    }
}

@Composable
fun AdminOrderCard(
    order: Order,
    currency: String,
    isNewArrival: Boolean = false,
    onClick: () -> Unit,
    onPrint: () -> Unit,
    onQuickConfirm: () -> Unit,
    onQuickCancel: () -> Unit
) {
    val sdf = SimpleDateFormat("dd/MM/yyyy HH:mm", Locale.getDefault())
    val alphaAnim = remember(order.id) { Animatable(if (isNewArrival) 0f else 1f) }
    val offsetYAnim = remember(order.id) { Animatable(if (isNewArrival) -18f else 0f) }

    LaunchedEffect(isNewArrival) {
        if (isNewArrival) {
            alphaAnim.snapTo(0f)
            offsetYAnim.snapTo(-18f)
            launch {
                alphaAnim.animateTo(
                    targetValue = 1f,
                    animationSpec = tween(durationMillis = 550, easing = FastOutSlowInEasing)
                )
            }
            launch {
                offsetYAnim.animateTo(
                    targetValue = 0f,
                    animationSpec = tween(durationMillis = 550, easing = FastOutSlowInEasing)
                )
            }
        } else {
            alphaAnim.snapTo(1f)
            offsetYAnim.snapTo(0f)
        }
    }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .graphicsLayer {
                alpha = alphaAnim.value
                translationY = offsetYAnim.value
            }
            .clip(RoundedCornerShape(16.dp))
            .border(
                width = if (isNewArrival) 1.5.dp else 1.dp,
                color = if (isNewArrival) GoldAccent else CardBorder,
                shape = RoundedCornerShape(16.dp)
            )
            .clickable { onClick() }
            .testTag("admin_order_card_${order.id}"),
        colors = CardDefaults.cardColors(containerColor = CreamSurface)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Text(
                        text = "#${order.code}",
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        fontFamily = FontFamily.Serif,
                        color = InkText
                    )
                    Text(
                        text = "· ${order.customer}",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = InkText,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f, fill = false)
                    )
                    if (order.deliveryType == "mesa" && (order.tableNumber ?: 0) > 0) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(EmeraldPrimary.copy(alpha = 0.12f))
                                .border(1.dp, EmeraldPrimary.copy(alpha = 0.3f), RoundedCornerShape(999.dp))
                                .padding(horizontal = 8.dp, vertical = 2.dp)
                                .testTag("admin_order_table_badge_${order.id}")
                        ) {
                            Text(
                                text = "Mesa #${order.tableNumber}",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = EmeraldPrimary
                            )
                        }
                    }
                }

                OrderStatusBadge(status = order.status)
            }

            val cardDeliveryText = when (order.deliveryType) {
                "domicilio" -> "🛵 Domicilio"
                "mesa" -> if ((order.tableNumber ?: 0) > 0) "🍽️ En mesa · Mesa #${order.tableNumber}" else "🍽️ En mesa"
                else -> "🏠 Recoger"
            }
            Text(
                text = "${sdf.format(Date(order.createdAt))} · $cardDeliveryText",
                fontSize = 11.sp,
                color = MutedText,
                modifier = Modifier.padding(top = 2.dp)
            )

            if (order.deliveryType == "domicilio" && order.address.isNotBlank()) {
                Text(
                    text = "📍 ${order.address}",
                    fontSize = 11.sp,
                    color = InkText,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.padding(top = 2.dp)
                )
            }

            Spacer(modifier = Modifier.height(8.dp))

            // Items text
            val itemsSummary = order.items.joinToString(", ") { "${it.quantity}x ${it.name}" }
            Text(
                text = itemsSummary,
                fontSize = 12.sp,
                color = MutedText,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )

            Spacer(modifier = Modifier.height(10.dp))
            HorizontalDivider(color = CardBorder.copy(alpha = 0.5f))
            Spacer(modifier = Modifier.height(8.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = WhatsAppHelper.formatMoney(order.total, currency),
                    fontWeight = FontWeight.Bold,
                    fontSize = 15.sp,
                    color = EmeraldPrimary,
                    fontFamily = FontFamily.Serif
                )

                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    IconButton(
                        onClick = onPrint,
                        modifier = Modifier.testTag("admin_order_print_${order.id}")
                    ) {
                        Icon(
                            imageVector = Icons.Default.Print,
                            contentDescription = "Imprimir ticket del pedido #${order.code}",
                            tint = EmeraldPrimary,
                            modifier = Modifier.size(18.dp)
                        )
                    }

                    if (order.status == OrderStatus.PENDIENTE) {
                        OutlinedButton(
                            onClick = onQuickCancel,
                            shape = RoundedCornerShape(999.dp),
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = DangerRed)
                        ) {
                            Icon(Icons.Default.Close, contentDescription = null, modifier = Modifier.size(12.dp))
                            Spacer(modifier = Modifier.width(3.dp))
                            Text("Rechazar", fontSize = 11.sp)
                        }

                        Button(
                            onClick = onQuickConfirm,
                            shape = RoundedCornerShape(999.dp),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = OkGreen, contentColor = Color.White)
                        ) {
                            Icon(Icons.Default.Check, contentDescription = null, modifier = Modifier.size(12.dp))
                            Spacer(modifier = Modifier.width(3.dp))
                            Text("Confirmar", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        }
                    } else {
                        OutlinedButton(
                            onClick = onClick,
                            shape = RoundedCornerShape(999.dp),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp)
                        ) {
                            Icon(Icons.Default.Receipt, contentDescription = null, modifier = Modifier.size(14.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Detalle", fontSize = 11.sp)
                        }
                    }
                }
            }
        }
    }
}
