package com.example.ui.screens.admin

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.LocalFireDepartment
import androidx.compose.material.icons.filled.Restaurant
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Sync
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.models.Order
import com.example.ui.components.StatCard
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CreamBackground
import com.example.ui.theme.CreamSurface
import com.example.ui.theme.EmeraldPrimary
import com.example.ui.theme.GoldAccent
import com.example.ui.theme.GoldDark
import com.example.ui.theme.InkText
import com.example.ui.theme.MutedText
import com.example.util.TableAnalyticsHelper
import com.example.util.TableHeatLevel
import com.example.util.TableHeatmapMetric
import com.example.util.TableHeatmapPeriod
import com.example.util.TableMetrics
import com.example.util.WhatsAppHelper

private data class HeatCellPalette(
    val container: Color,
    val border: Color,
    val text: Color,
    val secondaryText: Color,
    val pillBg: Color,
    val pillText: Color
)

private fun paletteForHeatLevel(level: TableHeatLevel): HeatCellPalette {
    return when (level) {
        TableHeatLevel.IDLE -> HeatCellPalette(
            container = Color(0xFFFAF7F0),
            border = Color(0xFFE6DFD1),
            text = InkText,
            secondaryText = MutedText,
            pillBg = Color(0xFFEAE5D9),
            pillText = EmeraldPrimary
        )
        TableHeatLevel.LOW -> HeatCellPalette(
            container = Color(0xFFDDF3E6),
            border = Color(0xFF9CD3B4),
            text = Color(0xFF103526),
            secondaryText = Color(0xFF285843),
            pillBg = Color(0xFF12362A),
            pillText = Color.White
        )
        TableHeatLevel.MEDIUM -> HeatCellPalette(
            container = Color(0xFFF7E4A6),
            border = Color(0xFFDEC068),
            text = Color(0xFF463206),
            secondaryText = Color(0xFF6B5012),
            pillBg = Color(0xFF463206),
            pillText = Color.White
        )
        TableHeatLevel.HIGH -> HeatCellPalette(
            container = Color(0xFFF4BC7A),
            border = Color(0xFFD98C3C),
            text = Color(0xFF472403),
            secondaryText = Color(0xFF6B3909),
            pillBg = Color(0xFF472403),
            pillText = Color.White
        )
        TableHeatLevel.PEAK -> HeatCellPalette(
            container = Color(0xFFD55A3C),
            border = Color(0xFFA6371E),
            text = Color.White,
            secondaryText = Color(0xFFFFEDE8),
            pillBg = Color.White,
            pillText = Color(0xFF9E321A)
        )
    }
}

@Composable
fun AdminTablesScreen(
    orders: List<Order>,
    tableCount: Int,
    currency: String,
    onClickOrder: (Order) -> Unit,
    onConfigureTables: () -> Unit,
    modifier: Modifier = Modifier
) {
    var metric by remember { mutableStateOf(TableHeatmapMetric.ROTATION) }
    var period by remember { mutableStateOf(TableHeatmapPeriod.THIRTY_DAYS) }
    var selectedTableNumber by remember { mutableStateOf<Int?>(null) }

    val summary = remember(orders, tableCount, metric, period) {
        TableAnalyticsHelper.computeTableHeatmap(
            orders = orders,
            tableCount = tableCount,
            metric = metric,
            period = period
        )
    }

    val selectedTable = remember(summary, selectedTableNumber) {
        summary.tables.firstOrNull { it.tableNumber == selectedTableNumber }
            ?: summary.tables.firstOrNull { it.isOccupied }
            ?: summary.tables.firstOrNull { it.totalOrders > 0 }
            ?: summary.tables.firstOrNull()
    }

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(CreamBackground)
            .padding(horizontal = 16.dp)
            .testTag("admin_tables_lazy_list"),
        contentPadding = PaddingValues(vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Default.LocalFireDepartment,
                        contentDescription = null,
                        tint = GoldDark,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "GESTIÓN DE MESAS · MAPA DE CALOR",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = GoldDark
                    )
                }
                Text(
                    text = "Rotación y tiempo promedio por mesa",
                    style = MaterialTheme.typography.titleMedium.copy(
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Serif
                    ),
                    color = InkText
                )
            }
        }

        if (tableCount <= 0) {
            item {
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, CardBorder, RoundedCornerShape(16.dp)),
                    colors = CardDefaults.cardColors(containerColor = CreamSurface)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(20.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Restaurant,
                            contentDescription = null,
                            tint = MutedText,
                            modifier = Modifier.size(32.dp)
                        )
                        Text(
                            text = "El servicio en mesa está deshabilitado",
                            fontWeight = FontWeight.Bold,
                            color = InkText
                        )
                        Text(
                            text = "Configura cuántas mesas numeradas tiene tu local para visualizar su rotación y tiempo de ocupación.",
                            fontSize = 12.sp,
                            color = MutedText
                        )
                        Button(
                            onClick = onConfigureTables,
                            colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary),
                            modifier = Modifier.minimumInteractiveComponentSize()
                        ) {
                            Icon(Icons.Default.Settings, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Configurar mesas")
                        }
                    }
                }
            }
            return@LazyColumn
        }

        // Metric and Period Filter Chips
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    TableHeatmapMetric.entries.forEach { m ->
                        FilterChip(
                            selected = metric == m,
                            onClick = { metric = m },
                            leadingIcon = {
                                Icon(
                                    imageVector = if (m == TableHeatmapMetric.ROTATION) Icons.Default.Sync else Icons.Default.Schedule,
                                    contentDescription = null,
                                    modifier = Modifier.size(15.dp)
                                )
                            },
                            label = { Text(m.label, fontSize = 12.sp, fontWeight = FontWeight.SemiBold) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = EmeraldPrimary,
                                selectedLabelColor = Color.White,
                                selectedLeadingIconColor = Color.White
                            ),
                            modifier = Modifier.testTag("tables_metric_${m.name.lowercase()}")
                        )
                    }
                }

                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    TableHeatmapPeriod.entries.forEach { p ->
                        FilterChip(
                            selected = period == p,
                            onClick = { period = p },
                            label = { Text(p.label, fontSize = 12.sp) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = GoldAccent,
                                selectedLabelColor = Color(0xFF241B06)
                            ),
                            modifier = Modifier.testTag("tables_period_${p.name.lowercase()}")
                        )
                    }
                }
            }
        }

        // KPI 2x2 Summary
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    StatCard(
                        icon = "🪑",
                        value = "${summary.occupiedCount}/${summary.tableCount}",
                        label = "Mesas ocupadas",
                        modifier = Modifier.weight(1f)
                    )
                    StatCard(
                        icon = "🔄",
                        value = "${summary.avgRotationPerTable}",
                        label = "Rotación prom. (${summary.totalRotations} ped.)",
                        modifier = Modifier.weight(1f)
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    StatCard(
                        icon = "⏱️",
                        value = TableAnalyticsHelper.formatDurationMinutes(summary.overallAvgOccupancyMinutes),
                        label = "Ocupación promedio",
                        modifier = Modifier.weight(1f)
                    )
                    StatCard(
                        icon = "🔥",
                        value = if (metric == TableHeatmapMetric.ROTATION) {
                            summary.busiestTableNumber?.let { "Mesa #$it" } ?: "—"
                        } else {
                            summary.longestStayTableNumber?.let { "Mesa #$it" } ?: "—"
                        },
                        label = if (metric == TableHeatmapMetric.ROTATION) "Mayor rotación" else "Mayor estadía",
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }

        // Legend Bar
        item {
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = CreamSurface,
                border = BorderStroke(1.dp, CardBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState())
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(
                        text = "Escala:",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = InkText
                    )
                    listOf(
                        TableHeatLevel.IDLE to "Sin uso",
                        TableHeatLevel.LOW to "Baja",
                        TableHeatLevel.MEDIUM to "Media",
                        TableHeatLevel.HIGH to "Alta",
                        TableHeatLevel.PEAK to "Pico"
                    ).forEach { (level, label) ->
                        val pal = paletteForHeatLevel(level)
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(12.dp)
                                    .clip(RoundedCornerShape(3.dp))
                                    .background(pal.container)
                                    .border(1.dp, pal.border, RoundedCornerShape(3.dp))
                            )
                            Text(label, fontSize = 11.sp, color = MutedText)
                        }
                    }
                }
            }
        }

        // Heatmap 3-column grid rendered inside LazyColumn rows
        val rows = summary.tables.chunked(3)
        items(rows.size) { rowIndex ->
            val rowTables = rows[rowIndex]
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                rowTables.forEach { table ->
                    TableHeatCellCard(
                        table = table,
                        metric = metric,
                        isSelected = selectedTable?.tableNumber == table.tableNumber,
                        onClick = { selectedTableNumber = table.tableNumber },
                        modifier = Modifier.weight(1f)
                    )
                }
                repeat(3 - rowTables.size) {
                    Spacer(modifier = Modifier.weight(1f))
                }
            }
        }

        // Selected Table Inspector
        selectedTable?.let { table ->
            item {
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = CreamSurface),
                    border = BorderStroke(1.dp, GoldAccent.copy(alpha = 0.7f)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("selected_table_detail_card")
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "Detalle Mesa #${table.tableNumber}",
                                fontWeight = FontWeight.Bold,
                                fontSize = 15.sp,
                                color = InkText
                            )
                            Surface(
                                shape = RoundedCornerShape(999.dp),
                                color = if (table.isOccupied) EmeraldPrimary else Color(0xFFE8EFEA)
                            ) {
                                Text(
                                    text = if (table.isOccupied && table.activeOrder != null) {
                                        "Ocupada · #${table.activeOrder.code}"
                                    } else {
                                        "Disponible"
                                    },
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = if (table.isOccupied) Color.White else EmeraldPrimary,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                                )
                            }
                        }

                        Text(
                            text = buildString {
                                append("Rotación: ${table.totalOrders} pedidos (${table.completedOrders} completados)")
                                append(" · Promedio: ${TableAnalyticsHelper.formatDurationMinutes(table.avgOccupancyMinutes)}")
                                append(" · Ingresos: ${WhatsAppHelper.formatMoney(table.totalRevenue, currency)}")
                                table.currentElapsedMinutes?.let {
                                    append(" · En curso hace ${TableAnalyticsHelper.formatDurationMinutes(it)}")
                                }
                            },
                            fontSize = 12.sp,
                            color = MutedText
                        )

                        Row(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            table.activeOrder?.let { active ->
                                Button(
                                    onClick = { onClickOrder(active) },
                                    colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary),
                                    modifier = Modifier.minimumInteractiveComponentSize()
                                ) {
                                    Text("Ver pedido #${active.code}", fontSize = 12.sp)
                                }
                            }
                            OutlinedButton(
                                onClick = onConfigureTables,
                                modifier = Modifier.minimumInteractiveComponentSize()
                            ) {
                                Text("Ajustar mesas", fontSize = 12.sp)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun TableHeatCellCard(
    table: TableMetrics,
    metric: TableHeatmapMetric,
    isSelected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val palette = paletteForHeatLevel(table.heatLevel)
    val primaryText = if (metric == TableHeatmapMetric.ROTATION) {
        "${table.totalOrders} ped."
    } else {
        TableAnalyticsHelper.formatDurationMinutes(table.avgOccupancyMinutes)
    }
    val secondaryText = if (metric == TableHeatmapMetric.ROTATION) {
        "Prom. ${TableAnalyticsHelper.formatDurationMinutes(table.avgOccupancyMinutes)}"
    } else {
        "${table.totalOrders} ${if (table.totalOrders == 1) "uso" else "usos"}"
    }

    Surface(
        shape = RoundedCornerShape(14.dp),
        color = palette.container,
        border = BorderStroke(
            width = if (isSelected) 2.dp else 1.dp,
            color = if (isSelected) EmeraldPrimary else palette.border
        ),
        modifier = modifier
            .minimumInteractiveComponentSize()
            .clip(RoundedCornerShape(14.dp))
            .clickable(onClick = onClick)
            .testTag("table_heatmap_cell_${table.tableNumber}")
    ) {
        Column(
            modifier = Modifier.padding(10.dp),
            verticalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "M#${table.tableNumber}",
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 12.sp,
                    color = palette.text
                )
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(
                            if (table.isOccupied) palette.pillBg
                            else palette.text.copy(alpha = 0.08f)
                        )
                        .padding(horizontal = 6.dp, vertical = 2.dp)
                ) {
                    Text(
                        text = if (table.isOccupied && table.activeOrder != null) {
                            "#${table.activeOrder.code}"
                        } else {
                            "Libre"
                        },
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (table.isOccupied) palette.pillText else palette.text,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            Text(
                text = primaryText,
                fontFamily = FontFamily.Serif,
                fontWeight = FontWeight.Bold,
                fontSize = 15.sp,
                color = palette.text,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )

            Text(
                text = secondaryText,
                fontSize = 10.sp,
                color = palette.secondaryText,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )

            LinearProgressIndicator(
                progress = { table.heatIntensity },
                color = palette.text.copy(alpha = 0.8f),
                trackColor = palette.text.copy(alpha = 0.14f),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(4.dp)
                    .clip(RoundedCornerShape(999.dp))
            )
        }
    }
}
