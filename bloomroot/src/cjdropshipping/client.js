import { config } from '../config.js';
import { log } from '../logger.js';

let _token     = null;
let _tokenExp  = 0;

async function authenticate() {
  if (_token && Date.now() < _tokenExp) return _token;

  const res = await fetch(`${config.cj.apiBase}/authentication/getAccessToken`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ email: config.cj.email, password: config.cj.password }),
  });

  if (!res.ok) throw new Error(`CJDropshipping auth failed (${res.status})`);

  const data = await res.json();
  if (data.result !== true) throw new Error(`CJDropshipping auth error: ${data.message}`);

  _token    = data.data.accessToken;
  _tokenExp = Date.now() + 23 * 60 * 60 * 1000; // refresh before 24h expiry
  log.success('Authenticated with CJDropshipping');
  return _token;
}

async function cjRequest(method, path, body = null) {
  const token = await authenticate();
  const res = await fetch(`${config.cj.apiBase}${path}`, {
    method,
    headers: {
      'CJ-Access-Token': token,
      'Content-Type':    'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) throw new Error(`CJ ${method} ${path} failed (${res.status})`);

  const data = await res.json();
  if (data.result !== true) throw new Error(`CJDropshipping error: ${data.message}`);

  return data.data;
}

export async function searchProducts(keyword) {
  return cjRequest('GET',
    `/shopping/search/queryProductList?productNameEn=${encodeURIComponent(keyword)}&pageNum=1&pageSize=20`
  );
}

/**
 * Submit a Shopify order to CJDropshipping for fulfillment.
 * @param {object} shopifyOrder  Shopify order object
 * @param {string} cjVid         CJDropshipping product variant ID (CJ_PRODUCT_VID in .env)
 */
export async function createOrder(shopifyOrder, cjVid) {
  const addr = shopifyOrder.shipping_address;
  if (!addr) throw new Error(`Order ${shopifyOrder.name} has no shipping address`);

  return cjRequest('POST', '/shopping/order/createOrder', {
    orderNumber: shopifyOrder.name,
    shippingAddress: {
      name:        addr.name,
      countryCode: addr.country_code,
      province:    addr.province,
      city:        addr.city,
      address:     addr.address1,
      address2:    addr.address2 ?? '',
      zip:         addr.zip,
      phone:       addr.phone || shopifyOrder.phone || '0000000000',
      email:       shopifyOrder.email,
    },
    products: [{
      vid:      cjVid,
      quantity: shopifyOrder.line_items.reduce((n, li) => n + li.quantity, 0),
    }],
  });
}

export async function getOrderDetail(cjOrderId) {
  return cjRequest('GET', `/shopping/order/getOrderDetail?orderId=${cjOrderId}`);
}

export async function getOrderTracking(cjOrderId) {
  return cjRequest('GET', `/shopping/order/getOrderTrackInfoById?orderId=${cjOrderId}`);
}
