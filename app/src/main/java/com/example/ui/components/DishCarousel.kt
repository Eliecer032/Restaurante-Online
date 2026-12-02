package com.example.ui.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.collectIsDraggedAsState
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
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.RestaurantMenu
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import coil.compose.SubcomposeAsyncImage
import coil.request.ImageRequest
import com.example.data.models.Product
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CreamSurface
import com.example.ui.theme.DangerRed
import com.example.ui.theme.EmeraldPrimary
import com.example.ui.theme.EmeraldSecondary
import com.example.ui.theme.GoldAccent
import com.example.ui.theme.GoldDark
import com.example.ui.theme.InkText
import com.example.ui.theme.MutedText
import com.example.util.DishCarouselHelper
import com.example.util.WhatsAppHelper
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun DishCarousel(
    dishes: List<Product>,
    categoryMap: Map<String, String>,
    currency: String,
    onAddToCart: (Product) -> Unit,
    onClickDetail: (Product) -> Unit,
    modifier: Modifier = Modifier,
    title: String = "Platos principales",
    eyebrow: String = "CARRUSEL 3D · FIRESTORE",
    isLoading: Boolean = false
) {
    if (dishes.isEmpty()) {
        if (isLoading) {
            DishCarouselLoadingPlaceholder(modifier = modifier, title = title, eyebrow = eyebrow)
        }
        return
    }

    val pagerState = rememberPagerState(initialPage = 0, pageCount = { dishes.size })
    val isDragged by pagerState.interactionSource.collectIsDraggedAsState()
    var isAutoPlaying by remember { mutableStateOf(true) }
    val coroutineScope = rememberCoroutineScope()

    val infiniteTransition = rememberInfiniteTransition(label = "dish_carousel_effects")
    val shimmerProgress by infiniteTransition.animateFloat(
        initialValue = -0.4f,
        targetValue = 1.4f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 2800, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "shimmer_sweep"
    )
    val kenBurnsScale by infiniteTransition.animateFloat(
        initialValue = 1.0f,
        targetValue = 1.06f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 4600, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "ken_burns_zoom"
    )

    LaunchedEffect(dishes.size, isAutoPlaying, isDragged) {
        if (!isAutoPlaying || isDragged || dishes.size <= 1) return@LaunchedEffect
        while (true) {
            delay(3200L)
            val next = DishCarouselHelper.nextCarouselPage(pagerState.currentPage, dishes.size)
            pagerState.animateScrollToPage(
                page = next,
                animationSpec = tween(durationMillis = 680, easing = FastOutSlowInEasing)
            )
        }
    }

    Card(
        modifier = modifier
            .fillMaxWidth()
            .testTag("dish_carousel_container"),
        shape = RoundedCornerShape(22.dp),
        colors = CardDefaults.cardColors(containerColor = EmeraldPrimary),
        elevation = CardDefaults.cardElevation(defaultElevation = 6.dp)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.linearGradient(
                        colors = listOf(
                            Color(0xFFC2410C),
                            EmeraldPrimary,
                            Color(0xFFF97316)
                        )
                    )
                )
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 16.dp, bottom = 14.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // Header with Auto-Play toggle & arrows
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.AutoAwesome,
                                contentDescription = null,
                                tint = Color.White,
                                modifier = Modifier.size(13.dp)
                            )
                            Text(
                                text = eyebrow,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                letterSpacing = 1.4.sp,
                                color = Color.White
                            )
                        }
                        Text(
                            text = title,
                            style = MaterialTheme.typography.titleLarge.copy(
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Serif
                            ),
                            color = Color.White,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Surface(
                            onClick = { isAutoPlaying = !isAutoPlaying },
                            shape = RoundedCornerShape(999.dp),
                            color = Color.White.copy(alpha = 0.14f),
                            border = BorderStroke(1.dp, Color.White.copy(alpha = 0.6f)),
                            modifier = Modifier
                                .minimumInteractiveComponentSize()
                                .testTag("dish_carousel_autoplay_toggle")
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(
                                    imageVector = if (isAutoPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                                    contentDescription = if (isAutoPlaying) "Pausar carrusel" else "Reanudar carrusel",
                                    tint = Color.White,
                                    modifier = Modifier.size(14.dp)
                                )
                                Text(
                                    text = if (isAutoPlaying) "Auto" else "Pausa",
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White
                                )
                            }
                        }

                        if (dishes.size > 1) {
                            IconButton(
                                onClick = {
                                    coroutineScope.launch {
                                        val prev = DishCarouselHelper.previousCarouselPage(
                                            pagerState.currentPage,
                                            dishes.size
                                        )
                                        pagerState.animateScrollToPage(prev)
                                    }
                                },
                                modifier = Modifier
                                    .size(40.dp)
                                    .clip(CircleShape)
                                    .background(Color.White.copy(alpha = 0.14f))
                                    .testTag("dish_carousel_prev_button")
                            ) {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.KeyboardArrowLeft,
                                    contentDescription = "Plato anterior",
                                    tint = Color.White
                                )
                            }

                            IconButton(
                                onClick = {
                                    coroutineScope.launch {
                                        val next = DishCarouselHelper.nextCarouselPage(
                                            pagerState.currentPage,
                                            dishes.size
                                        )
                                        pagerState.animateScrollToPage(next)
                                    }
                                },
                                modifier = Modifier
                                    .size(40.dp)
                                    .clip(CircleShape)
                                    .background(Color.White.copy(alpha = 0.14f))
                                    .testTag("dish_carousel_next_button")
                            ) {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.KeyboardArrowRight,
                                    contentDescription = "Siguiente plato",
                                    tint = Color.White
                                )
                            }
                        }
                    }
                }

                // 3D Stage HorizontalPager
                HorizontalPager(
                    state = pagerState,
                    contentPadding = PaddingValues(horizontal = 42.dp),
                    pageSpacing = 12.dp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("dish_carousel_pager")
                ) { pageIndex ->
                    val product = dishes[pageIndex]
                    val signedOffset = (pageIndex - pagerState.currentPage) - pagerState.currentPageOffsetFraction
                    val visuals = DishCarouselHelper.computePageTransform(signedOffset)
                    val categoryName = categoryMap[product.categoryId]
                    val isOut = product.isOutOfStock()
                    val isLow = product.isLowStock()
                    val stockCount = product.stock

                    val animatedBorderColor by animateColorAsState(
                        targetValue = if (visuals.isFocused) Color.White else Color.White.copy(alpha = 0.35f),
                        animationSpec = spring(),
                        label = "carousel_border_color"
                    )

                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .zIndex(visuals.zIndex)
                            .graphicsLayer {
                                scaleX = visuals.scale
                                scaleY = visuals.scale
                                alpha = visuals.alpha
                                rotationY = visuals.rotationY
                                translationY = visuals.translationYDp.dp.toPx()
                                cameraDistance = 14f * density
                            }
                            .clip(RoundedCornerShape(20.dp))
                            .border(
                                width = if (visuals.isFocused) 2.dp else 1.dp,
                                color = animatedBorderColor,
                                shape = RoundedCornerShape(20.dp)
                            )
                            .clickable {
                                if (visuals.isFocused) {
                                    onClickDetail(product)
                                } else {
                                    coroutineScope.launch {
                                        pagerState.animateScrollToPage(pageIndex)
                                    }
                                }
                            }
                            .testTag("dish_carousel_card_${product.id}"),
                        colors = CardDefaults.cardColors(containerColor = CreamSurface),
                        elevation = CardDefaults.cardElevation(
                            defaultElevation = if (visuals.isFocused) 10.dp else 3.dp
                        )
                    ) {
                        Column {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(176.dp)
                                    .background(Color(0xFFFFF2E6))
                            ) {
                                if (product.image.isNotBlank()) {
                                    SubcomposeAsyncImage(
                                        model = ImageRequest.Builder(LocalContext.current)
                                            .data(product.image)
                                            .crossfade(true)
                                            .build(),
                                        contentDescription = product.name,
                                        contentScale = ContentScale.Crop,
                                        loading = {
                                            Box(
                                                modifier = Modifier.fillMaxSize(),
                                                contentAlignment = Alignment.Center
                                            ) {
                                                CircularProgressIndicator(
                                                    modifier = Modifier.size(24.dp),
                                                    strokeWidth = 2.dp,
                                                    color = EmeraldPrimary
                                                )
                                            }
                                        },
                                        error = {
                                            Box(
                                                modifier = Modifier.fillMaxSize(),
                                                contentAlignment = Alignment.Center
                                            ) {
                                                Icon(
                                                    imageVector = Icons.Default.RestaurantMenu,
                                                    contentDescription = null,
                                                    tint = EmeraldPrimary.copy(alpha = 0.45f),
                                                    modifier = Modifier.size(34.dp)
                                                )
                                            }
                                        },
                                        modifier = Modifier
                                            .fillMaxSize()
                                            .graphicsLayer {
                                                if (visuals.isFocused) {
                                                    scaleX = kenBurnsScale
                                                    scaleY = kenBurnsScale
                                                }
                                            }
                                    )
                                } else {
                                    Box(
                                        modifier = Modifier.fillMaxSize(),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.RestaurantMenu,
                                            contentDescription = null,
                                            tint = EmeraldPrimary.copy(alpha = 0.45f),
                                            modifier = Modifier.size(34.dp)
                                        )
                                    }
                                }

                                // Scrim & Gold shimmer sweep on focused card
                                Box(
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .background(
                                            Brush.verticalGradient(
                                                colors = listOf(Color.Transparent, Color(0x80431407))
                                            )
                                        )
                                )

                                if (visuals.isFocused) {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxSize()
                                            .background(
                                                Brush.linearGradient(
                                                    colors = listOf(
                                                        Color.Transparent,
                                                        Color(0x47FFFFFF),
                                                        Color.Transparent
                                                    ),
                                                    start = Offset(shimmerProgress * 600f - 180f, 0f),
                                                    end = Offset(shimmerProgress * 600f + 120f, 360f)
                                                )
                                            )
                                    )
                                }

                                if (product.featured) {
                                    Surface(
                                        shape = RoundedCornerShape(999.dp),
                                        color = EmeraldPrimary,
                                        modifier = Modifier
                                            .padding(10.dp)
                                            .align(Alignment.TopStart)
                                    ) {
                                        Row(
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                                        ) {
                                            Icon(
                                                imageVector = Icons.Default.Star,
                                                contentDescription = null,
                                                tint = Color.White,
                                                modifier = Modifier.size(11.dp)
                                            )
                                            Text(
                                                text = "DESTACADO",
                                                color = Color.White,
                                                fontSize = 9.sp,
                                                fontWeight = FontWeight.Bold
                                            )
                                        }
                                    }
                                }

                                if (isLow && stockCount != null) {
                                    Surface(
                                        shape = RoundedCornerShape(999.dp),
                                        color = Color(0xFFFFF3CD),
                                        border = BorderStroke(1.dp, Color(0xFFE0A82E)),
                                        modifier = Modifier
                                            .padding(10.dp)
                                            .align(Alignment.TopEnd)
                                    ) {
                                        Row(
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(3.dp)
                                        ) {
                                            Icon(
                                                imageVector = Icons.Default.Warning,
                                                contentDescription = null,
                                                tint = Color(0xFF7C4D03),
                                                modifier = Modifier.size(11.dp)
                                            )
                                            Text(
                                                text = if (stockCount == 1) "¡Última!" else "Quedan $stockCount",
                                                color = Color(0xFF7C4D03),
                                                fontSize = 9.sp,
                                                fontWeight = FontWeight.Bold
                                            )
                                        }
                                    }
                                }

                                if (isOut) {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxSize()
                                            .background(Color(0xB32B1307)),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Surface(
                                            shape = RoundedCornerShape(999.dp),
                                            color = DangerRed
                                        ) {
                                            Text(
                                                text = "Agotado",
                                                color = Color.White,
                                                fontWeight = FontWeight.Bold,
                                                fontSize = 12.sp,
                                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp)
                                            )
                                        }
                                    }
                                }

                                // Floating Price Pill
                                Surface(
                                    shape = RoundedCornerShape(999.dp),
                                    color = EmeraldPrimary.copy(alpha = 0.94f),
                                    border = BorderStroke(1.dp, Color.White),
                                    shadowElevation = 4.dp,
                                    modifier = Modifier
                                        .padding(10.dp)
                                        .align(Alignment.BottomEnd)
                                ) {
                                    Text(
                                        text = WhatsAppHelper.formatMoney(product.price, currency),
                                        color = Color.White,
                                        fontFamily = FontFamily.Serif,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 13.sp,
                                        modifier = Modifier.padding(horizontal = 11.dp, vertical = 4.dp)
                                    )
                                }
                            }

                            Column(
                                modifier = Modifier.padding(14.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                if (!categoryName.isNullOrBlank()) {
                                    Text(
                                        text = categoryName.uppercase(),
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        letterSpacing = 1.sp,
                                        color = GoldDark,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                Text(
                                    text = product.name,
                                    style = MaterialTheme.typography.titleMedium.copy(
                                        fontWeight = FontWeight.Bold,
                                        fontFamily = FontFamily.Serif
                                    ),
                                    color = InkText,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = product.description,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MutedText,
                                    maxLines = 2,
                                    minLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )

                                Spacer(modifier = Modifier.height(6.dp))

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = "Toca para ver detalle",
                                        fontSize = 11.sp,
                                        color = MutedText
                                    )

                                    var pressedAdd by remember { mutableStateOf(false) }
                                    val buttonScale by animateFloatAsState(
                                        targetValue = if (pressedAdd) 0.94f else 1f,
                                        animationSpec = spring(),
                                        label = "carousel_btn_scale"
                                    )

                                    Button(
                                        onClick = {
                                            pressedAdd = true
                                            onAddToCart(product)
                                            pressedAdd = false
                                        },
                                        enabled = !isOut,
                                        colors = ButtonDefaults.buttonColors(
                                            containerColor = EmeraldPrimary,
                                            contentColor = Color.White
                                        ),
                                        shape = RoundedCornerShape(999.dp),
                                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                                        modifier = Modifier
                                            .graphicsLayer {
                                                scaleX = buttonScale
                                                scaleY = buttonScale
                                            }
                                            .minimumInteractiveComponentSize()
                                            .height(36.dp)
                                            .testTag("carousel_add_button_${product.id}")
                                    ) {
                                        if (!isOut) {
                                            Icon(
                                                imageVector = Icons.Default.Add,
                                                contentDescription = "Agregar ${product.name}",
                                                modifier = Modifier.size(15.dp)
                                            )
                                            Spacer(modifier = Modifier.width(4.dp))
                                        }
                                        Text(
                                            text = if (isOut) "Agotado" else "Agregar",
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                // Animated Pagination Dots + Counter
                if (dishes.size > 1) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        dishes.forEachIndexed { index, _ ->
                            val selected = pagerState.currentPage == index
                            val dotWidth by animateDpAsState(
                                targetValue = if (selected) 24.dp else 7.dp,
                                animationSpec = spring(),
                                label = "dot_width"
                            )
                            Box(
                                modifier = Modifier
                                    .padding(horizontal = 3.dp)
                                    .height(7.dp)
                                    .width(dotWidth)
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(
                                        if (selected) Color.White else Color.White.copy(alpha = 0.35f)
                                    )
                                    .clickable {
                                        coroutineScope.launch {
                                            pagerState.animateScrollToPage(index)
                                        }
                                    }
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun DishShowcaseCarousel(
    dishes: List<Product>,
    categoryMap: Map<String, String>,
    currency: String,
    onAddToCart: (Product) -> Unit,
    onClickDetail: (Product) -> Unit,
    modifier: Modifier = Modifier,
    title: String = "Vitrina de platos",
    eyebrow: String = "EN MOVIMIENTO",
    isLoading: Boolean = false
) {
    DishCarousel(
        dishes = dishes,
        categoryMap = categoryMap,
        currency = currency,
        onAddToCart = onAddToCart,
        onClickDetail = onClickDetail,
        modifier = modifier,
        title = title,
        eyebrow = eyebrow,
        isLoading = isLoading
    )
}

@Composable
private fun DishCarouselLoadingPlaceholder(
    modifier: Modifier = Modifier,
    title: String,
    eyebrow: String
) {
    Card(
        modifier = modifier
            .fillMaxWidth()
            .testTag("dish_carousel_loading"),
        shape = RoundedCornerShape(22.dp),
        colors = CardDefaults.cardColors(containerColor = EmeraldPrimary),
        elevation = CardDefaults.cardElevation(defaultElevation = 4.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = eyebrow,
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 1.4.sp,
                color = Color.White
            )
            Text(
                text = title,
                style = MaterialTheme.typography.titleLarge.copy(
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Serif
                ),
                color = Color.White
            )
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(210.dp)
                    .clip(RoundedCornerShape(18.dp))
                    .background(Color.White.copy(alpha = 0.14f)),
                contentAlignment = Alignment.Center
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    CircularProgressIndicator(
                        color = Color.White,
                        modifier = Modifier.size(28.dp),
                        strokeWidth = 2.5.dp
                    )
                    Text(
                        text = "Cargando imágenes desde Firestore...",
                        color = Color(0xFFFFEDD5),
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium
                    )
                }
            }
        }
    }
}

