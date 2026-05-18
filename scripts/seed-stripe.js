require('dotenv').config();
const Stripe = require('stripe');

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const FLAVORS = [
  {
    name: 'Madagascar Vanilla Bean',
    description: 'Slow-churned with real vanilla beans from Madagascar. The classic.',
    price_cents: 650,
    metadata: { category: 'classic', allergens: 'dairy', vegan: 'false' },
  },
  {
    name: 'Dark Chocolate Truffle',
    description: '70% single-origin Ecuadorian cocoa with chocolate truffle chunks.',
    price_cents: 750,
    metadata: { category: 'chocolate', allergens: 'dairy', vegan: 'false' },
  },
  {
    name: 'Salted Caramel Swirl',
    description: 'Sweet cream base with ribbons of burnt-sugar caramel and Maldon salt flakes.',
    price_cents: 750,
    metadata: { category: 'classic', allergens: 'dairy', vegan: 'false' },
  },
  {
    name: 'Strawberry Basil Sorbet',
    description: 'Dairy-free. Fresh strawberries, fragrant basil, a splash of balsamic.',
    price_cents: 700,
    metadata: { category: 'sorbet', allergens: 'none', vegan: 'true' },
  },
  {
    name: 'Matcha Black Sesame',
    description: 'Stone-ground ceremonial-grade matcha layered with toasted black sesame.',
    price_cents: 800,
    metadata: { category: 'specialty', allergens: 'dairy,sesame', vegan: 'false' },
  },
  {
    name: 'Pistachio Rose',
    description: 'Sicilian pistachios with a delicate rosewater aroma.',
    price_cents: 850,
    metadata: { category: 'specialty', allergens: 'dairy,nuts', vegan: 'false' },
  },
  {
    name: 'Mango Chili Sorbet',
    description: 'Dairy-free. Alphonso mango with a kick of Kashmiri chili.',
    price_cents: 700,
    metadata: { category: 'sorbet', allergens: 'none', vegan: 'true' },
  },
  {
    name: 'Brown Butter Pecan',
    description: 'Brown-butter base with candied pecans and a hint of bourbon.',
    price_cents: 800,
    metadata: { category: 'classic', allergens: 'dairy,nuts', vegan: 'false' },
  },
];

async function seed() {
  if (!process.env.STRIPE_SECRET_KEY) {
    console.error('STRIPE_SECRET_KEY missing from .env');
    process.exit(1);
  }

  console.log(`Seeding ${FLAVORS.length} ice cream flavors...\n`);

  for (const flavor of FLAVORS) {
    const product = await stripe.products.create({
      name: flavor.name,
      description: flavor.description,
      metadata: flavor.metadata,
      default_price_data: {
        currency: 'usd',
        unit_amount: flavor.price_cents,
      },
    });
    console.log(`  ${product.id}  ${flavor.name}  $${(flavor.price_cents / 100).toFixed(2)}`);
  }

  console.log('\nDone. View at https://dashboard.stripe.com/test/products');
}

seed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
