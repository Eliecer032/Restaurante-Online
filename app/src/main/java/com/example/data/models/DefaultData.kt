package com.example.data.models

import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

object DefaultData {
    val defaultCategories = listOf(
        Category(id = "cat_entradas", name = "Entradas", order = 1),
        Category(id = "cat_fuertes", name = "Platos fuertes", order = 2),
        Category(id = "cat_postres", name = "Postres", order = 3),
        Category(id = "cat_bebidas", name = "Bebidas", order = 4)
    )

    val defaultProducts = listOf(
        Product(
            id = "p1",
            name = "Bruschettas de la casa",
            categoryId = "cat_entradas",
            price = 14000.0,
            description = "Pan artesanal tostado con tomate fresco, albahaca y aceite de oliva.",
            ingredients = "Pan, tomate, albahaca, ajo, aceite de oliva.",
            image = "https://images.unsplash.com/photo-1541529086526-db283c563270?auto=format&fit=crop&w=800&q=70",
            active = true,
            featured = false
        ),
        Product(
            id = "p2",
            name = "Carpaccio de res",
            categoryId = "cat_entradas",
            price = 22000.0,
            description = "Finas láminas de res madurada con parmesano y rúgula.",
            ingredients = "Res, parmesano, rúgula, alcaparras, limón.",
            image = "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=70",
            active = true,
            featured = false
        ),
        Product(
            id = "p3",
            name = "Lomo al trapo",
            categoryId = "cat_fuertes",
            price = 42000.0,
            description = "Corte premium envuelto en tela y sellado a la brasa con papas rústicas.",
            ingredients = "Lomo de res, sal marina, especias de la casa, papas criollas.",
            image = "https://images.unsplash.com/photo-1600891964092-4316c288032e?auto=format&fit=crop&w=800&q=70",
            active = true,
            featured = true
        ),
        Product(
            id = "p4",
            name = "Pasta en salsa de la casa",
            categoryId = "cat_fuertes",
            price = 32000.0,
            description = "Pasta fresca al dente con salsa de tomate pomodoro y albahaca.",
            ingredients = "Pasta fresca, tomate pomodoro, cebolla, ajo, albahaca, parmesano.",
            image = "https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=800&q=70",
            active = true,
            featured = false
        ),
        Product(
            id = "p5",
            name = "Salmón a las finas hierbas",
            categoryId = "cat_fuertes",
            price = 46000.0,
            description = "Filete de salmón noruego a la plancha con mantequilla de hierbas aromáticas.",
            ingredients = "Salmón, mantequilla clarificada, eneldo, perejil, limón eureka.",
            image = "https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=800&q=70",
            active = true,
            featured = true
        ),
        Product(
            id = "p6",
            name = "Hamburguesa artesanal",
            categoryId = "cat_fuertes",
            price = 29000.0,
            description = "Carne 100% res madurada, queso cheddar fundido, tocineta crujiente y papas.",
            ingredients = "Carne de res, pan brioche artesanal, queso cheddar, tocineta ahumada, papas.",
            image = "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=70",
            active = true,
            featured = false
        ),
        Product(
            id = "p7",
            name = "Ensalada césar",
            categoryId = "cat_entradas",
            price = 24000.0,
            description = "Lechuga romana fresca, crutones de ajo, pollo a la plancha y aderezo césar.",
            ingredients = "Lechuga romana, pechuga de pollo, crutones, parmesano reggiano, aderezo césar.",
            image = "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=70",
            active = true,
            featured = false
        ),
        Product(
            id = "p8",
            name = "Volcán de chocolate",
            categoryId = "cat_postres",
            price = 15000.0,
            description = "Bizcocho tibio de chocolate fino con corazón líquido fundido y bola de helado de vainilla.",
            ingredients = "Chocolate 70% cacao, mantequilla, huevos, azúcar morena, helado artesanal.",
            image = "https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=800&q=70",
            active = true,
            featured = true
        ),
        Product(
            id = "p9",
            name = "Cheesecake de maracuyá",
            categoryId = "cat_postres",
            price = 16000.0,
            description = "Base crocante de galleta con suave crema de queso y coulis de maracuyá fresca.",
            ingredients = "Queso crema, galleta triturada, mantequilla, pulpa de maracuyá.",
            image = "https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=800&q=70",
            active = true,
            featured = false
        ),
        Product(
            id = "p10",
            name = "Limonada de hierbabuena",
            categoryId = "cat_bebidas",
            price = 9000.0,
            description = "Bebida refrescante frappé de limón criollo y hojas de hierbabuena recién cortada.",
            ingredients = "Limón, hojas de hierbabuena, azúcar de caña, agua purificada, hielo.",
            image = "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=70",
            active = true,
            featured = false
        ),
        Product(
            id = "p11",
            name = "Café de origen",
            categoryId = "cat_bebidas",
            price = 6000.0,
            description = "Café especial colombiano de alta montaña, tostado medio artesanal.",
            ingredients = "Café arábica de origen 100% colombiano de altura.",
            image = "https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=800&q=70",
            active = true,
            featured = false
        )
    )

    fun getTodayString(): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd", Locale.getDefault())
        return sdf.format(Date())
    }

    val defaultDailyMenus = listOf(
        DailyMenu(
            id = "m1",
            date = getTodayString(),
            name = "Almuerzo Especial Ejecutivo",
            image = "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=800&q=70",
            sopa = "Sopa de costilla y papa criolla",
            principio = "Arroz blanco aromatizado con ajo",
            proteina = "Pollo campesino guisado en salsa criolla",
            acompanamientos = "Plátano maduro al horno y papas doradas",
            ensalada = "Ensalada verde con vinagreta de maracuyá",
            bebida = "Limonada natural campesina",
            price = 18000.0,
            available = true
        )
    )

    val defaultOrders = listOf(
        Order(
            id = "o_sample_1",
            code = "0001",
            customer = "Carlos Mendoza",
            phone = "3104567890",
            deliveryType = "domicilio",
            address = "Carrera 7 #72-41, Apto 502",
            paymentMethod = "Nequi",
            notes = "Sin cebolla en la ensalada, salsa aparte",
            items = listOf(
                OrderItem(id = "p3", name = "Lomo al trapo", price = 42000.0, quantity = 1),
                OrderItem(id = "p10", name = "Limonada de hierbabuena", price = 9000.0, quantity = 2)
            ),
            subtotal = 60000.0,
            deliveryCost = 6000.0,
            total = 66000.0,
            status = OrderStatus.CONFIRMADO,
            createdAt = System.currentTimeMillis() - 3600000
        ),
        Order(
            id = "o_sample_2",
            code = "0002",
            customer = "Laura Gómez",
            phone = "3001239876",
            deliveryType = "recoger",
            address = "Recoge en el restaurante",
            paymentMethod = "Tarjeta débito/crédito",
            notes = "Cubiertos ecológicos por favor",
            items = listOf(
                OrderItem(id = "p5", name = "Salmón a las finas hierbas", price = 46000.0, quantity = 1),
                OrderItem(id = "p8", name = "Volcán de chocolate", price = 15000.0, quantity = 1)
            ),
            subtotal = 61000.0,
            deliveryCost = 0.0,
            total = 61000.0,
            status = OrderStatus.PENDIENTE,
            createdAt = System.currentTimeMillis() - 900000
        )
    )
}
