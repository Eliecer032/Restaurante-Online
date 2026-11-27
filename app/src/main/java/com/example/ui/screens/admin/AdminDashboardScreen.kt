package com.example.ui.screens.admin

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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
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
import com.example.data.models.OrderStatus
import com.example.data.models.Product
import com.example.ui.components.OrderStatusBadge
import com.example.ui.components.StatCard
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CreamBackground
import com.example.ui.theme.CreamSurface
import com.example.ui.theme.EmeraldPrimary
import com.example.ui.theme.GoldAccent
import com.example.ui.theme.GoldDark
import com.example.ui.theme.InkText
import com.example.ui.theme.MutedText
import com.example.ui.theme.OkGreen
import com.example.util.WhatsAppHelper
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun AdminDashboardScreen(
    orders: List<Order>,
    products: List<Product>,
    currency: String,
    onSimulateOrder: () -> Unit,
    onClickOrder: (Order) -> Unit,
    modifier: Modifier = Modifier
) {
    val totalSales = orders.filter { it.status != OrderStatus.CANCELADO }.sumOf { it.total }
    val totalOrdersCount = orders.size
    val pendingCount = orders.count { it.status == OrderStatus.PENDIENTE }
    val activeProductsCount = products.count { it.active }

    // Calculate top selling dishes
    val topProductsMap = mutableMapOf<String, Pair<Int, Double>>()
    orders.filter { it.status != OrderStatus.CANCELADO }.forEach { order ->
        order.items.forEach { item ->
            val curr = topProductsMap.getOrDefault(item.name, 0 to 0.0)
            topProductsMap[item.name] = (curr.first + item.quantity) to (curr.second + (item.price * item.quantity))
        }
    }
    val topProductsList = topProductsMap.entries
        .sortedByDescending { it.value.first }
        .take(5)

    val recentOrders = orders.sortedByDescending { it.createdAt }.take(5)

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(CreamBackground)
            .padding(horizontal = 16.dp),
        contentPadding = PaddingValues(vertical = 12.dp, horizontal = 0.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // Top row with status and actions
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier
                            .size(10.dp)
                            .clip(CircleShape)
                            .background(OkGreen)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "Sistema en línea",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = OkGreen
                    )
                }

                Button(
                    onClick = onSimulateOrder,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = GoldAccent,
                        contentColor = Color(0xFF241B06)
                    ),
                    shape = RoundedCornerShape(999.dp),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                    modifier = Modifier.testTag("admin_simulate_order_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.NotificationsActive,
                        contentDescription = null,
                        modifier = Modifier.size(14.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("Probar pedido", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
            }
        }

        // Stats 2x2 Grid
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    StatCard(
                        icon = "💰",
                        value = WhatsAppHelper.formatMoney(totalSales, currency),
                        label = "Ventas totales",
                        modifier = Modifier.weight(1f)
                    )
                    StatCard(
                        icon = "🧾",
                        value = "$totalOrdersCount",
                        label = "Pedidos totales",
                        modifier = Modifier.weight(1f)
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    StatCard(
                        icon = "⏳",
                        value = "$pendingCount",
                        label = "Pendientes",
                        modifier = Modifier.weight(1f)
                    )
                    StatCard(
                        icon = "🍽️",
                        value = "$activeProductsCount",
                        label = "Platos activos",
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }

        // Top Selling Dishes Card
        item {
            Card(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .border(1.dp, CardBorder, RoundedCornerShape(16.dp)),
                colors = CardDefaults.cardColors(containerColor = CreamSurface)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = "Productos más vendidos",
                        style = MaterialTheme.typography.titleMedium.copy(
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Serif
                        ),
                        color = InkText
                    )
                    Spacer(modifier = Modifier.height(10.dp))

                    if (topProductsList.isEmpty()) {
                        Text(
                            text = "Aún no hay ventas registradas.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MutedText
                        )
                    } else {
                        topProductsList.forEachIndexed { index, entry ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(24.dp)
                                        .clip(RoundedCornerShape(6.dp))
                                        .background(CreamBackground)
                                        .border(1.dp, CardBorder, RoundedCornerShape(6.dp)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = "${index + 1}",
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = GoldDark
                                    )
                                }
                                Spacer(modifier = Modifier.width(10.dp))
                                Text(
                                    text = entry.key,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Medium,
                                    color = InkText,
                                    modifier = Modifier.weight(1f),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "${entry.value.first} un.",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = EmeraldPrimary
                                )
                            }
                            if (index < topProductsList.size - 1) {
                                HorizontalDivider(color = CardBorder.copy(alpha = 0.5f))
                            }
                        }
                    }
                }
            }
        }

        // Recent Orders Card
        item {
            Card(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .border(1.dp, CardBorder, RoundedCornerShape(16.dp)),
                colors = CardDefaults.cardColors(containerColor = CreamSurface)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = "Pedidos recientes",
                        style = MaterialTheme.typography.titleMedium.copy(
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Serif
                        ),
                        color = InkText
                    )
                    Spacer(modifier = Modifier.height(10.dp))

                    if (recentOrders.isEmpty()) {
                        Text(
                            text = "Todavía no has recibido pedidos.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MutedText
                        )
                    } else {
                        val sdf = SimpleDateFormat("dd/MM/yyyy HH:mm", Locale.getDefault())
                        recentOrders.forEachIndexed { index, order ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { onClickOrder(order) }
                                    .padding(vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Text(
                                            text = "#${order.code}",
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 13.sp,
                                            color = InkText
                                        )
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text(
                                            text = "· ${order.customer}",
                                            fontSize = 13.sp,
                                            color = InkText,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                    Text(
                                        text = sdf.format(Date(order.createdAt)),
                                        fontSize = 10.sp,
                                        color = MutedText
                                    )
                                }

                                Column(horizontalAlignment = Alignment.End) {
                                    Text(
                                        text = WhatsAppHelper.formatMoney(order.total, currency),
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 13.sp,
                                        color = EmeraldPrimary,
                                        fontFamily = FontFamily.Serif
                                    )
                                    Spacer(modifier = Modifier.height(2.dp))
                                    OrderStatusBadge(status = order.status)
                                }
                            }
                            if (index < recentOrders.size - 1) {
                                HorizontalDivider(color = CardBorder.copy(alpha = 0.5f))
                            }
                        }
                    }
                }
            }
        }
    }
}
