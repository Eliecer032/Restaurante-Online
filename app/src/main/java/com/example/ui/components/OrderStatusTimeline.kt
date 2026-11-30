package com.example.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Cancel
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.DoneAll
import androidx.compose.material.icons.filled.LocalShipping
import androidx.compose.material.icons.filled.Restaurant
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.models.Order
import com.example.data.models.OrderStatus
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CreamBackground
import com.example.ui.theme.CreamSurface
import com.example.ui.theme.DangerRed
import com.example.ui.theme.EmeraldPrimary
import com.example.ui.theme.GoldAccent
import com.example.ui.theme.InkText
import com.example.ui.theme.MutedText
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private val PIPELINE_STEPS = listOf(
    OrderStatus.PENDIENTE,
    OrderStatus.CONFIRMADO,
    OrderStatus.PREPARACION,
    OrderStatus.CAMINO,
    OrderStatus.ENTREGADO
)

private fun statusIcon(status: OrderStatus): ImageVector {
    return when (status) {
        OrderStatus.PENDIENTE -> Icons.Default.Schedule
        OrderStatus.CONFIRMADO -> Icons.Default.Check
        OrderStatus.PREPARACION -> Icons.Default.Restaurant
        OrderStatus.CAMINO -> Icons.Default.LocalShipping
        OrderStatus.ENTREGADO -> Icons.Default.DoneAll
        OrderStatus.CANCELADO -> Icons.Default.Cancel
    }
}

@Composable
fun OrderStatusTimeline(
    order: Order,
    modifier: Modifier = Modifier
) {
    val history = remember(order.statusHistory, order.status, order.createdAt) {
        order.effectiveStatusHistory()
    }
    val timeFormatter = remember {
        SimpleDateFormat("dd MMM yyyy, HH:mm", Locale.forLanguageTag("es-CO"))
    }
    val isCancelled = order.status == OrderStatus.CANCELADO
    val currentPipelineIndex = PIPELINE_STEPS.indexOf(order.status)
    val reachedStatuses = remember(history) { history.map { it.status }.toSet() }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(CreamBackground)
            .border(1.dp, CardBorder, RoundedCornerShape(12.dp))
            .padding(12.dp)
            .testTag("order_status_timeline"),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "LÍNEA DE TIEMPO",
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                color = EmeraldPrimary,
                letterSpacing = 1.sp
            )
            Text(
                text = "${history.size} ${if (history.size == 1) "cambio" else "cambios"}",
                fontSize = 11.sp,
                color = MutedText,
                fontWeight = FontWeight.Medium
            )
        }

        // Horizontal pipeline track
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .testTag("order_timeline_stepper"),
            verticalAlignment = Alignment.Top
        ) {
            PIPELINE_STEPS.forEachIndexed { index, step ->
                val isCompleted = !isCancelled && currentPipelineIndex >= 0 && index < currentPipelineIndex
                val isCurrent = !isCancelled && order.status == step
                val reachedBeforeCancel = isCancelled && reachedStatuses.contains(step)
                val isDone = isCompleted || reachedBeforeCancel

                val nodeBg = when {
                    isCurrent -> GoldAccent
                    isDone -> EmeraldPrimary
                    else -> CreamSurface
                }
                val nodeTint = when {
                    isCurrent -> Color(0xFF241B06)
                    isDone -> Color.White
                    else -> MutedText
                }
                val nodeBorder = when {
                    isCurrent || isDone -> EmeraldPrimary
                    else -> CardBorder
                }

                Column(
                    modifier = Modifier.weight(1f),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(2.dp)
                                .background(
                                    when {
                                        index == 0 -> Color.Transparent
                                        isCompleted || isCurrent -> EmeraldPrimary
                                        else -> CardBorder
                                    }
                                )
                        )
                        Box(
                            modifier = Modifier
                                .size(24.dp)
                                .clip(CircleShape)
                                .background(nodeBg)
                                .border(1.5.dp, nodeBorder, CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = statusIcon(step),
                                contentDescription = step.label,
                                tint = nodeTint,
                                modifier = Modifier.size(13.dp)
                            )
                        }
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(2.dp)
                                .background(
                                    when {
                                        index == PIPELINE_STEPS.lastIndex -> Color.Transparent
                                        isCompleted -> EmeraldPrimary
                                        else -> CardBorder
                                    }
                                )
                        )
                    }
                    Spacer(modifier = Modifier.height(4.dp))
                    val stepLabel = when {
                        step == OrderStatus.PREPARACION -> "Preparando"
                        step == OrderStatus.CAMINO && order.deliveryType == "recoger" -> "Listo"
                        step == OrderStatus.CAMINO && order.deliveryType == "mesa" -> "Servido"
                        else -> step.label
                    }
                    Text(
                        text = stepLabel,
                        fontSize = 9.sp,
                        fontWeight = if (isCurrent || isDone) FontWeight.Bold else FontWeight.Normal,
                        color = if (isCurrent || isDone) InkText else MutedText,
                        textAlign = TextAlign.Center,
                        maxLines = 2,
                        lineHeight = 11.sp,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }

        if (isCancelled) {
            Row(
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .background(DangerRed.copy(alpha = 0.12f))
                    .padding(horizontal = 10.dp, vertical = 5.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.Cancel,
                    contentDescription = null,
                    tint = DangerRed,
                    modifier = Modifier.size(14.dp)
                )
                Text(
                    text = "Pedido cancelado",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = DangerRed
                )
            }
        }

        HorizontalDivider(color = CardBorder.copy(alpha = 0.6f))

        // Chronological vertical history
        Column(modifier = Modifier.fillMaxWidth()) {
            history.forEachIndexed { idx, entry ->
                val isLatest = idx == history.lastIndex
                val statusColor = Color(entry.status.colorHex)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(IntrinsicSize.Min)
                        .testTag("timeline_entry_${entry.status.name.lowercase()}_$idx"),
                    verticalAlignment = Alignment.Top
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier
                            .width(24.dp)
                            .fillMaxHeight()
                    ) {
                        Box(
                            modifier = Modifier
                                .size(20.dp)
                                .clip(CircleShape)
                                .background(statusColor.copy(alpha = 0.16f))
                                .border(1.5.dp, statusColor, CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = statusIcon(entry.status),
                                contentDescription = null,
                                tint = statusColor,
                                modifier = Modifier.size(11.dp)
                            )
                        }
                        if (!isLatest) {
                            Box(
                                modifier = Modifier
                                    .width(2.dp)
                                    .weight(1f)
                                    .padding(vertical = 2.dp)
                                    .background(CardBorder)
                            )
                        }
                    }

                    Spacer(modifier = Modifier.width(8.dp))

                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .padding(bottom = if (isLatest) 2.dp else 10.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            OrderStatusBadge(status = entry.status)
                            if (isLatest) {
                                Text(
                                    text = "ACTUAL",
                                    fontSize = 9.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = EmeraldPrimary,
                                    letterSpacing = 0.5.sp
                                )
                            }
                        }
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = timeFormatter.format(Date(entry.changedAt)),
                            fontSize = 11.sp,
                            color = MutedText
                        )
                    }
                }
            }
        }
    }
}
