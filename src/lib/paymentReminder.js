export function pendingReminderModels(order) {
  if (order.status !== 'approved' || order.orderKind || order.fulfillmentMode !== 'hold' || ['shipped', 'delivered'].includes(order.fulfillmentStatus)) return [];
  const paid = new Set(order.balancePaidItemIds || []);
  return (order.items || []).flatMap((item, index) => {
    const id = `${order.id}:${index + 1}`;
    const price = Number(item.unitPrice), deposit = Number(item.unitPayableNow ?? item.unitPrice);
    const quantity = Number(item.quantity ?? item.qty);
    return item.isPrebook && (item.unitPayableNow != null || paid.has(id)) && Number.isFinite(price) && Number.isFinite(deposit) && price >= deposit && Number.isSafeInteger(quantity) && quantity > 0
      ? [{ id, name: item.name || item.productName || 'your model', amount: paid.has(id) ? 0 : Math.round((price - deposit) * quantity * 100) / 100 }] : [];
  });
}
export function paymentReminder(order, model) {
  const raw = String(order.notificationName || order.customerName || '').trim();
  const firstName = raw && !raw.includes('@') ? raw.split(/\s+/)[0] : 'there';
  const url = `https://www.garagekingsindia.com/account?order=${encodeURIComponent(order.id)}#website-orders`;
  const context = model.amount > 0 ? `a quick reminder about the pending balance for ${model.name}` : `the model balance for ${model.name} is cleared`;
  return `Hi ${firstName}, ${context} (order ${order.orderNumber || order.id}). Please review your order and clear any payable balance or shipping charge here:\n${url}\nThank you, Garage Kings India.`;
}
