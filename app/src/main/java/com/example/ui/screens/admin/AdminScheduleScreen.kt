package com.example.ui.screens.admin

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccessTime
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.RestartAlt
import androidx.compose.material.icons.filled.Save
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.models.DaySchedule
import com.example.data.models.RestaurantSettings
import com.example.ui.theme.*
import com.example.util.RestaurantScheduleHelper

private enum class TimeFieldTarget { OPEN, CLOSE }

private data class TimePickerRequest(
    val dayOfWeek: Int,
    val target: TimeFieldTarget,
    val initialTime: String
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminScheduleScreen(
    settings: RestaurantSettings,
    onSaveSettings: (RestaurantSettings) -> Unit,
    modifier: Modifier = Modifier
) {
    var schedule by remember(settings.weeklySchedule) {
        mutableStateOf(RestaurantScheduleHelper.normalizeWeeklySchedule(settings.weeklySchedule))
    }
    var savedNotice by remember { mutableStateOf(false) }
    var activePicker by remember { mutableStateOf<TimePickerRequest?>(null) }

    val previewStatus = remember(schedule) {
        RestaurantScheduleHelper.getOpenStatus(settings.copy(weeklySchedule = schedule))
    }
    val summaryText = remember(schedule) {
        RestaurantScheduleHelper.formatWeeklyScheduleSummary(schedule)
    }

    fun updateDay(dayOfWeek: Int, transform: (DaySchedule) -> DaySchedule) {
        savedNotice = false
        schedule = schedule.map { item ->
            if (item.dayOfWeek == dayOfWeek) transform(item) else item
        }
    }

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
                            val normalized = RestaurantScheduleHelper.normalizeWeeklySchedule(schedule)
                            val updatedHours = RestaurantScheduleHelper.formatWeeklyScheduleSummary(normalized)
                            onSaveSettings(
                                settings.copy(
                                    weeklySchedule = normalized,
                                    hours = updatedHours
                                )
                            )
                            savedNotice = true
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(50.dp)
                            .testTag("save_schedule_button")
                    ) {
                        Icon(Icons.Default.Save, contentDescription = null)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Guardar horarios", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    ) { innerPadding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Horarios de Atención",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold,
                            color = InkText
                        )
                        ScheduleOpenStatusPill(
                            isOpen = previewStatus.isOpen,
                            label = previewStatus.badgeLabel,
                            detailText = previewStatus.detailText,
                            modifier = Modifier.testTag("schedule_preview_status_badge")
                        )
                    }
                    Text(
                        text = "Define la apertura y cierre de cada día de la semana. El badge en la barra superior cambia automáticamente a Abierto o Cerrado.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MutedText
                    )
                }
            }

            if (savedNotice) {
                item {
                    Card(
                        colors = CardDefaults.cardColors(
                            containerColor = MaterialTheme.colorScheme.primaryContainer
                        ),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.CheckCircle,
                                contentDescription = null,
                                tint = EmeraldPrimary
                            )
                            Text(
                                text = "Horarios guardados y sincronizados correctamente.",
                                style = MaterialTheme.typography.bodySmall,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onPrimaryContainer
                            )
                        }
                    }
                }
            }

            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedButton(
                        onClick = {
                            val monday = schedule.firstOrNull { it.dayOfWeek == 1 } ?: schedule.first()
                            savedNotice = false
                            schedule = schedule.map {
                                it.copy(
                                    enabled = monday.enabled,
                                    openTime = monday.openTime,
                                    closeTime = monday.closeTime
                                )
                            }
                        },
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier
                            .weight(1f)
                            .minimumInteractiveComponentSize()
                            .testTag("apply_monday_all_button")
                    ) {
                        Icon(
                            imageVector = Icons.Default.ContentCopy,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Copiar Lunes a todos", fontSize = 12.sp, maxLines = 1)
                    }

                    OutlinedButton(
                        onClick = {
                            savedNotice = false
                            schedule = DaySchedule.defaultWeek()
                        },
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .testTag("reset_schedule_button")
                    ) {
                        Icon(
                            imageVector = Icons.Default.RestartAlt,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Restablecer", fontSize = 12.sp, maxLines = 1)
                    }
                }
            }

            items(schedule, key = { it.dayOfWeek }) { day ->
                val dayName = RestaurantScheduleHelper.weekdayLabel(day.dayOfWeek)
                val overnight = day.enabled && RestaurantScheduleHelper.isOvernightSchedule(day)

                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(
                        containerColor = if (day.enabled) CreamSurface else CreamSurfaceVariant
                    ),
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(
                            1.dp,
                            if (day.enabled) EmeraldPrimary.copy(alpha = 0.2f) else CardBorder,
                            RoundedCornerShape(16.dp)
                        )
                        .testTag("schedule_day_card_${day.dayOfWeek}")
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Text(
                                    text = dayName,
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = InkText
                                )
                                Surface(
                                    shape = RoundedCornerShape(999.dp),
                                    color = if (day.enabled) Color(0xFFE3F5EB) else Color(0xFFFDECEA)
                                ) {
                                    Text(
                                        text = if (day.enabled) "Abierto" else "Cerrado",
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (day.enabled) OkGreen else DangerRed,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                                    )
                                }
                                if (overnight) {
                                    Surface(
                                        shape = RoundedCornerShape(999.dp),
                                        color = GoldAccent.copy(alpha = 0.25f)
                                    ) {
                                        Text(
                                            text = "+1 día",
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = GoldDark,
                                            modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp)
                                        )
                                    }
                                }
                            }

                            Switch(
                                checked = day.enabled,
                                onCheckedChange = { checked ->
                                    updateDay(day.dayOfWeek) { it.copy(enabled = checked) }
                                },
                                modifier = Modifier
                                    .minimumInteractiveComponentSize()
                                    .testTag("schedule_day_switch_${day.dayOfWeek}")
                            )
                        }

                        if (day.enabled) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                OutlinedButton(
                                    onClick = {
                                        activePicker = TimePickerRequest(
                                            dayOfWeek = day.dayOfWeek,
                                            target = TimeFieldTarget.OPEN,
                                            initialTime = day.openTime
                                        )
                                    },
                                    shape = RoundedCornerShape(12.dp),
                                    border = BorderStroke(1.dp, CardBorder),
                                    modifier = Modifier
                                        .weight(1f)
                                        .minimumInteractiveComponentSize()
                                        .testTag("schedule_open_btn_${day.dayOfWeek}")
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.AccessTime,
                                        contentDescription = null,
                                        tint = EmeraldPrimary,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Column(horizontalAlignment = Alignment.Start) {
                                        Text(
                                            text = "Apertura",
                                            fontSize = 10.sp,
                                            color = MutedText
                                        )
                                        Text(
                                            text = day.openTime,
                                            fontSize = 14.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = InkText
                                        )
                                    }
                                }

                                OutlinedButton(
                                    onClick = {
                                        activePicker = TimePickerRequest(
                                            dayOfWeek = day.dayOfWeek,
                                            target = TimeFieldTarget.CLOSE,
                                            initialTime = day.closeTime
                                        )
                                    },
                                    shape = RoundedCornerShape(12.dp),
                                    border = BorderStroke(1.dp, CardBorder),
                                    modifier = Modifier
                                        .weight(1f)
                                        .minimumInteractiveComponentSize()
                                        .testTag("schedule_close_btn_${day.dayOfWeek}")
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.AccessTime,
                                        contentDescription = null,
                                        tint = EmeraldPrimary,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Column(horizontalAlignment = Alignment.Start) {
                                        Text(
                                            text = "Cierre",
                                            fontSize = 10.sp,
                                            color = MutedText
                                        )
                                        Text(
                                            text = day.closeTime,
                                            fontSize = 14.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = InkText
                                        )
                                    }
                                }
                            }
                        } else {
                            Text(
                                text = "Cerrado todo el día",
                                style = MaterialTheme.typography.bodySmall,
                                color = MutedText
                            )
                        }
                    }
                }
            }

            item {
                Card(
                    shape = RoundedCornerShape(14.dp),
                    colors = CardDefaults.cardColors(containerColor = CreamSurfaceVariant),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Text(
                            text = "RESUMEN PÚBLICO",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 1.sp,
                            color = MutedText
                        )
                        Text(
                            text = summaryText,
                            style = MaterialTheme.typography.bodySmall,
                            fontWeight = FontWeight.SemiBold,
                            color = InkText
                        )
                    }
                }
            }
        }
    }

    activePicker?.let { request ->
        val (initialHour, initialMinute) = RestaurantScheduleHelper.parseHourMinute(request.initialTime)
        val timePickerState = rememberTimePickerState(
            initialHour = initialHour,
            initialMinute = initialMinute,
            is24Hour = true
        )
        val dayName = RestaurantScheduleHelper.weekdayLabel(request.dayOfWeek)
        val fieldLabel = if (request.target == TimeFieldTarget.OPEN) "apertura" else "cierre"

        AlertDialog(
            onDismissRequest = { activePicker = null },
            title = {
                Text(
                    text = "Hora de $fieldLabel · $dayName",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )
            },
            text = {
                Box(
                    modifier = Modifier.fillMaxWidth(),
                    contentAlignment = Alignment.Center
                ) {
                    TimePicker(state = timePickerState)
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val formatted = RestaurantScheduleHelper.formatHourMinute(
                            timePickerState.hour,
                            timePickerState.minute
                        )
                        updateDay(request.dayOfWeek) { day ->
                            if (request.target == TimeFieldTarget.OPEN) {
                                day.copy(openTime = formatted)
                            } else {
                                day.copy(closeTime = formatted)
                            }
                        }
                        activePicker = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary)
                ) {
                    Text("Aplicar")
                }
            },
            dismissButton = {
                TextButton(onClick = { activePicker = null }) {
                    Text("Cancelar")
                }
            }
        )
    }
}

@Composable
fun ScheduleOpenStatusPill(
    isOpen: Boolean,
    label: String,
    detailText: String? = null,
    modifier: Modifier = Modifier
) {
    val bgColor = if (isOpen) Color(0xFFE3F5EB) else Color(0xFFFDECEA)
    val borderColor = if (isOpen) Color(0xFF9DD4B5) else Color(0xFFF3B5AE)
    val textColor = if (isOpen) OkGreen else DangerRed

    Surface(
        shape = RoundedCornerShape(999.dp),
        color = bgColor,
        border = BorderStroke(1.dp, borderColor),
        modifier = modifier
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(7.dp)
                    .clip(CircleShape)
                    .background(textColor)
            )
            Text(
                text = if (!detailText.isNullOrBlank()) "$label · $detailText" else label,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                color = textColor,
                maxLines = 1
            )
        }
    }
}
