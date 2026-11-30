package com.example.util

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import com.example.data.models.DailyMenu
import com.example.data.models.Order
import com.example.data.models.RestaurantSettings
import java.net.URLEncoder
import java.text.NumberFormat
import java.util.Locale

object WhatsAppHelper {

    fun formatMoney(amount: Double, currency: String = "$"): String {
        val format = NumberFormat.getInstance(Locale("es", "CO"))
        return "$currency ${format.format(amount.toLong())}"
    }

    fun cleanPhone(phone: String): String {
        return phone.replace("[^0-9]".toRegex(), "")
    }

    fun cleanDialPhone(phone: String): String {
        val trimmed = phone.trim()
        val hasPlus = trimmed.startsWith("+")
        val digits = cleanPhone(trimmed)
        if (digits.isBlank()) return ""
        return if (hasPlus) "+$digits" else digits
    }

    fun buildDialIntent(phone: String): Intent? {
        val dialNumber = cleanDialPhone(phone)
        if (dialNumber.isBlank()) return null
        return Intent(Intent.ACTION_DIAL, Uri.parse("tel:$dialNumber")).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
    }

    fun dialPhone(context: Context, phone: String) {
        val intent = buildDialIntent(phone)
        if (intent == null) {
            Toast.makeText(context, "Número de teléfono no configurado", Toast.LENGTH_SHORT).show()
            return
        }
        try {
            context.startActivity(intent)
        } catch (_: Exception) {
            copyToClipboard(context, cleanDialPhone(phone))
            Toast.makeText(context, "Teléfono copiado al portapapeles", Toast.LENGTH_LONG).show()
        }
    }

    fun buildOrderMessage(order: Order, currency: String = "$"): String {
        val sb = StringBuilder()
        sb.append("*NUEVO PEDIDO #${order.code}*\n")
        sb.append("👤 Cliente: ${order.customer}\n")
        sb.append("📞 Teléfono: ${order.phone}\n")
        val deliveryLabel = when (order.deliveryType) {
            "domicilio" -> "Domicilio"
            "mesa" -> if ((order.tableNumber ?: 0) > 0) "En mesa (Mesa #${order.tableNumber})" else "En mesa"
            else -> "Recoger en el restaurante"
        }
        sb.append("🛵 Entrega: $deliveryLabel\n")
        if (order.deliveryType == "mesa" && (order.tableNumber ?: 0) > 0) {
            sb.append("🍽️ Mesa: #${order.tableNumber}\n")
        }
        if (order.deliveryType == "domicilio") {
            sb.append("📍 Dirección: ${order.address}\n")
        }
        sb.append("💳 Pago: ${order.paymentMethod}\n\n")

        sb.append("*Productos*\n")
        for (item in order.items) {
            sb.append("• ${item.quantity} x ${item.name} — ${formatMoney(item.price * item.quantity, currency)}\n")
        }
        sb.append("\nSubtotal: ${formatMoney(order.subtotal, currency)}\n")
        if (order.deliveryCost > 0) {
            sb.append("Domicilio: ${formatMoney(order.deliveryCost, currency)}\n")
        }
        sb.append("*TOTAL: ${formatMoney(order.total, currency)}*\n")

        if (order.notes.isNotBlank()) {
            sb.append("\n📝 Observaciones: ${order.notes}\n")
        }
        return sb.toString()
    }

    fun buildDailyMenuMessage(menu: DailyMenu, currency: String = "$"): String {
        val sb = StringBuilder()
        sb.append("Hola, quiero pedir el menú del día:\n\n")
        sb.append("*${menu.name}* (${menu.date})\n")
        if (menu.sopa.isNotBlank()) sb.append("Sopa: ${menu.sopa}\n")
        if (menu.principio.isNotBlank()) sb.append("Principio: ${menu.principio}\n")
        if (menu.proteina.isNotBlank()) sb.append("Proteína: ${menu.proteina}\n")
        if (menu.acompanamientos.isNotBlank()) sb.append("Acompañamientos: ${menu.acompanamientos}\n")
        if (menu.ensalada.isNotBlank()) sb.append("Ensalada: ${menu.ensalada}\n")
        if (menu.bebida.isNotBlank()) sb.append("Bebida: ${menu.bebida}\n")
        sb.append("\nPrecio: ${formatMoney(menu.price, currency)}\n\n")
        sb.append("¿Está disponible?")
        return sb.toString()
    }

    fun sendOrderWhatsApp(context: Context, order: Order, settings: RestaurantSettings) {
        val msg = buildOrderMessage(order, settings.currency)
        val phone = cleanPhone(settings.whatsapp)
        openWhatsApp(context, phone, msg)
    }

    fun sendDailyMenuWhatsApp(context: Context, menu: DailyMenu, settings: RestaurantSettings) {
        val msg = buildDailyMenuMessage(menu, settings.currency)
        val phone = cleanPhone(settings.whatsapp)
        openWhatsApp(context, phone, msg)
    }

    fun openGeneralWhatsApp(context: Context, settings: RestaurantSettings) {
        val phone = cleanPhone(settings.whatsapp)
        val msg = "Hola, me gustaría hacer una consulta o pedido 🍽️"
        openWhatsApp(context, phone, msg)
    }

    fun openWhatsApp(context: Context, phone: String, message: String) {
        try {
            val encodedMsg = URLEncoder.encode(message, "UTF-8")
            val url = if (phone.isNotBlank()) {
                "https://api.whatsapp.com/send?phone=$phone&text=$encodedMsg"
            } else {
                "https://api.whatsapp.com/send?text=$encodedMsg"
            }
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            context.startActivity(intent)
        } catch (_: Exception) {
            // Fallback: copy to clipboard
            copyToClipboard(context, message)
            Toast.makeText(context, "Mensaje copiado al portapapeles", Toast.LENGTH_LONG).show()
        }
    }

    fun copyToClipboard(context: Context, text: String) {
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        val clip = ClipData.newPlainText("Pedido Restaurante", text)
        clipboard.setPrimaryClip(clip)
    }
}
