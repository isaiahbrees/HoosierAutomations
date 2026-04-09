import { shopify } from './client.js';
import { log } from '../logger.js';

export async function getUnfulfilledOrders() {
  const result = await shopify.get(
    '/orders.json?status=open&fulfillment_status=unfulfilled&limit=50'
  );
  return result.orders;
}

export async function getOrdersSummary(days = 7) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const result = await shopify.get(
    `/orders.json?status=any&created_at_min=${since}&limit=250`
  );
  const orders = result.orders;

  const paidOrders    = orders.filter(o => o.financial_status === 'paid');
  const revenue       = paidOrders.reduce((sum, o) => sum + parseFloat(o.total_price), 0);
  const adRevenue     = paidOrders.reduce((sum, o) => sum + parseFloat(o.subtotal_price), 0);

  return {
    period_days:    days,
    total_orders:   orders.length,
    paid_orders:    paidOrders.length,
    revenue:        revenue.toFixed(2),
    ad_revenue:     adRevenue.toFixed(2),        // subtotal without shipping (closer to what ad ROAS measures)
    unfulfilled:    orders.filter(o => !o.fulfillment_status).length,
    refunded:       orders.filter(o => o.financial_status === 'refunded').length,
    avg_order:      paidOrders.length ? (revenue / paidOrders.length).toFixed(2) : '0.00',
    orders,
  };
}

export async function markOrderFulfilled(orderId, trackingNumber, trackingCompany = 'Other') {
  const result = await shopify.post(`/orders/${orderId}/fulfillments.json`, {
    fulfillment: {
      tracking_number:  trackingNumber,
      tracking_company: trackingCompany,
      notify_customer:  true,
    },
  });
  log.success(`Order ${orderId} fulfilled — tracking: ${trackingNumber}`);
  return result.fulfillment;
}
