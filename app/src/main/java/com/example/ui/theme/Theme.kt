package com.example.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val DarkColorScheme = darkColorScheme(
    primary = GoldAccent,
    onPrimary = EmeraldDarkBg,
    primaryContainer = EmeraldSecondary,
    onPrimaryContainer = GoldLight,
    secondary = GoldLight,
    onSecondary = EmeraldDarkBg,
    secondaryContainer = EmeraldTertiary,
    onSecondaryContainer = DarkText,
    tertiary = GoldAccent,
    onTertiary = EmeraldDarkBg,
    background = EmeraldDarkBg,
    onBackground = DarkText,
    surface = EmeraldDarkSurface,
    onSurface = DarkText,
    surfaceVariant = EmeraldDarkSurfaceVariant,
    onSurfaceVariant = DarkMuted,
    outline = EmeraldSecondary
)

private val LightColorScheme = lightColorScheme(
    primary = EmeraldPrimary,
    onPrimary = Color.White,
    primaryContainer = EmeraldSecondary,
    onPrimaryContainer = Color.White,
    secondary = GoldAccent,
    onSecondary = InkText,
    secondaryContainer = Color(0xFFF7ECD5),
    onSecondaryContainer = GoldDark,
    tertiary = EmeraldTertiary,
    onTertiary = Color.White,
    background = CreamBackground,
    onBackground = InkText,
    surface = CreamSurface,
    onSurface = InkText,
    surfaceVariant = CreamSurfaceVariant,
    onSurfaceVariant = MutedText,
    outline = CardBorder
)

@Composable
fun MyApplicationTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme
    MaterialTheme(
        colorScheme = colorScheme,
        typography = Typography,
        content = content
    )
}
