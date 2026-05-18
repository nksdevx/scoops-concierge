const Stripe = require('stripe');

let _stripe;
function stripeClient() {
  if (!_stripe) _stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  return _stripe;
}

const TOOL_SPECS = [
  {
    toolSpec: {
      name: 'list_flavors',
      description:
        'List all available ice cream flavors with their prices and descriptions. Call this whenever the customer wants to browse, asks what is available, or you need pricing to recommend something.',
      inputSchema: {
        json: {
          type: 'object',
          properties: {
            category: {
              type: 'string',
              description: 'Optional filter: "classic", "chocolate", "sorbet", or "specialty".',
            },
            vegan_only: {
              type: 'boolean',
              description: 'If true, only return vegan/dairy-free flavors.',
            },
          },
        },
      },
    },
  },
  {
    toolSpec: {
      name: 'get_flavor',
      description: 'Get detailed info about a single flavor by its Stripe product id.',
      inputSchema: {
        json: {
          type: 'object',
          properties: {
            product_id: { type: 'string', description: 'Stripe product id (prod_...)' },
          },
          required: ['product_id'],
        },
      },
    },
  },
  {
    toolSpec: {
      name: 'create_checkout',
      description:
        'Create a Stripe PaymentIntent for the customer\'s order. Call this only AFTER the customer has confirmed exactly what they want to buy. Returns a client_secret the frontend will use to mount the Payment Element.',
      inputSchema: {
        json: {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              description: 'Line items in the order.',
              items: {
                type: 'object',
                properties: {
                  product_id: { type: 'string', description: 'Stripe product id' },
                  quantity: { type: 'integer', minimum: 1 },
                },
                required: ['product_id', 'quantity'],
              },
            },
          },
          required: ['items'],
        },
      },
    },
  },
];

async function list_flavors({ category, vegan_only } = {}) {
  const products = await stripeClient().products.list({ active: true, limit: 100, expand: ['data.default_price'] });
  let items = products.data.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    price_cents: p.default_price?.unit_amount,
    currency: p.default_price?.currency,
    category: p.metadata.category,
    vegan: p.metadata.vegan === 'true',
    allergens: p.metadata.allergens,
  }));
  if (category) items = items.filter((i) => i.category === category);
  if (vegan_only) items = items.filter((i) => i.vegan);
  return { flavors: items };
}

async function get_flavor({ product_id }) {
  const product = await stripeClient().products.retrieve(product_id, { expand: ['default_price'] });
  return {
    id: product.id,
    name: product.name,
    description: product.description,
    price_cents: product.default_price.unit_amount,
    currency: product.default_price.currency,
    category: product.metadata.category,
    vegan: product.metadata.vegan === 'true',
    allergens: product.metadata.allergens,
  };
}

async function create_checkout({ items }) {
  const s = stripeClient();
  const products = await Promise.all(
    items.map((i) => s.products.retrieve(i.product_id, { expand: ['default_price'] }))
  );
  let amount = 0;
  const lineItems = products.map((p, idx) => {
    const qty = items[idx].quantity;
    const subtotal = p.default_price.unit_amount * qty;
    amount += subtotal;
    return { name: p.name, quantity: qty, unit_amount: p.default_price.unit_amount, subtotal };
  });

  const intent = await s.paymentIntents.create({
    amount,
    currency: 'usd',
    automatic_payment_methods: { enabled: true },
    description: 'Scoops Concierge order',
    metadata: {
      line_items: JSON.stringify(lineItems.map((l) => `${l.quantity}x ${l.name}`)),
    },
  });

  return {
    payment_intent_id: intent.id,
    client_secret: intent.client_secret,
    amount,
    currency: 'usd',
    line_items: lineItems,
  };
}

const HANDLERS = { list_flavors, get_flavor, create_checkout };

async function runTool(name, input) {
  const fn = HANDLERS[name];
  if (!fn) throw new Error(`Unknown tool: ${name}`);
  return fn(input || {});
}

module.exports = { TOOL_SPECS, runTool };
