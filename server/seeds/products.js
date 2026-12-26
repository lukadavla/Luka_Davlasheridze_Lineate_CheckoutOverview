const products = [
  {
    slug: 'dot-grid-notebook',
    name: 'Dot Grid Notebook',
    description: 'A5, 160 numbered pages. Lies flat when open.',
    category: 'Paper',
    price_cents: 1800,
    stock: 24,
  },
  {
    slug: 'weekly-planner',
    name: 'Weekly Planner Pad',
    description: '52 undated sheets. Tear one off every Monday.',
    category: 'Paper',
    price_cents: 1450,
    stock: 16,
  },
  {
    slug: 'sticky-notes',
    name: 'Sticky Notes, Set of 3',
    description: 'Three colors, 100 sheets each. Peel off clean.',
    category: 'Paper',
    price_cents: 625,
    stock: 60,
  },
  {
    slug: 'fountain-pen',
    name: 'Fountain Pen',
    description: 'Fine steel nib. Takes cartridges or bottled ink.',
    category: 'Writing',
    price_cents: 4200,
    stock: 5,
  },
  {
    slug: 'graphite-pencils',
    name: 'Box of 12 Pencils',
    description: 'HB graphite in cedar. Sharpened and ready.',
    category: 'Writing',
    price_cents: 1100,
    stock: 40,
  },
  {
    slug: 'highlighters',
    name: 'Highlighters, Pair',
    description: 'Chisel tip. One yellow, one pink.',
    category: 'Writing',
    price_cents: 575,
    stock: 32,
  },
  {
    slug: 'letter-tray',
    name: 'Two-Tier Letter Tray',
    description: 'Powder-coated steel. In on top, out below.',
    category: 'Organizing',
    price_cents: 3600,
    stock: 9,
  },
  {
    slug: 'stapler',
    name: 'Desk Stapler',
    description: 'Binds 25 sheets. Comes with 1,000 staples.',
    category: 'Organizing',
    price_cents: 2400,
    stock: 14,
  },
  {
    slug: 'paper-clips',
    name: 'Brass Paper Clips',
    description: 'Tin of 100. Firm grip, no rust.',
    category: 'Organizing',
    price_cents: 750,
    stock: 48,
  },
  {
    slug: 'task-lamp',
    name: 'Task Lamp',
    description: 'Two-joint arm, warm light, dimmer on the base.',
    category: 'Desk',
    price_cents: 8900,
    stock: 3,
  },
  {
    slug: 'desk-clock',
    name: 'Desk Clock',
    description: 'Silent hands. Runs for a year on one AA battery.',
    category: 'Desk',
    price_cents: 5400,
    stock: 0,
  },
  {
    slug: 'enamel-mug',
    name: 'Enamel Mug',
    description: '350 ml. Survives drops, dishwashers and deadlines.',
    category: 'Desk',
    price_cents: 1600,
    stock: 1,
  },
];

/** Adds missing products and leaves existing ones alone, so it is safe to run again. */
export async function seed(knex) {
  await knex('products')
    .insert(products.map((product) => ({ ...product, image_url: `/products/${product.slug}.svg` })))
    .onConflict('slug')
    .ignore();
}
