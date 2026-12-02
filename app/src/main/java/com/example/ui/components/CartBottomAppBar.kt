package com.example.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.BottomAppBar
import androidx.compose.material3.BottomAppBarDefaults
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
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
import com.example.ui.theme.EmeraldPrimary
import com.example.ui.theme.EmeraldSecondary
import com.example.util.WhatsAppHelper

@Composable
fun CartBottomAppBar(
    itemCount: Int,
    totalAmount: Double,
    currency: String,
    onOpenCart: () -> Unit,
    onCheckout: () -> Unit,
    modifier: Modifier = Modifier,
    windowInsets: WindowInsets = BottomAppBarDefaults.windowInsets
) {
    val hasItems = itemCount > 0

    Column(modifier = modifier.fillMaxWidth()) {
        // Subtle white divider separating the cart bar from content above
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(1.5.dp)
                .background(Color.White.copy(alpha = 0.25f))
        )

        BottomAppBar(
            modifier = Modifier
                .fillMaxWidth()
                .testTag("cart_bottom_app_bar"),
            containerColor = EmeraldPrimary,
            contentColor = Color.White,
            tonalElevation = 6.dp,
            windowInsets = windowInsets,
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                // Accumulated total summary (tapping opens cart bottom sheet to review/edit items)
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(12.dp))
                        .clickable(onClick = onOpenCart)
                        .minimumInteractiveComponentSize()
                        .padding(horizontal = 6.dp, vertical = 4.dp)
                        .testTag("bottom_bar_cart_summary")
                ) {
                    BadgedBox(
                        badge = {
                            if (hasItems) {
                                Badge(
                                    containerColor = Color.White,
                                    contentColor = EmeraldSecondary
                                ) {
                                    Text(
                                        text = "$itemCount",
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 10.sp
                                    )
                                }
                            }
                        }
                    ) {
                        Icon(
                            imageVector = Icons.Default.ShoppingBag,
                            contentDescription = "Ver carrito",
                            tint = if (hasItems) Color.White else Color(0xFFFFEDD5),
                            modifier = Modifier.size(24.dp)
                        )
                    }

                    Spacer(modifier = Modifier.width(12.dp))

                    Column {
                        Text(
                            text = if (hasItems) {
                                "Total acumulado · $itemCount ${if (itemCount == 1) "plato" else "platos"}"
                            } else {
                                "Tu carrito está vacío"
                            },
                            fontSize = 11.sp,
                            color = Color(0xFFFFEDD5),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = WhatsAppHelper.formatMoney(totalAmount, currency),
                            style = MaterialTheme.typography.titleMedium.copy(
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Serif,
                                fontSize = 18.sp
                            ),
                            color = if (hasItems) Color.White else Color.White.copy(alpha = 0.8f),
                            maxLines = 1,
                            modifier = Modifier.testTag("bottom_bar_total_amount")
                        )
                    }
                }

                Spacer(modifier = Modifier.width(12.dp))

                Button(
                    onClick = onCheckout,
                    enabled = hasItems,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Color.White,
                        contentColor = EmeraldSecondary,
                        disabledContainerColor = Color(0x26FFFFFF),
                        disabledContentColor = Color(0x99FFFFFF)
                    ),
                    shape = RoundedCornerShape(999.dp),
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 10.dp),
                    modifier = Modifier
                        .minimumInteractiveComponentSize()
                        .height(44.dp)
                        .testTag("bottom_bar_checkout_button")
                ) {
                    Text(
                        text = "Checkout",
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp)
                    )
                }
            }
        }
    }
}
