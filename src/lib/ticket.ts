import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { SHOP } from "@/constants";
import { dateTime, money } from "@/lib/format";
import { Order } from "@/types";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function ticketHtml(o: Order) {
  const rows = (o.order_items ?? [])
    .map(
      (it) =>
        `<div class="row"><span>${it.quantity} x ${esc(it.name)}</span><span>${money(it.price * it.quantity)}</span></div>`
    )
    .join("");

  return `<html><head><meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<style>
  body { font-family: monospace; font-size: 12px; margin: 0; padding: 8px; color: #000; }
  h1 { font-size: 16px; text-align: center; margin: 0 0 4px; }
  .c { text-align: center; }
  .row { display: flex; justify-content: space-between; gap: 8px; margin: 3px 0; }
  .line { border-top: 1px dashed #000; margin: 8px 0; }
  .tot { font-weight: bold; font-size: 14px; }
</style></head><body>
  <h1>${esc(SHOP.name)}</h1>
  ${SHOP.address ? `<div class="c">${esc(SHOP.address)}</div>` : ""}
  ${SHOP.phone ? `<div class="c">Tel: ${esc(SHOP.phone)}</div>` : ""}
  <div class="line"></div>
  <div>Pedido: #${o.id.slice(0, 6).toUpperCase()}</div>
  <div>Fecha: ${dateTime(o.created_at)}</div>
  <div>Cliente: ${esc(o.customer_name)}</div>
  ${o.phone ? `<div>Tel: ${esc(o.phone)}</div>` : ""}
  ${o.notes ? `<div>Notas: ${esc(o.notes)}</div>` : ""}
  <div class="line"></div>
  ${rows}
  <div class="line"></div>
  <div class="row tot"><span>TOTAL</span><span>${money(o.total)}</span></div>
  <div class="line"></div>
  <div class="c">¡Gracias por su compra!</div>
</body></html>`;
}

// Abre el diálogo de impresión de Android
export async function printTicket(o: Order) {
  await Print.printAsync({ html: ticketHtml(o) });
}

// Genera un PDF con ancho de ticket (80 mm) y lo comparte (WhatsApp, mail, etc.)
export async function shareTicket(o: Order) {
  const height = 320 + (o.order_items?.length ?? 0) * 24 + (o.notes ? 40 : 0);
  const { uri } = await Print.printToFileAsync({ html: ticketHtml(o), width: 226, height });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: "Ticket del pedido" });
  }
}
