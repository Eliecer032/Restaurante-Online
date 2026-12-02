package com.example.ui.screens.client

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
import androidx.compose.material.icons.filled.AccessTime
import androidx.compose.material.icons.filled.ArrowForward
import androidx.compose.material.icons.filled.Chat
import androidx.compose.material.icons.filled.CloudDone
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.CreditCard
import androidx.compose.material.icons.filled.DeliveryDining
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.RestaurantMenu
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import coil.request.ImageRequest
import com.example.data.models.Category
import com.example.data.models.DailyMenu
import com.example.data.models.FirestoreSyncState
import com.example.data.models.Order
import com.example.data.models.Product
import com.example.data.models.RestaurantSettings
import com.example.ui.components.CategoryFilterRow
import com.example.ui.components.DailyMenuCard
import com.example.ui.components.DishCarousel
import com.example.ui.components.MenuDishListCard
import com.example.ui.components.OrderStatusBadge
import com.example.ui.components.ProductCard
import com.example.ui.components.SectionHeader
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CreamBackground
import com.example.ui.theme.CreamSurface
import com.example.ui.theme.DangerRed
import com.example.ui.theme.EmeraldPrimary
import com.example.ui.theme.EmeraldSecondary
import com.example.ui.theme.GoldAccent
import com.example.ui.theme.InkText
import com.example.ui.theme.MutedText
import com.example.ui.theme.OkGreen
import com.example.util.DishCarouselHelper
import com.example.util.RestaurantScheduleHelper
import com.example.util.WhatsAppHelper

@Composable
fun HomeScreen(
    settings: RestaurantSettings,
    products: List<Product>,
    featuredProducts: List<Product>,
    categories: List<Category>,
    selectedCategoryId: String,
    dailyMenus: List<DailyMenu>,
    syncState: FirestoreSyncState,
    onSelectCategory: (String) -> Unit,
    onRefresh: () -> Unit,
    onAddToCart: (Product) -> Unit,
    onClickProduct: (Product) -> Unit,
    onNavigateToMenu: () -> Unit,
    onOrderDailyMenu: (DailyMenu) -> Unit,
    modifier: Modifier = Modifier,
    activeCustomerOrder: Order? = null,
    onViewOrderStatus: (Order) -> Unit = {}
) {
    val context = LocalContext.current
    val categoryMap = remember(categories) {
        categories.associate { it.id to it.name }
    }
    val carouselDishes = remember(products, featuredProducts) {
        DishCarouselHelper.prioritizeCarouselDishes(products, featuredProducts)
    }

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(CreamBackground)
            .testTag("home_screen_list"),
        contentPadding = PaddingValues(bottom = 96.dp)
    ) {
        // Hero Section
        item {
            HeroBanner(
                settings = settings,
                onViewMenu = onNavigateToMenu,
                onWhatsApp = { WhatsAppHelper.openGeneralWhatsApp(context, settings) }
            )
        }

        // Firestore Sync Status Indicator
        item {
            FirestoreStatusBanner(
                syncState = syncState,
                dishCount = products.size,
                onRefresh = onRefresh
            )
        }

        // Active Customer Order Live Status Banner
        if (activeCustomerOrder != null) {
            item {
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 4.dp)
                        .border(1.5.dp, Color.White.copy(alpha = 0.7f), RoundedCornerShape(16.dp))
                        .clickable { onViewOrderStatus(activeCustomerOrder) }
                        .testTag("home_active_order_banner"),
                    colors = CardDefaults.cardColors(containerColor = EmeraldPrimary),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Text(
                                text = "TU PEDIDO #${activeCustomerOrder.code}",
                                color = Color(0xFFFFEDD5),
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                letterSpacing = 1.sp
                            )
                            OrderStatusBadge(status = activeCustomerOrder.status)
                            Text(
                                text = "Toca para ver el estado en tiempo real",
                                color = Color.White,
                                fontSize = 11.sp
                            )
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        Button(
                            onClick = { onViewOrderStatus(activeCustomerOrder) },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = Color.White,
                                contentColor = EmeraldSecondary
                            ),
                            shape = RoundedCornerShape(999.dp),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                            modifier = Modifier
                                .minimumInteractiveComponentSize()
                                .testTag("home_view_order_status_button")
                        ) {
                            Text("Ver estado", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }

        // Animated 3D Dish Carousel
        if (carouselDishes.isNotEmpty() || syncState.isLoading) {
            item {
                Box(modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp)) {
                    DishCarousel(
                        dishes = carouselDishes,
                        categoryMap = categoryMap,
                        currency = settings.currency,
                        onAddToCart = onAddToCart,
                        onClickDetail = onClickProduct,
                        title = if (featuredProducts.isNotEmpty()) {
                            "Platos principales"
                        } else {
                            "Platos destacados"
                        },
                        eyebrow = if (syncState.isSyncedFromCloud) {
                            "CARRUSEL 3D · FIRESTORE"
                        } else {
                            "CARRUSEL 3D"
                        },
                        isLoading = syncState.isLoading
                    )
                }
            }
        }

        // Full Menu Dishes List directly on the Main Screen (synced from Firestore)
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(start = 16.dp, end = 16.dp, top = 20.dp, bottom = 10.dp)
            ) {
                SectionHeader(
                    eyebrow = "Carta en línea · Firestore",
                    title = "Platos del menú",
                    subtitle = "Explora nuestros platos con fotografías y precios actualizados en tiempo real."
                )
                Spacer(modifier = Modifier.height(6.dp))
                CategoryFilterRow(
                    categories = categories,
                    selectedId = selectedCategoryId,
                    onSelect = onSelectCategory
                )
            }
        }

        if (syncState.isLoading && products.isEmpty()) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 36.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        CircularProgressIndicator(
                            color = EmeraldPrimary,
                            modifier = Modifier.size(34.dp)
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Text(
                            text = "Cargando platos desde Firestore...",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MutedText
                        )
                    }
                }
            }
        } else if (products.isEmpty()) {
            item {
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 8.dp)
                        .border(1.dp, CardBorder, RoundedCornerShape(16.dp)),
                    colors = CardDefaults.cardColors(containerColor = CreamSurface),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Icon(
                            imageVector = Icons.Default.RestaurantMenu,
                            contentDescription = null,
                            tint = EmeraldPrimary.copy(alpha = 0.6f),
                            modifier = Modifier.size(36.dp)
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = "No hay platos disponibles en esta categoría",
                            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                            color = InkText
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "Selecciona otra categoría o actualiza para ver el menú completo.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MutedText
                        )
                        if (selectedCategoryId != "all") {
                            Spacer(modifier = Modifier.height(10.dp))
                            TextButton(onClick = { onSelectCategory("all") }) {
                                Text("Ver todos los platos", color = EmeraldPrimary, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }
        } else {
            items(products, key = { "home_dish_${it.id}" }) { product ->
                Box(modifier = Modifier.padding(horizontal = 16.dp, vertical = 6.dp)) {
                    MenuDishListCard(
                        product = product,
                        categoryName = categoryMap[product.categoryId],
                        currency = settings.currency,
                        onAddToCart = onAddToCart,
                        onClickDetail = onClickProduct
                    )
                }
            }
        }

        // Daily Menu Section
        if (dailyMenus.isNotEmpty()) {
            item {
                Column(modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 24.dp, bottom = 8.dp)) {
                    SectionHeader(
                        eyebrow = "Todos los días",
                        title = "Menú del día",
                        subtitle = "Almuerzos completos con el auténtico sabor de casa."
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    DailyMenuCard(
                        menu = dailyMenus.first(),
                        currency = settings.currency,
                        onOrderWhatsApp = onOrderDailyMenu
                    )
                }
            }
        }

        // Call to action button to explore full searchable grid
        item {
            Box(modifier = Modifier.padding(16.dp)) {
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .clickable { onNavigateToMenu() },
                    colors = CardDefaults.cardColors(containerColor = CreamSurface),
                    border = CardDefaults.outlinedCardBorder().copy(brush = Brush.horizontalGradient(listOf(GoldAccent, EmeraldPrimary)))
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(18.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Buscar en nuestra carta completa",
                                style = MaterialTheme.typography.titleMedium.copy(
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Serif
                                ),
                                color = InkText
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = "Filtra por ingredientes, categorías o palabras clave",
                                style = MaterialTheme.typography.bodySmall,
                                color = MutedText
                            )
                        }
                        Surface(
                            shape = CircleShape,
                            color = EmeraldPrimary,
                            modifier = Modifier.size(40.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.ArrowForward,
                                contentDescription = null,
                                tint = GoldAccent,
                                modifier = Modifier.padding(10.dp)
                            )
                        }
                    }
                }
            }
        }

        // About Us Section
        item {
            Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp)) {
                SectionHeader(
                    eyebrow = "Nuestra historia",
                    title = "Cocina con alma, servida con cariño",
                    subtitle = settings.description
                )

                Spacer(modifier = Modifier.height(14.dp))

                val scheduleDescription = if (settings.weeklySchedule.isNotEmpty()) {
                    RestaurantScheduleHelper.formatWeeklyScheduleSummary(settings.weeklySchedule)
                } else {
                    settings.hours
                }

                InfoDetailCard(
                    icon = Icons.Default.AccessTime,
                    title = "Horarios de atención",
                    description = scheduleDescription
                )

                Spacer(modifier = Modifier.height(10.dp))

                InfoDetailCard(
                    icon = Icons.Default.LocationOn,
                    title = "Dirección",
                    description = settings.address
                )

                Spacer(modifier = Modifier.height(10.dp))

                val contactContext = LocalContext.current
                val hasCallPhone = WhatsAppHelper.cleanDialPhone(settings.phone).isNotBlank()

                InfoDetailCard(
                    icon = Icons.Default.Phone,
                    title = "Contacto",
                    description = "${settings.phone}\nWhatsApp: ${settings.whatsapp}",
                    action = if (hasCallPhone) {
                        {
                            Button(
                                onClick = { WhatsAppHelper.dialPhone(contactContext, settings.phone) },
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = EmeraldPrimary,
                                    contentColor = Color.White
                                ),
                                shape = RoundedCornerShape(999.dp),
                                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                                modifier = Modifier
                                    .minimumInteractiveComponentSize()
                                    .testTag("contact_call_button")
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Phone,
                                    contentDescription = null,
                                    modifier = Modifier.size(16.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = "Llamar al restaurante",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                    } else null
                )

                Spacer(modifier = Modifier.height(10.dp))

                InfoDetailCard(
                    icon = Icons.Default.DeliveryDining,
                    title = "Domicilios",
                    description = "Costo de domicilio: ${WhatsAppHelper.formatMoney(settings.deliveryCost, settings.currency)}\nTiempo estimado: 35-50 min."
                )

                Spacer(modifier = Modifier.height(10.dp))

                InfoDetailCard(
                    icon = Icons.Default.CreditCard,
                    title = "Métodos de pago",
                    description = settings.payments.joinToString(separator = " · ")
                )
            }
        }
    }
}

@Composable
fun FirestoreStatusBanner(
    syncState: FirestoreSyncState,
    dishCount: Int,
    onRefresh: () -> Unit
) {
    val isError = syncState.errorMessage != null
    val bgColor = when {
        isError -> Color(0xFFFDECEA)
        else -> CreamSurface
    }
    val borderColor = when {
        isError -> DangerRed.copy(alpha = 0.35f)
        else -> CardBorder
    }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 12.dp)
            .border(1.dp, borderColor, RoundedCornerShape(14.dp))
            .testTag("firestore_sync_banner"),
        colors = CardDefaults.cardColors(containerColor = bgColor),
        shape = RoundedCornerShape(14.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.weight(1f)
            ) {
                when {
                    syncState.isLoading -> {
                        CircularProgressIndicator(
                            modifier = Modifier.size(16.dp),
                            strokeWidth = 2.dp,
                            color = EmeraldPrimary
                        )
                    }
                    isError -> {
                        Icon(
                            imageVector = Icons.Default.CloudOff,
                            contentDescription = null,
                            tint = DangerRed,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                    else -> {
                        Icon(
                            imageVector = Icons.Default.CloudDone,
                            contentDescription = null,
                            tint = OkGreen,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
                Spacer(modifier = Modifier.width(8.dp))
                Column {
                    Text(
                        text = when {
                            syncState.isLoading -> "Sincronizando carta con Firestore..."
                            isError -> "Modo sin conexión (caché local)"
                            syncState.isSyncedFromCloud -> "Menú en vivo desde Firestore · $dishCount platos"
                            else -> "Carta cargada · $dishCount platos disponibles"
                        },
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (isError) DangerRed else InkText
                    )
                    if (isError && syncState.errorMessage != null) {
                        Text(
                            text = syncState.errorMessage,
                            fontSize = 10.sp,
                            color = MutedText,
                            maxLines = 1
                        )
                    }
                }
            }

            IconButton(
                onClick = onRefresh,
                modifier = Modifier.testTag("home_refresh_firestore_button")
            ) {
                Icon(
                    imageVector = Icons.Default.Refresh,
                    contentDescription = "Actualizar menú desde Firestore",
                    tint = EmeraldPrimary
                )
            }
        }
    }
}

@Composable
fun HeroBanner(
    settings: RestaurantSettings,
    onViewMenu: () -> Unit,
    onWhatsApp: () -> Unit
) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(240.dp)
            .background(EmeraldPrimary)
    ) {
        if (settings.heroImage.isNotBlank()) {
            AsyncImage(
                model = ImageRequest.Builder(LocalContext.current)
                    .data(settings.heroImage)
                    .crossfade(true)
                    .build(),
                contentDescription = settings.name,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize()
            )
        }

        // Dark gradient overlay
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            Color(0x73431407),
                            Color(0xCC9A3412),
                            Color(0xF2C2410C)
                        )
                    )
                )
        )

        // Hero Content
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(20.dp),
            verticalArrangement = Arrangement.Bottom
        ) {
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(999.dp))
                    .border(1.dp, Color.White.copy(alpha = 0.65f), RoundedCornerShape(999.dp))
                    .padding(horizontal = 12.dp, vertical = 4.dp)
            ) {
                Text(
                    text = settings.tagline.uppercase(),
                    color = Color.White,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 2.sp
                )
            }

            Spacer(modifier = Modifier.height(8.dp))

            Text(
                text = settings.name,
                style = MaterialTheme.typography.headlineLarge.copy(
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Serif,
                    color = Color.White
                )
            )

            Spacer(modifier = Modifier.height(6.dp))

            Text(
                text = "Sabores auténticos preparados al momento con ingredientes frescos.",
                style = MaterialTheme.typography.bodyMedium,
                color = Color(0xFFFFEDD5),
                maxLines = 2
            )

            Spacer(modifier = Modifier.height(14.dp))

            Row(
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Button(
                    onClick = onViewMenu,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Color.White,
                        contentColor = EmeraldSecondary
                    ),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.testTag("hero_view_menu_button")
                ) {
                    Text("Buscar en carta", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                }

                OutlinedButton(
                    onClick = onWhatsApp,
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White),
                    border = ButtonDefaults.outlinedButtonBorder().copy(brush = Brush.linearGradient(listOf(Color.White, Color(0x99FFFFFF)))),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.testTag("hero_whatsapp_button")
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.Chat, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("WhatsApp", fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                    }
                }
            }
        }
    }
}

@Composable
fun InfoDetailCard(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    title: String,
    description: String,
    action: (@Composable () -> Unit)? = null
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .border(1.dp, CardBorder, RoundedCornerShape(14.dp)),
        colors = CardDefaults.cardColors(containerColor = CreamSurface)
    ) {
        Row(
            modifier = Modifier.padding(14.dp),
            verticalAlignment = Alignment.Top
        ) {
            Surface(
                shape = RoundedCornerShape(10.dp),
                color = CreamBackground,
                modifier = Modifier.size(38.dp)
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = EmeraldPrimary,
                    modifier = Modifier.padding(8.dp)
                )
            }
            Spacer(modifier = Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                    color = InkText
                )
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = description,
                    style = MaterialTheme.typography.bodySmall,
                    color = MutedText,
                    lineHeight = 18.sp
                )
                if (action != null) {
                    Spacer(modifier = Modifier.height(10.dp))
                    action()
                }
            }
        }
    }
}
