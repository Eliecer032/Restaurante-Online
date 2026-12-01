package com.example

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertTextContains
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.example.data.models.DaySchedule
import com.example.data.models.RestaurantSettings
import com.example.ui.screens.admin.AdminScheduleScreen
import com.example.ui.screens.admin.ScheduleOpenStatusPill
import com.example.ui.theme.MyApplicationTheme
import com.example.util.RestaurantScheduleHelper
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.util.Calendar
import java.util.TimeZone

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class RestaurantScheduleTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    private fun utcMillis(year: Int, month1: Int, day: Int, hour: Int, minute: Int): Long {
        return Calendar.getInstance(TimeZone.getTimeZone("UTC")).apply {
            set(year, month1 - 1, day, hour, minute, 0)
            set(Calendar.MILLISECOND, 0)
        }.timeInMillis
    }

    @Test
    fun openStatusEvaluatesInsideOutsideDisabledAndOvernightHours() {
        val utc = TimeZone.getTimeZone("UTC")
        // 2026-11-30 is Monday (dayOfWeek = 1)
        val settings = RestaurantSettings(weeklySchedule = DaySchedule.defaultWeek())

        val beforeOpen = RestaurantScheduleHelper.getOpenStatus(
            settings,
            utcMillis(2026, 11, 30, 11, 45),
            utc
        )
        assertFalse(beforeOpen.isOpen)
        assertEquals("Cerrado", beforeOpen.badgeLabel)
        assertEquals("Abre hoy 12:00", beforeOpen.detailText)

        val duringOpen = RestaurantScheduleHelper.getOpenStatus(
            settings,
            utcMillis(2026, 11, 30, 15, 30),
            utc
        )
        assertTrue(duringOpen.isOpen)
        assertEquals("Abierto", duringOpen.badgeLabel)
        assertEquals("Cierra 22:00", duringOpen.detailText)

        // Disable Monday and check next open day
        val mondayClosed = DaySchedule.defaultWeek().map {
            if (it.dayOfWeek == 1) it.copy(enabled = false) else it
        }
        val closedStatus = RestaurantScheduleHelper.getOpenStatus(
            settings.copy(weeklySchedule = mondayClosed),
            utcMillis(2026, 11, 30, 15, 30),
            utc
        )
        assertFalse(closedStatus.isOpen)
        assertEquals("Cerrado", closedStatus.badgeLabel)
        assertEquals("Abre mañana 12:00", closedStatus.detailText)

        // Overnight Friday 18:00 -> 02:00 checked at Saturday 01:15
        val overnightSchedule = DaySchedule.defaultWeek().map {
            when (it.dayOfWeek) {
                5 -> it.copy(enabled = true, openTime = "18:00", closeTime = "02:00")
                6 -> it.copy(enabled = true, openTime = "13:00", closeTime = "23:00")
                else -> it
            }
        }
        val overnightOpen = RestaurantScheduleHelper.getOpenStatus(
            settings.copy(weeklySchedule = overnightSchedule),
            utcMillis(2026, 12, 5, 1, 15),
            utc
        )
        assertTrue(overnightOpen.isOpen)
        assertEquals("Abierto", overnightOpen.badgeLabel)
        assertEquals("Cierra 02:00", overnightOpen.detailText)
    }

    @Test
    fun adminScheduleScreenTogglesDayAndSavesUpdatedWeeklySchedule() {
        var saved: RestaurantSettings? = null
        val initial = RestaurantSettings(weeklySchedule = DaySchedule.defaultWeek())

        composeTestRule.setContent {
            MyApplicationTheme {
                AdminScheduleScreen(
                    settings = initial,
                    onSaveSettings = { saved = it }
                )
            }
        }

        composeTestRule.onNodeWithText("Lunes").assertIsDisplayed()
        composeTestRule.onNodeWithTag("schedule_day_switch_1").performClick()
        composeTestRule.onNodeWithTag("save_schedule_button").performClick()

        val savedSettings = saved!!
        val monday = savedSettings.weeklySchedule.first { it.dayOfWeek == 1 }
        assertFalse(monday.enabled)
        assertTrue(savedSettings.hours.contains("Lun: Cerrado"))
    }

    @Test
    fun scheduleOpenStatusPillDisplaysAbiertoAndCerradoStates() {
        composeTestRule.setContent {
            MyApplicationTheme {
                ScheduleOpenStatusPill(isOpen = true, label = "Abierto")
            }
        }
        composeTestRule.onNodeWithText("Abierto").assertIsDisplayed()
    }

    @Test
    fun scheduleOpenStatusPillDisplaysCerradoState() {
        composeTestRule.setContent {
            MyApplicationTheme {
                ScheduleOpenStatusPill(isOpen = false, label = "Cerrado")
            }
        }
        composeTestRule.onNodeWithText("Cerrado").assertIsDisplayed()
    }
}
