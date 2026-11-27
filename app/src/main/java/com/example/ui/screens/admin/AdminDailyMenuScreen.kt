package com.example.ui.screens.admin

import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.models.DailyMenu
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CreamBackground
import com.example.ui.theme.CreamSurface
import com.example.ui.theme.DangerRed
import com.example.ui.theme.EmeraldPrimary
import com.example.ui.theme.GoldAccent
import com.example.ui.theme.InkText
import com.example.ui.theme.MutedText
import com.example.ui.theme.OkGreen
import com.example.util.WhatsAppHelper

@Composable
fun AdminDailyMenuScreen(
    menus: List<DailyMenu>,
    currency: String,
    onAddMenu: () -> Unit,
    onEditMenu: (DailyMenu) -> Unit,
    onDeleteMenu: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    var menuToDelete by remember { mutableStateOf<DailyMenu?>(null) }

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
                    text = "Menú del Día",
                    style = MaterialTheme.typography.titleLarge.copy(
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Serif
                    ),
                    color = InkText
                )
                Text(
                    text = "${menus.size} menús configurados",
                    fontSize = 12.sp,
                    color = MutedText
                )
            }

            Button(
                onClick = onAddMenu,
                colors = ButtonDefaults.buttonColors(
                    containerColor = GoldAccent,
                    contentColor = Color(0xFF241B06)
                ),
                shape = RoundedCornerShape(999.dp),
                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                modifier = Modifier.testTag("admin_add_daily_menu_button")
            ) {
                Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(4.dp))
                Text("Nuevo menú", fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }
        }

        Spacer(modifier = Modifier.height(14.dp))

        if (menus.isEmpty()) {
            Box(
                modifier = Modifier.fillMaxWidth().weight(1f),
                contentAlignment = Alignment.Center
            ) {
                Text("No hay menús del día creados. Crea el primero con 'Nuevo menú'.", color = MutedText)
            }
        } else {
            LazyColumn(
                contentPadding = PaddingValues(bottom = 90.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier.weight(1f)
            ) {
                items(menus, key = { it.id }) { menu ->
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .border(1.dp, CardBorder, RoundedCornerShape(16.dp)),
                        colors = CardDefaults.cardColors(containerColor = CreamSurface)
                    ) {
                        Column(modifier = Modifier.padding(14.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column {
                                    Text(
                                        text = menu.date,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = GoldAccent
                                    )
                                    Text(
                                        text = menu.name,
                                        style = MaterialTheme.typography.titleMedium.copy(
                                            fontWeight = FontWeight.Bold,
                                            fontFamily = FontFamily.Serif
                                        ),
                                        color = InkText
                                    )
                                }

                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(999.dp))
                                            .background(if (menu.available) Color(0xFFE4F5EC) else Color(0xFFF2F0EB))
                                            .padding(horizontal = 8.dp, vertical = 3.dp)
                                    ) {
                                        Text(
                                            text = if (menu.available) "Disponible" else "Oculto",
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = if (menu.available) OkGreen else MutedText
                                        )
                                    }

                                    IconButton(onClick = { onEditMenu(menu) }, modifier = Modifier.size(32.dp)) {
                                        Icon(Icons.Default.Edit, contentDescription = "Editar", tint = EmeraldPrimary, modifier = Modifier.size(18.dp))
                                    }

                                    IconButton(onClick = { menuToDelete = menu }, modifier = Modifier.size(32.dp)) {
                                        Icon(Icons.Default.DeleteOutline, contentDescription = "Eliminar", tint = DangerRed, modifier = Modifier.size(18.dp))
                                    }
                                }
                            }

                            Spacer(modifier = Modifier.height(8.dp))

                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(CreamBackground)
                                    .padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(3.dp)
                            ) {
                                if (menu.sopa.isNotBlank()) Text("🍲 Sopa: ${menu.sopa}", fontSize = 11.sp, color = InkText)
                                if (menu.principio.isNotBlank()) Text("🍚 Principio: ${menu.principio}", fontSize = 11.sp, color = InkText)
                                if (menu.proteina.isNotBlank()) Text("🥩 Proteína: ${menu.proteina}", fontSize = 11.sp, color = InkText)
                                if (menu.acompanamientos.isNotBlank()) Text("🍟 Acompañamientos: ${menu.acompanamientos}", fontSize = 11.sp, color = InkText)
                                if (menu.ensalada.isNotBlank()) Text("🥗 Ensalada: ${menu.ensalada}", fontSize = 11.sp, color = InkText)
                                if (menu.bebida.isNotBlank()) Text("🥤 Bebida: ${menu.bebida}", fontSize = 11.sp, color = InkText)
                            }

                            Spacer(modifier = Modifier.height(8.dp))

                            Text(
                                text = "Precio: ${WhatsAppHelper.formatMoney(menu.price, currency)}",
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp,
                                color = EmeraldPrimary,
                                fontFamily = FontFamily.Serif
                            )
                        }
                    }
                }
            }
        }
    }

    if (menuToDelete != null) {
        val m = menuToDelete!!
        AlertDialog(
            onDismissRequest = { menuToDelete = null },
            title = { Text("¿Eliminar menú del día?") },
            text = { Text("¿Deseas eliminar el menú '${m.name}' del ${m.date}?") },
            confirmButton = {
                Button(
                    onClick = {
                        onDeleteMenu(m.id)
                        menuToDelete = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = DangerRed)
                ) {
                    Text("Eliminar")
                }
            },
            dismissButton = {
                TextButton(onClick = { menuToDelete = null }) {
                    Text("Cancelar")
                }
            }
        )
    }
}
