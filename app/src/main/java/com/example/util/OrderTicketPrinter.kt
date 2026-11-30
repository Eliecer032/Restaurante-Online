package com.example.util

import android.content.Context
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import com.example.data.models.Order
import com.example.data.models.RestaurantSettings
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

object OrderTicketPrinter {

    private var activePrintWebView: WebView? = null

    fun formatDateTime(timestamp: Long): String {
        val sdf = SimpleDateFormat("dd/MM/yyyy HH:mm", Locale("es", "CO"))
        return sdf.format(Date(timestamp))
    }

    fun escapeHtml(raw: String): String {
        return buildString(raw.length) {
            for (ch in raw) {
                when (ch) {
                    '&' -> append("&amp;")
                    '<' -> append("&lt;")
                    '>' -> append("&gt;")
                    '"' -> append("&quot;")
                    '\'' -> append("&#39;")
                    else -> append(ch)
                }
            }
        }
    }

    fun buildPlainTextTicket(order: Order, settings: RestaurantSettings): String {
        val restaurantName = settings.name.trim().ifBlank { "Restaurante Online" }
        val separator = "----------------------------------------"
        return buildString {
            appendLine(restaurantName.uppercase(Locale.getDefault()))
            if (settings.address.isNotBlank()) appendLine(settings.address.trim())
            if (settings.phone.isNotBlank()) appendLine("Tel: ${settings.phone.trim()}")
            appendLine(separator)
            appendLine("TICKET PEDIDO #${order.code}")
            appendLine("Fecha: ${formatDateTime(order.createdAt)}")
            appendLine("Estado: ${order.status.label}")
            appendLine(separator)
            appendLine("Cliente: ${order.customer}")
            appendLine("Teléfono: ${order.phone}")
            val plainDeliveryLabel = when (order.deliveryType) {
                "domicilio" -> "Domicilio"
                "mesa" -> if ((order.tableNumber ?: 0) > 0) "En mesa (Mesa #${order.tableNumber})" else "En mesa"
                else -> "Recoger en restaurante"
            }
            appendLine("Entrega: $plainDeliveryLabel")
            if (order.deliveryType == "mesa" && (order.tableNumber ?: 0) > 0) {
                appendLine("Mesa: #${order.tableNumber}")
            }
            if (order.deliveryType == "domicilio" && order.address.isNotBlank()) {
                appendLine("Dirección: ${order.address}")
            }
            appendLine("Pago: ${order.paymentMethod}")
            if (order.notes.isNotBlank()) {
                appendLine("Notas: ${order.notes}")
            }
            appendLine(separator)
            appendLine("RESUMEN DE ARTÍCULOS")
            for (item in order.items) {
                val unit = WhatsAppHelper.formatMoney(item.price, settings.currency)
                val lineTotal = WhatsAppHelper.formatMoney(item.price * item.quantity, settings.currency)
                appendLine("${item.quantity}x ${item.name}")
                appendLine("   ${item.quantity} x $unit = $lineTotal")
            }
            appendLine(separator)
            appendLine("Subtotal: ${WhatsAppHelper.formatMoney(order.subtotal, settings.currency)}")
            if (order.deliveryCost > 0) {
                appendLine("Domicilio: ${WhatsAppHelper.formatMoney(order.deliveryCost, settings.currency)}")
            }
            appendLine("TOTAL: ${WhatsAppHelper.formatMoney(order.total, settings.currency)}")
            appendLine(separator)
            appendLine("¡Gracias por su pedido!")
        }
    }

    fun buildTicketHtml(order: Order, settings: RestaurantSettings): String {
        val restaurantName = escapeHtml(settings.name.trim().ifBlank { "Restaurante Online" })
        val taglineHtml = if (settings.tagline.isNotBlank()) {
            "<p class=\"meta\">${escapeHtml(settings.tagline)}</p>"
        } else ""
        val addressHtml = if (settings.address.isNotBlank()) {
            "<p class=\"meta\">${escapeHtml(settings.address)}</p>"
        } else ""
        val phoneHtml = if (settings.phone.isNotBlank()) {
            "<p class=\"meta\">Tel: ${escapeHtml(settings.phone)}</p>"
        } else ""

        val deliveryLabel = when (order.deliveryType) {
            "domicilio" -> "Domicilio"
            "mesa" -> if ((order.tableNumber ?: 0) > 0) "En mesa (Mesa #${order.tableNumber})" else "En mesa"
            else -> "Recoger en local"
        }
        val tableRow = if (order.deliveryType == "mesa" && (order.tableNumber ?: 0) > 0) {
            "<div class=\"row\"><span>Mesa:</span><span class=\"val\"><strong>Mesa #${order.tableNumber}</strong></span></div>"
        } else ""
        val deliveryAddrRow = if (order.deliveryType == "domicilio" && order.address.isNotBlank()) {
            "<div class=\"row\"><span>Dirección:</span><span class=\"val\">${escapeHtml(order.address)}</span></div>"
        } else ""
        val notesBlock = if (order.notes.isNotBlank()) {
            "<div class=\"notes\"><strong>Notas:</strong> ${escapeHtml(order.notes)}</div>"
        } else ""

        val itemsRows = order.items.joinToString("\n") { item ->
            val unit = escapeHtml(WhatsAppHelper.formatMoney(item.price, settings.currency))
            val total = escapeHtml(WhatsAppHelper.formatMoney(item.price * item.quantity, settings.currency))
            """
            <tr>
                <td class="qty">${item.quantity}x</td>
                <td>
                    <div>${escapeHtml(item.name)}</div>
                    <div class="unit">$unit c/u</div>
                </td>
                <td class="amt">$total</td>
            </tr>
            """.trimIndent()
        }

        val deliveryCostRow = if (order.deliveryCost > 0) {
            "<div class=\"row\"><span>Domicilio</span><span>${escapeHtml(WhatsAppHelper.formatMoney(order.deliveryCost, settings.currency))}</span></div>"
        } else ""

        return """
            <!DOCTYPE html>
            <html lang="es">
            <head>
                <meta charset="UTF-8" />
                <style>
                    @page { margin: 8mm; }
                    body {
                        font-family: 'Courier New', Courier, monospace;
                        color: #111815;
                        margin: 0 auto;
                        padding: 12px;
                        max-width: 340px;
                        font-size: 13px;
                        line-height: 1.4;
                    }
                    .header { text-align: center; }
                    .restaurant {
                        font-family: Georgia, serif;
                        font-size: 19px;
                        font-weight: bold;
                        color: #12362a;
                        margin: 0 0 4px 0;
                    }
                    .meta { margin: 0; font-size: 11px; color: #4f5954; }
                    .divider { border-top: 1px dashed #8a8375; margin: 10px 0; }
                    .row { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 3px; }
                    .val { text-align: right; }
                    .notes {
                        margin-top: 6px;
                        padding: 6px;
                        background: #f5f1e6;
                        border-radius: 4px;
                        font-size: 11px;
                    }
                    table { width: 100%; border-collapse: collapse; }
                    th {
                        text-align: left;
                        font-size: 11px;
                        border-bottom: 1px solid #bfb6a6;
                        padding-bottom: 4px;
                    }
                    td {
                        padding: 6px 0;
                        vertical-align: top;
                        border-bottom: 1px dotted #dfd8ca;
                    }
                    tr:last-child td { border-bottom: none; }
                    .qty { width: 34px; font-weight: bold; }
                    .amt { text-align: right; font-weight: bold; white-space: nowrap; }
                    .unit { font-size: 11px; color: #5b6560; }
                    .grand-total {
                        margin-top: 6px;
                        padding-top: 6px;
                        border-top: 1px solid #8a8375;
                        font-size: 16px;
                        font-weight: bold;
                        color: #12362a;
                    }
                    .footer { text-align: center; font-weight: bold; font-size: 12px; margin-top: 6px; }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1 class="restaurant">$restaurantName</h1>
                    $taglineHtml
                    $addressHtml
                    $phoneHtml
                </div>
                <div class="divider"></div>
                <div class="row"><strong>PEDIDO #${escapeHtml(order.code)}</strong><span>${escapeHtml(order.status.label)}</span></div>
                <div class="row"><span>Fecha:</span><span>${escapeHtml(formatDateTime(order.createdAt))}</span></div>
                <div class="row"><span>Cliente:</span><span class="val">${escapeHtml(order.customer)}</span></div>
                <div class="row"><span>Teléfono:</span><span class="val">${escapeHtml(order.phone)}</span></div>
                <div class="row"><span>Entrega:</span><span class="val">$deliveryLabel</span></div>
                $tableRow
                $deliveryAddrRow
                <div class="row"><span>Pago:</span><span class="val">${escapeHtml(order.paymentMethod)}</span></div>
                $notesBlock
                <div class="divider"></div>
                <table>
                    <thead>
                        <tr>
                            <th>Cant.</th>
                            <th>Artículo</th>
                            <th style="text-align:right;">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        $itemsRows
                    </tbody>
                </table>
                <div class="divider"></div>
                <div class="row"><span>Subtotal</span><span>${escapeHtml(WhatsAppHelper.formatMoney(order.subtotal, settings.currency))}</span></div>
                $deliveryCostRow
                <div class="row grand-total"><span>TOTAL</span><span>${escapeHtml(WhatsAppHelper.formatMoney(order.total, settings.currency))}</span></div>
                <div class="divider"></div>
                <p class="footer">¡Gracias por su pedido!</p>
            </body>
            </html>
        """.trimIndent()
    }

    fun printOrderTicket(
        context: Context,
        order: Order,
        settings: RestaurantSettings,
        onPrintStarted: (() -> Unit)? = null,
        onError: ((String) -> Unit)? = null
    ) {
        try {
            val printManager = context.getSystemService(Context.PRINT_SERVICE) as? PrintManager
            if (printManager == null) {
                onError?.invoke("El servicio de impresión no está disponible en este dispositivo.")
                return
            }

            val webView = WebView(context)
            webView.webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                    return false
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                    val jobName = "Ticket_Pedido_${order.code}"
                    val adapter = webView.createPrintDocumentAdapter(jobName)
                    printManager.print(
                        jobName,
                        adapter,
                        PrintAttributes.Builder().build()
                    )
                    activePrintWebView = null
                    onPrintStarted?.invoke()
                }
            }
            activePrintWebView = webView
            val html = buildTicketHtml(order, settings)
            webView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
        } catch (e: Exception) {
            activePrintWebView = null
            onError?.invoke(e.localizedMessage ?: "No se pudo iniciar la impresión.")
        }
    }
}
