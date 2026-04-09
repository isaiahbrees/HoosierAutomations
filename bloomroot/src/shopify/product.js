import { shopify } from './client.js';
import { config } from '../config.js';
import { log } from '../logger.js';

const BODY_HTML = `
<h2>Stop Watching Your Hair Thin — Start Regrowing It</h2>
<p>BloomRoot's Rosemary Hair Growth Roll-On Serum delivers clinically-studied rosemary oil directly to your scalp in seconds. No mess. No dripping. Just results.</p>

<ul>
  <li><strong>Clinically-backed formula:</strong> Rosemary oil shown to rival minoxidil in peer-reviewed hair regrowth studies</li>
  <li><strong>Roll-on precision applicator:</strong> Targets thinning spots, edges, and crown — zero product waste</li>
  <li><strong>Works on all hair types:</strong> Postpartum thinning, stress-related loss, receding edges, or hereditary thinning</li>
  <li><strong>30-day visible difference guarantee:</strong> Fuller, thicker-looking hair or your money back</li>
  <li><strong>Clean formula:</strong> No sulfates, parabens, alcohol, or harsh chemicals</li>
</ul>

<h3>How to Use</h3>
<ol>
  <li>Part hair to expose thinning area</li>
  <li>Roll applicator directly onto scalp</li>
  <li>Massage gently for 60 seconds to boost absorption</li>
  <li>Use twice daily — morning and night for best results</li>
</ol>

<p><strong>Most customers report visibly thicker, fuller hair within 3–4 weeks of consistent use.</strong></p>
`.trim();

export async function createProduct() {
  log.info('Creating BloomRoot product in Shopify...');

  const payload = {
    product: {
      title:        config.product.title,
      body_html:    BODY_HTML,
      vendor:       'BloomRoot',
      product_type: 'Hair Care',
      tags:         'hair growth, rosemary serum, hair thinning, postpartum hair, scalp serum, roll-on, hair loss',
      status:       'active',
      variants: [
        {
          price:                config.product.price,
          sku:                  config.product.sku,
          inventory_management: null,          // CJDropshipping manages stock
          fulfillment_service:  'manual',
          taxable:              true,
          requires_shipping:    true,
          weight:               0.15,
          weight_unit:          'kg',
        },
      ],
      options: [{ name: 'Title', values: ['Default Title'] }],
    },
  };

  const result = await shopify.post('/products.json', payload);
  log.success(`Product created — ID: ${result.product.id}, handle: ${result.product.handle}`);
  return result.product;
}

export async function getProduct(productId) {
  const result = await shopify.get(`/products/${productId}.json`);
  return result.product;
}

export async function listProducts() {
  const result = await shopify.get('/products.json?limit=50&status=active');
  return result.products;
}
