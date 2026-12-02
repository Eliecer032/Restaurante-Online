package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ExitToApp
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import coil.Coil
import coil.ImageLoader
import com.example.data.models.Category
import com.example.data.models.DailyMenu
import com.example.data.models.Order
import com.example.data.models.OrderStatus
import com.example.data.models.OrderStatusChange
import com.example.data.models.Product
import com.example.ui.components.CartBottomAppBar
import com.example.ui.components.RestaurantLogoBadge
import com.example.ui.screens.admin.*
import com.example.ui.screens.client.*
import com.example.ui.theme.*
import com.example.ui.viewmodels.AdminSection
import com.example.ui.viewmodels.MenuViewModel
import com.example.ui.viewmodels.RestaurantViewModel
import com.example.util.DataUriCoilMapper
import com.example.util.RestaurantScheduleHelper
import com.example.util.SoundHelper
import com.example.util.WhatsAppHelper
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.merge
import kotlinx.coroutines.launch

enum class MainTab(val title: String) {
    HOME("Inicio"),
    MENU("Carta"),
    DAILY_MENU("Menú día"),
    ORDER_STATUS("Mi pedido"),
    ADMIN("Admin")
}

class MainActivity : ComponentActivity() {

    private val viewModel: RestaurantViewModel by viewModels()

    @OptIn(ExperimentalMaterial3Api::class)
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        Coil.setImageLoader {
            ImageLoader.Builder(applicationContext)
                .components {
                    add(DataUriCoilMapper())
                }
                .crossfade(true)
                .build()
        }

        setContent {
            MyApplicationTheme {
                val snackbarHostState = remember { SnackbarHostState() }
                val menuViewModel: MenuViewModel = viewModel(
                    factory = MenuViewModel.provideFactory(applicationContext)
                )

                // State collections
                val settings by viewModel.settings.collectAsStateWithLifecycle()
                val categories by viewModel.categories.collectAsStateWithLifecycle()
                val menuFilteredProducts by menuViewModel.filteredProducts.collectAsStateWithLifecycle()
                val menuUiState by menuViewModel.uiState.collectAsStateWithLifecycle()
                val menuSelectedCategoryId by menuViewModel.selectedCategoryId.collectAsStateWithLifecycle()
                val menuSearchQuery by menuViewModel.searchQuery.collectAsStateWithLifecycle()
                val homeFilteredProducts by viewModel.homeFilteredProducts.collectAsStateWithLifecycle()
                val allProducts by viewModel.products.collectAsStateWithLifecycle()
                val dailyMenus by viewModel.dailyMenus.collectAsStateWithLifecycle()
                val orders by viewModel.orders.collectAsStateWithLifecycle()
                val syncState by viewModel.syncState.collectAsStateWithLifecycle()
                val cartState by menuViewModel.cartState.collectAsStateWithLifecycle()
                val cart = cartState.items
                val homeSelectedCategoryId by viewModel.homeSelectedCategoryId.collectAsStateWithLifecycle()
                val isAdmin by viewModel.isAdmin.collectAsStateWithLifecycle()
                val adminSection by viewModel.adminSection.collectAsStateWithLifecycle()
                val soundEnabled by viewModel.soundEnabled.collectAsStateWithLifecycle()
                val autoRefreshOrdersEnabled by viewModel.autoRefreshOrdersEnabled.collectAsStateWithLifecycle()
                val isRefreshingOrders by viewModel.isRefreshingOrders.collectAsStateWithLifecycle()
                val lastOrdersSyncedAt by viewModel.lastOrdersSyncedAt.collectAsStateWithLifecycle()
                val secondsUntilOrdersRefresh by viewModel.secondsUntilOrdersRefresh.collectAsStateWithLifecycle()
                val incomingOrderAlerts by viewModel.incomingOrderAlerts.collectAsStateWithLifecycle()
                val trackedCustomerOrderIds by viewModel.trackedCustomerOrderIds.collectAsStateWithLifecycle()

                var currentTab by remember { mutableStateOf(MainTab.HOME) }
                var selectedCustomerOrderId by remember { mutableStateOf<String?>(null) }
                val activeTrackedOrders = remember(orders, trackedCustomerOrderIds) {
                    val trackedSet = trackedCustomerOrderIds.toSet()
                    orders.filter { trackedSet.contains(it.id) && isActiveClientOrder(it.status) }
                        .sortedByDescending { it.createdAt }
                }

                // Dialog states
                var selectedDishForDetail by remember { mutableStateOf<Product?>(null) }
                var showCartSheet by remember { mutableStateOf(false) }
                var showCheckoutDialog by remember { mutableStateOf(false) }
                var showAdminPinDialog by remember { mutableStateOf(false) }

                // Admin specific dialogs
                var selectedOrderForDetail by remember { mutableStateOf<Order?>(null) }
                var selectedOrderForTicket by remember { mutableStateOf<Order?>(null) }
                var productToEdit by remember { mutableStateOf<Product?>(null) }
                var showProductEditDialog by remember { mutableStateOf(false) }
                var dailyMenuToEdit by remember { mutableStateOf<DailyMenu?>(null) }
                var showDailyMenuEditDialog by remember { mutableStateOf(false) }

                val coroutineScope = rememberCoroutineScope()
                val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

                // Toast/Snackbar listener
                LaunchedEffect(Unit) {
                    merge(viewModel.toastEvent, menuViewModel.toastEvent).collectLatest { message ->
                        snackbarHostState.showSnackbar(
                            message = message,
                            duration = SnackbarDuration.Short
                        )
                    }
                }

                // Handle system back navigation
                BackHandler(enabled = isAdmin || currentTab != MainTab.HOME || showCartSheet) {
                    when {
                        showCartSheet -> showCartSheet = false
                        isAdmin -> viewModel.logoutAdmin()
                        currentTab != MainTab.HOME -> currentTab = MainTab.HOME
                    }
                }

                val totalCartItems = cartState.itemCount
                val appBarContext = LocalContext.current
                val hasCallPhone = WhatsAppHelper.cleanDialPhone(settings.phone).isNotBlank()
                var currentTimeMillis by remember { mutableLongStateOf(System.currentTimeMillis()) }
                LaunchedEffect(Unit) {
                    while (true) {
                        delay(30_000L)
                        currentTimeMillis = System.currentTimeMillis()
                    }
                }
                val openStatus = remember(settings.weeklySchedule, currentTimeMillis) {
                    RestaurantScheduleHelper.getOpenStatus(settings, currentTimeMillis)
                }

                Scaffold(
                    modifier = Modifier.fillMaxSize(),
                    snackbarHost = { SnackbarHost(snackbarHostState) },
                    topBar = {
                        TopAppBar(
                            title = {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.clickable {
                                        if (isAdmin) viewModel.logoutAdmin()
                                        currentTab = MainTab.HOME
                                    }
                                ) {
                                    RestaurantLogoBadge(
                                        logoUrl = settings.logo,
                                        restaurantName = settings.name
                                    )
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Column(modifier = Modifier.weight(1f, fill = false)) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                                        ) {
                                            Text(
                                                text = settings.name,
                                                style = MaterialTheme.typography.titleMedium.copy(
                                                    fontWeight = FontWeight.Bold,
                                                    fontFamily = FontFamily.Serif
                                                ),
                                                color = InkText,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                                modifier = Modifier.weight(1f, fill = false)
                                            )
                                            ScheduleOpenStatusPill(
                                                isOpen = openStatus.isOpen,
                                                label = openStatus.badgeLabel,
                                                modifier = Modifier.testTag("topbar_open_status_badge")
                                            )
                                        }
                                        Text(
                                            text = if (isAdmin) "PANEL DE CONTROL" else settings.tagline.uppercase(),
                                            fontSize = 9.sp,
                                            letterSpacing = 1.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = if (isAdmin) GoldDark else MutedText,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                }
                            },
                            actions = {
                                if (hasCallPhone) {
                                    OutlinedButton(
                                        onClick = { WhatsAppHelper.dialPhone(appBarContext, settings.phone) },
                                        shape = RoundedCornerShape(999.dp),
                                        border = BorderStroke(1.dp, EmeraldPrimary.copy(alpha = 0.35f)),
                                        colors = ButtonDefaults.outlinedButtonColors(
                                            containerColor = Color.White,
                                            contentColor = EmeraldPrimary
                                        ),
                                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                        modifier = Modifier
                                            .minimumInteractiveComponentSize()
                                            .heightIn(min = 36.dp)
                                            .padding(end = 4.dp)
                                            .testTag("topbar_call_button")
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.Phone,
                                            contentDescription = "Llamar al restaurante",
                                            modifier = Modifier.size(15.dp)
                                        )
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text(
                                            text = "Llamar al restaurante",
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                }
                                if (isAdmin) {
                                    IconButton(
                                        onClick = { viewModel.logoutAdmin() },
                                        modifier = Modifier.testTag("admin_logout_button")
                                    ) {
                                        Icon(
                                            imageVector = Icons.AutoMirrored.Filled.ExitToApp,
                                            contentDescription = "Salir de administración",
                                            tint = DangerRed
                                        )
                                    }
                                } else {
                                    BadgedBox(
                                        badge = {
                                            if (totalCartItems > 0) {
                                                Badge(
                                                    containerColor = EmeraldPrimary,
                                                    contentColor = Color.White
                                                ) {
                                                    Text(
                                                        text = "$totalCartItems",
                                                        fontWeight = FontWeight.Bold,
                                                        fontSize = 11.sp
                                                    )
                                                }
                                            }
                                        },
                                        modifier = Modifier.padding(end = 8.dp)
                                    ) {
                                        IconButton(
                                            onClick = { showCartSheet = true },
                                            modifier = Modifier.testTag("topbar_cart_button")
                                        ) {
                                            Icon(
                                                imageVector = Icons.Default.ShoppingCart,
                                                contentDescription = "Carrito de compras",
                                                tint = EmeraldPrimary
                                            )
                                        }
                                    }
                                }
                            },
                            colors = TopAppBarDefaults.topAppBarColors(
                                containerColor = CreamBackground,
                                titleContentColor = InkText
                            )
                        )
                    },
                    bottomBar = {
                        Column(modifier = Modifier.fillMaxWidth()) {
                            AnimatedVisibility(visible = !isAdmin && currentTab != MainTab.ADMIN) {
                                CartBottomAppBar(
                                    itemCount = totalCartItems,
                                    totalAmount = cartState.totalAmount,
                                    currency = settings.currency,
                                    onOpenCart = { showCartSheet = true },
                                    onCheckout = { showCheckoutDialog = true },
                                    windowInsets = WindowInsets(0, 0, 0, 0)
                                )
                            }
                            NavigationBar(
                                containerColor = CreamSurface,
                                tonalElevation = 8.dp
                            ) {
                                NavigationBarItem(
                                    selected = currentTab == MainTab.HOME && !isAdmin,
                                    onClick = {
                                        if (isAdmin) viewModel.logoutAdmin()
                                        currentTab = MainTab.HOME
                                    },
                                    icon = { Icon(Icons.Default.Home, contentDescription = "Inicio") },
                                    label = { Text(MainTab.HOME.title, fontSize = 11.sp) },
                                    colors = NavigationBarItemDefaults.colors(
                                        selectedIconColor = EmeraldPrimary,
                                        selectedTextColor = EmeraldPrimary,
                                        indicatorColor = GoldAccent.copy(alpha = 0.22f),
                                        unselectedIconColor = MutedText,
                                        unselectedTextColor = MutedText
                                    ),
                                    modifier = Modifier.testTag("tab_home")
                                )

                                NavigationBarItem(
                                    selected = currentTab == MainTab.MENU && !isAdmin,
                                    onClick = {
                                        if (isAdmin) viewModel.logoutAdmin()
                                        currentTab = MainTab.MENU
                                    },
                                    icon = { Icon(Icons.Default.RestaurantMenu, contentDescription = "Carta") },
                                    label = { Text(MainTab.MENU.title, fontSize = 11.sp) },
                                    colors = NavigationBarItemDefaults.colors(
                                        selectedIconColor = EmeraldPrimary,
                                        selectedTextColor = EmeraldPrimary,
                                        indicatorColor = GoldAccent.copy(alpha = 0.22f),
                                        unselectedIconColor = MutedText,
                                        unselectedTextColor = MutedText
                                    ),
                                    modifier = Modifier.testTag("tab_menu")
                                )

                                NavigationBarItem(
                                    selected = currentTab == MainTab.DAILY_MENU && !isAdmin,
                                    onClick = {
                                        if (isAdmin) viewModel.logoutAdmin()
                                        currentTab = MainTab.DAILY_MENU
                                    },
                                    icon = { Icon(Icons.Default.CalendarToday, contentDescription = "Menú del día") },
                                    label = { Text(MainTab.DAILY_MENU.title, fontSize = 10.sp, maxLines = 1) },
                                    colors = NavigationBarItemDefaults.colors(
                                        selectedIconColor = EmeraldPrimary,
                                        selectedTextColor = EmeraldPrimary,
                                        indicatorColor = GoldAccent.copy(alpha = 0.22f),
                                        unselectedIconColor = MutedText,
                                        unselectedTextColor = MutedText
                                    ),
                                    modifier = Modifier.testTag("tab_daily_menu")
                                )

                                NavigationBarItem(
                                    selected = currentTab == MainTab.ORDER_STATUS && !isAdmin,
                                    onClick = {
                                        if (isAdmin) viewModel.logoutAdmin()
                                        currentTab = MainTab.ORDER_STATUS
                                    },
                                    icon = {
                                        BadgedBox(
                                            badge = {
                                                if (activeTrackedOrders.isNotEmpty()) {
                                                    Badge(containerColor = EmeraldPrimary, contentColor = Color.White) {
                                                        Text("${activeTrackedOrders.size}")
                                                    }
                                                }
                                            }
                                        ) {
                                            Icon(Icons.Default.ReceiptLong, contentDescription = "Estado de mi pedido")
                                        }
                                    },
                                    label = { Text(MainTab.ORDER_STATUS.title, fontSize = 10.sp, maxLines = 1) },
                                    colors = NavigationBarItemDefaults.colors(
                                        selectedIconColor = EmeraldPrimary,
                                        selectedTextColor = EmeraldPrimary,
                                        indicatorColor = GoldAccent.copy(alpha = 0.22f),
                                        unselectedIconColor = MutedText,
                                        unselectedTextColor = MutedText
                                    ),
                                    modifier = Modifier.testTag("tab_order_status")
                                )

                                NavigationBarItem(
                                    selected = isAdmin || currentTab == MainTab.ADMIN,
                                    onClick = {
                                        if (!isAdmin) {
                                            showAdminPinDialog = true
                                        } else {
                                            currentTab = MainTab.ADMIN
                                        }
                                    },
                                    icon = {
                                        BadgedBox(
                                            badge = {
                                                val pendingCount = orders.count { it.status == OrderStatus.PENDIENTE }
                                                if (pendingCount > 0) {
                                                    Badge(containerColor = DangerRed, contentColor = Color.White) {
                                                        Text("$pendingCount")
                                                    }
                                                }
                                            }
                                        ) {
                                            Icon(Icons.Default.AdminPanelSettings, contentDescription = "Administración")
                                        }
                                    },
                                    label = { Text(MainTab.ADMIN.title, fontSize = 11.sp) },
                                    colors = NavigationBarItemDefaults.colors(
                                        selectedIconColor = EmeraldPrimary,
                                        selectedTextColor = EmeraldPrimary,
                                        indicatorColor = GoldAccent.copy(alpha = 0.22f),
                                        unselectedIconColor = MutedText,
                                        unselectedTextColor = MutedText
                                    ),
                                    modifier = Modifier.testTag("tab_admin")
                                )
                            }
                        }
                    }
                ) { innerPadding ->
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(innerPadding)
                            .background(CreamBackground)
                    ) {
                        if (isAdmin) {
                            // Admin Management View
                            Column(modifier = Modifier.fillMaxSize()) {
                                // Admin Horizontal Subtabs
                                ScrollableTabRow(
                                    selectedTabIndex = adminSection.ordinal,
                                    containerColor = CreamSurface,
                                    contentColor = EmeraldPrimary,
                                    edgePadding = 12.dp
                                ) {
                                    AdminSection.entries.forEach { section ->
                                        Tab(
                                            selected = adminSection == section,
                                            onClick = { viewModel.setAdminSection(section) },
                                            text = {
                                                val badgeSuffix = if (section == AdminSection.ORDERS && incomingOrderAlerts.isNotEmpty()) {
                                                    " (+${incomingOrderAlerts.size})"
                                                } else ""
                                                Text(
                                                    text = "${section.title}$badgeSuffix",
                                                    fontWeight = if (adminSection == section) FontWeight.Bold else FontWeight.Normal,
                                                    fontSize = 12.sp
                                                )
                                            },
                                            modifier = Modifier.testTag("admin_subtab_${section.name.lowercase()}")
                                        )
                                    }
                                }

                                AnimatedVisibility(
                                    visible = incomingOrderAlerts.isNotEmpty(),
                                    enter = fadeIn() + expandVertically(),
                                    exit = fadeOut() + shrinkVertically()
                                ) {
                                    incomingOrderAlerts.firstOrNull()?.let { alertOrder ->
                                        AdminIncomingOrderBanner(
                                            alertOrder = alertOrder,
                                            totalAlerts = incomingOrderAlerts.size,
                                            currency = settings.currency,
                                            onView = {
                                                viewModel.setAdminSection(AdminSection.ORDERS)
                                                selectedOrderForDetail = alertOrder
                                                viewModel.dismissIncomingOrderAlert(alertOrder.id)
                                            },
                                            onConfirm = {
                                                viewModel.updateOrderStatus(alertOrder.id, OrderStatus.CONFIRMADO)
                                                viewModel.dismissIncomingOrderAlert(alertOrder.id)
                                            },
                                            onDismiss = {
                                                viewModel.dismissIncomingOrderAlert(alertOrder.id)
                                            }
                                        )
                                    }
                                }

                                when (adminSection) {
                                    AdminSection.DASHBOARD -> {
                                        AdminDashboardScreen(
                                            orders = orders,
                                            products = allProducts,
                                            currency = settings.currency,
                                            onSimulateOrder = { viewModel.simulateTestOrder() },
                                            onClickOrder = { selectedOrderForDetail = it }
                                        )
                                    }
                                    AdminSection.NOTIFICATIONS -> {
                                        AdminNotificationsScreen(
                                            orders = orders,
                                            soundEnabled = soundEnabled,
                                            onToggleSound = { viewModel.toggleSound() },
                                            onTestSound = {
                                                SoundHelper.playOrderBeep()
                                                SoundHelper.vibrate(this@MainActivity)
                                            },
                                            onSimulateOrder = { viewModel.simulateTestOrder() },
                                            onSelectOrder = { selectedOrderForDetail = it },
                                            onQuickConfirm = {
                                                viewModel.updateOrderStatus(it.id, OrderStatus.CONFIRMADO)
                                            }
                                        )
                                    }
                                    AdminSection.ORDERS -> {
                                        AdminOrdersScreen(
                                            orders = orders,
                                            currency = settings.currency,
                                            tableCount = settings.tableCount,
                                            onStatusChange = { id, st -> viewModel.updateOrderStatus(id, st) },
                                            onClickOrder = { selectedOrderForDetail = it },
                                            onPrintOrder = { selectedOrderForTicket = it },
                                            autoRefreshEnabled = autoRefreshOrdersEnabled,
                                            isRefreshingOrders = isRefreshingOrders,
                                            secondsUntilRefresh = secondsUntilOrdersRefresh,
                                            lastOrdersSyncedAt = lastOrdersSyncedAt,
                                            hasSyncError = syncState.errorMessage != null,
                                            onToggleAutoRefresh = { viewModel.toggleAutoRefreshOrders() },
                                            onManualRefresh = { viewModel.refreshOrdersNow(manual = true) }
                                        )
                                    }
                                    AdminSection.TABLES -> {
                                        AdminTablesScreen(
                                            orders = orders,
                                            tableCount = settings.tableCount,
                                            currency = settings.currency,
                                            onClickOrder = { selectedOrderForDetail = it },
                                            onConfigureTables = { viewModel.setAdminSection(AdminSection.SETTINGS) }
                                        )
                                    }
                                    AdminSection.PRODUCTS -> {
                                        AdminProductsScreen(
                                            products = allProducts,
                                            categories = categories,
                                            currency = settings.currency,
                                            onAddProduct = {
                                                productToEdit = null
                                                showProductEditDialog = true
                                            },
                                            onEditProduct = {
                                                productToEdit = it
                                                showProductEditDialog = true
                                            },
                                            onToggleActive = { viewModel.toggleProductActive(it) },
                                            onToggleFeatured = { viewModel.toggleProductFeatured(it) },
                                            onDeleteProduct = { viewModel.deleteProduct(it) }
                                        )
                                    }
                                    AdminSection.CATEGORIES -> {
                                        AdminCategoriesScreen(
                                            categories = categories,
                                            onAddCategory = { catName ->
                                                val newId = "cat_${System.currentTimeMillis()}"
                                                viewModel.saveCategory(Category(id = newId, name = catName, order = categories.size))
                                            },
                                            onDeleteCategory = { catId ->
                                                viewModel.deleteCategory(catId)
                                            }
                                        )
                                    }
                                    AdminSection.MENUS -> {
                                        AdminDailyMenuScreen(
                                            menus = dailyMenus,
                                            currency = settings.currency,
                                            onAddMenu = {
                                                dailyMenuToEdit = null
                                                showDailyMenuEditDialog = true
                                            },
                                            onEditMenu = { menu ->
                                                dailyMenuToEdit = menu
                                                showDailyMenuEditDialog = true
                                            },
                                            onDeleteMenu = { menuId ->
                                                viewModel.deleteDailyMenu(menuId)
                                            }
                                        )
                                    }
                                    AdminSection.SCHEDULE -> {
                                        AdminScheduleScreen(
                                            settings = settings,
                                            onSaveSettings = { viewModel.saveSettings(it) }
                                        )
                                    }
                                    AdminSection.SETTINGS -> {
                                        AdminSettingsScreen(
                                            settings = settings,
                                            onSaveSettings = { viewModel.saveSettings(it) }
                                        )
                                    }
                                }
                            }
                        } else {
                            // Client Customer Navigation
                            when (currentTab) {
                                MainTab.HOME -> {
                                    HomeScreen(
                                        settings = settings,
                                        products = homeFilteredProducts,
                                        featuredProducts = allProducts.filter { it.featured && it.active },
                                        categories = categories,
                                        selectedCategoryId = homeSelectedCategoryId,
                                        dailyMenus = dailyMenus,
                                        syncState = syncState,
                                        onSelectCategory = { viewModel.setHomeSelectedCategory(it) },
                                        onRefresh = { viewModel.refreshFromFirestore() },
                                        onAddToCart = { menuViewModel.addToCart(it) },
                                        onClickProduct = { selectedDishForDetail = it },
                                        onNavigateToMenu = { currentTab = MainTab.MENU },
                                        onOrderDailyMenu = { menu ->
                                            val msg = WhatsAppHelper.buildDailyMenuMessage(menu, settings.currency)
                                            WhatsAppHelper.openWhatsApp(this@MainActivity, settings.whatsapp, msg)
                                        },
                                        activeCustomerOrder = activeTrackedOrders.firstOrNull(),
                                        onViewOrderStatus = { order ->
                                            selectedCustomerOrderId = order.id
                                            currentTab = MainTab.ORDER_STATUS
                                        }
                                    )
                                }
                                MainTab.MENU -> {
                                    MenuScreen(
                                        products = menuFilteredProducts,
                                        categories = categories,
                                        selectedCategoryId = menuSelectedCategoryId,
                                        searchQuery = menuSearchQuery,
                                        currency = settings.currency,
                                        uiState = menuUiState,
                                        onCategorySelected = { menuViewModel.setSelectedCategory(it) },
                                        onSearchQueryChanged = { menuViewModel.setSearchQuery(it) },
                                        onRetry = { menuViewModel.retry() },
                                        onAddToCart = { menuViewModel.addToCart(it) },
                                        onClickProduct = { selectedDishForDetail = it }
                                    )
                                }
                                MainTab.DAILY_MENU -> {
                                    DailyMenuScreen(
                                        dailyMenus = dailyMenus,
                                        currency = settings.currency,
                                        onOrderWhatsApp = { menu ->
                                            val msg = WhatsAppHelper.buildDailyMenuMessage(menu, settings.currency)
                                            WhatsAppHelper.openWhatsApp(this@MainActivity, settings.whatsapp, msg)
                                        }
                                    )
                                }
                                MainTab.ORDER_STATUS -> {
                                    ClientOrderStatusScreen(
                                        orders = orders,
                                        trackedOrderIds = trackedCustomerOrderIds,
                                        selectedOrderId = selectedCustomerOrderId,
                                        settings = settings,
                                        onSelectOrder = { selectedCustomerOrderId = it },
                                        onRefresh = { viewModel.refreshOrdersNow(manual = true) }
                                    )
                                }
                                MainTab.ADMIN -> {
                                    LaunchedEffect(Unit) {
                                        if (!isAdmin) showAdminPinDialog = true
                                    }
                                }
                            }
                        }
                    }
                }

                // Client Dish Detail Modal
                selectedDishForDetail?.let { dish ->
                    DishDetailDialog(
                        product = dish,
                        currency = settings.currency,
                        onDismiss = { selectedDishForDetail = null },
                        onAddToCart = { prod, qty ->
                            menuViewModel.addToCart(prod, qty)
                        }
                    )
                }

                // Client Cart Bottom Sheet
                if (showCartSheet) {
                    CartBottomSheet(
                        sheetState = sheetState,
                        cartItems = cart,
                        deliveryCost = settings.deliveryCost,
                        currency = settings.currency,
                        onDismiss = { showCartSheet = false },
                        onUpdateQty = { id, delta -> menuViewModel.updateCartQuantity(id, delta) },
                        onRemoveItem = { id -> menuViewModel.removeFromCart(id) },
                        onCheckout = {
                            showCartSheet = false
                            showCheckoutDialog = true
                        }
                    )
                }

                // Client Checkout Dialog
                if (showCheckoutDialog) {
                    val context = LocalContext.current
                    CheckoutDialog(
                        cartItems = cart,
                        settings = settings,
                        orders = orders,
                        onDismiss = { showCheckoutDialog = false },
                        onSubmit = { name, phone, deliveryType, tableNumber, address, payment, notes ->
                            viewModel.checkoutOrder(
                                customer = name,
                                phone = phone,
                                deliveryType = deliveryType,
                                tableNumber = tableNumber,
                                address = address,
                                paymentMethod = payment,
                                notes = notes,
                                items = cart,
                                onOrderCreated = { createdOrder ->
                                    selectedCustomerOrderId = createdOrder.id
                                    currentTab = MainTab.ORDER_STATUS
                                    val msg = WhatsAppHelper.buildOrderMessage(createdOrder, settings.currency)
                                    WhatsAppHelper.openWhatsApp(context, settings.whatsapp, msg)
                                    menuViewModel.clearCart()
                                    showCheckoutDialog = false
                                }
                            )
                        }
                    )
                }

                // Admin PIN Gate Dialog
                if (showAdminPinDialog) {
                    AdminGateDialog(
                        restaurantName = settings.name,
                        onDismiss = {
                            showAdminPinDialog = false
                            if (!isAdmin) currentTab = MainTab.HOME
                        },
                        onLogin = { pin ->
                            val success = viewModel.loginAdmin(pin)
                            if (success) {
                                showAdminPinDialog = false
                                currentTab = MainTab.ADMIN
                            }
                            success
                        }
                    )
                }

                // Admin Order Detail Dialog
                selectedOrderForDetail?.let { order ->
                    val activeOrder = orders.find { it.id == order.id } ?: order
                    AdminOrderDetailDialog(
                        order = activeOrder,
                        currency = settings.currency,
                        settings = settings,
                        onDismiss = { selectedOrderForDetail = null },
                        onStatusChange = { newStatus ->
                            viewModel.updateOrderStatus(activeOrder.id, newStatus)
                            val updatedHistory = if (activeOrder.status != newStatus) {
                                activeOrder.effectiveStatusHistory() + OrderStatusChange(
                                    status = newStatus,
                                    changedAt = System.currentTimeMillis()
                                )
                            } else {
                                activeOrder.effectiveStatusHistory()
                            }
                            selectedOrderForDetail = activeOrder.copy(
                                status = newStatus,
                                statusHistory = updatedHistory
                            )
                        },
                        onDelete = {
                            viewModel.deleteOrder(activeOrder.id)
                            selectedOrderForDetail = null
                        },
                        onPrintTicket = {
                            selectedOrderForTicket = activeOrder
                        }
                    )
                }

                // Admin Order Ticket Preview & Print Dialog
                selectedOrderForTicket?.let { ticketOrder ->
                    OrderTicketPreviewDialog(
                        orders = orders.ifEmpty { listOf(ticketOrder) },
                        selectedOrder = ticketOrder,
                        settings = settings,
                        onSelectOrder = { selectedOrderForTicket = it },
                        onDismiss = { selectedOrderForTicket = null },
                        onNotify = { msg ->
                            coroutineScope.launch {
                                snackbarHostState.showSnackbar(msg, duration = SnackbarDuration.Short)
                            }
                        }
                    )
                }

                // Admin Product Edit / Create Dialog
                if (showProductEditDialog) {
                    ProductEditDialog(
                        initialProduct = productToEdit,
                        categories = categories,
                        onDismiss = { showProductEditDialog = false },
                        onSave = { savedProduct ->
                            viewModel.saveProduct(savedProduct)
                            showProductEditDialog = false
                        }
                    )
                }

                // Admin Daily Menu Edit / Create Dialog
                if (showDailyMenuEditDialog) {
                    DailyMenuEditDialog(
                        initialMenu = dailyMenuToEdit,
                        onDismiss = { showDailyMenuEditDialog = false },
                        onSave = { savedMenu ->
                            viewModel.saveDailyMenu(savedMenu)
                            showDailyMenuEditDialog = false
                        }
                    )
                }
            }
        }
    }
}

@Composable
fun AdminIncomingOrderBanner(
    alertOrder: Order,
    totalAlerts: Int,
    currency: String,
    onView: () -> Unit,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit
) {
    val serviceText = when (alertOrder.deliveryType) {
        "mesa" -> if ((alertOrder.tableNumber ?: 0) > 0) "Mesa #${alertOrder.tableNumber}" else "En mesa"
        "recoger" -> "Recoger"
        else -> "Domicilio"
    }
    Card(
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.5.dp, GoldAccent),
        colors = CardDefaults.cardColors(containerColor = Color(0xFFFFF7EF)),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 8.dp)
            .testTag("admin_firestore_alert_banner")
    ) {
        Column(
            modifier = Modifier.padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Box(
                        modifier = Modifier
                            .size(36.dp)
                            .clip(CircleShape)
                            .background(EmeraldPrimary),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.NotificationsActive,
                            contentDescription = "Nuevo pedido recibido",
                            tint = Color.White,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = if (totalAlerts > 1) {
                                "¡$totalAlerts nuevos pedidos desde Firestore!"
                            } else {
                                "¡Nuevo pedido recibido desde Firestore!"
                            },
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp,
                            color = EmeraldPrimary
                        )
                        Text(
                            text = "#${alertOrder.code} · ${alertOrder.customer} · $serviceText · ${WhatsAppHelper.formatMoney(alertOrder.total, currency)}",
                            fontSize = 12.sp,
                            color = InkText,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
                IconButton(
                    onClick = onDismiss,
                    modifier = Modifier.testTag("admin_alert_dismiss_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.Close,
                        contentDescription = "Descartar alerta",
                        tint = MutedText,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.End),
                verticalAlignment = Alignment.CenterVertically
            ) {
                OutlinedButton(
                    onClick = onView,
                    shape = RoundedCornerShape(999.dp),
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                    modifier = Modifier
                        .heightIn(min = 48.dp)
                        .testTag("admin_alert_view_button")
                ) {
                    Text("Ver pedido", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = EmeraldPrimary)
                }

                if (alertOrder.status == OrderStatus.PENDIENTE) {
                    Button(
                        onClick = onConfirm,
                        shape = RoundedCornerShape(999.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = EmeraldPrimary,
                            contentColor = Color.White
                        ),
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                        modifier = Modifier
                            .heightIn(min = 48.dp)
                            .testTag("admin_alert_confirm_button")
                    ) {
                        Icon(Icons.Default.Check, contentDescription = null, modifier = Modifier.size(14.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Confirmar", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}
