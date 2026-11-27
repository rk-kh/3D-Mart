import { AISLES } from '../scene/constants'

// What the package looks like (drives both the 3D model on the shelf and the picture in the catalog)
export type PackKind = 'box' | 'carton' | 'bottle' | 'can' | 'jar' | 'tin' | 'tube' | 'bag' | 'packet'

// A, B, C = the three aisles, P = the fresh produce table
export type ProductAisle = 'A' | 'B' | 'C' | 'P'

export interface Product {
  id: string // stable, never changes between loads
  name: string
  category: string
  aisle: ProductAisle
  price: number // PKR, whole rupees
  unit: string
  description: string
  emoji: string // used on the generated label and in the UI
  color: string // main color of the package
  shape: PackKind | 'produce'
}

type Seed = Omit<Product, 'aisle' | 'shape'>

function p(
  id: string,
  name: string,
  category: string,
  price: number,
  unit: string,
  emoji: string,
  color: string,
  description: string,
): Seed {
  return { id, name, category, price, unit, emoji, color, description }
}

function forAisle(aisle: ProductAisle, shape: Product['shape'], seeds: Seed[]): Product[] {
  return seeds.map((s) => ({ ...s, aisle, shape }))
}

// Products on the shelves of each aisle. The package kind decides how each one is modelled and labelled.
export const AISLE_PRODUCTS: Record<'A' | 'B' | 'C', Product[]> = {
  // Aisle 1: Pantry & Breakfast
  A: [
    ...forAisle('A', 'box', [
      p('brk-cornflakes', 'Crunchy Corn Flakes', 'Cereal', 650, '500 g box', '🥣', '#f2a900', 'Golden, crispy flakes. Great with cold milk.'),
      p('brk-oats', 'Rolled Oats', 'Cereal', 520, '800 g box', '🌾', '#7ea32a', 'Wholegrain oats for porridge and baking.'),
      p('brk-rusk', 'Cake Rusk', 'Bakery', 280, '12 pcs', '🍞', '#d9822b', 'Light, crunchy rusks to dip in your chai.'),
    ]),
    ...forAisle('A', 'packet', [
      p('brk-bread', 'Whole Wheat Bread', 'Bakery', 190, 'Large loaf', '🍞', '#b8742a', 'Soft sliced loaf, baked fresh this morning.'),
      p('brk-paratha', 'Frozen Paratha Pack', 'Breakfast', 450, '5 pcs', '🫓', '#d6452f', 'Flaky layered parathas, ready in minutes.'),
      p('brk-salt', 'Iodized Salt', 'Staples', 70, '800 g pack', '🧂', '#3a7bd5', 'Free-flowing iodized table salt.'),
      p('brk-lentils', 'Masoor Daal (Red Lentils)', 'Staples', 420, '1 kg pack', '🍲', '#e0592a', 'Clean red lentils, quick to cook.'),
    ]),
    ...forAisle('A', 'can', [p('brk-beans', 'Baked Beans', 'Canned Food', 240, '400 g tin', '🥫', '#c8352b', 'Beans in rich tomato sauce.')]),
    ...forAisle('A', 'jar', [
      p('brk-pbutter', 'Creamy Peanut Butter', 'Spreads', 780, '340 g jar', '🥜', '#c98a3b', 'Smooth and creamy, made from roasted peanuts.'),
      p('brk-jam', 'Mixed Fruit Jam', 'Spreads', 420, '450 g jar', '🍓', '#b3202f', 'Sweet fruit jam for toast and parathas.'),
    ]),
    ...forAisle('A', 'tin', [p('brk-ghee', 'Desi Ghee Tin', 'Cooking Essentials', 1950, '1 kg tin', '🧈', '#e8b923', 'Rich, aromatic ghee for cooking and baking.')]),
    ...forAisle('A', 'bottle', [
      p('brk-honey', 'Pure Honey', 'Spreads', 950, '500 g bottle', '🍯', '#e08a00', 'Natural honey, no added sugar.'),
      p('brk-oil', 'Canola Cooking Oil', 'Cooking Essentials', 780, '1 L bottle', '🌻', '#e9a800', 'Light cooking oil for everyday use.'),
    ]),
    ...forAisle('A', 'carton', [p('brk-milk', 'Fresh Milk', 'Dairy', 290, '1 L carton', '🥛', '#2a7fc4', 'Full cream milk, pasteurised and chilled.')]),
    ...forAisle('A', 'bag', [
      p('brk-rice', 'Basmati Rice', 'Staples', 2150, '5 kg bag', '🍚', '#a07a1c', 'Long-grain aged basmati, fragrant and fluffy.'),
      p('brk-flour', 'Whole Wheat Flour (Atta)', 'Staples', 980, '5 kg bag', '🌾', '#c28a2b', 'Fine stone-ground atta for soft rotis.'),
      p('brk-sugar', 'White Sugar', 'Staples', 185, '1 kg pack', '🍬', '#4c8fd6', 'Refined white sugar for tea and baking.'),
    ]),
  ],

  // Aisle 2: Drinks
  B: [
    ...forAisle('B', 'carton', [
      p('drk-mango', 'Mango Juice', 'Juices', 320, '1 L carton', '🥭', '#f59e0b', 'Sweet, thick juice from ripe mangoes.'),
      p('drk-orange', 'Orange Juice', 'Juices', 340, '1 L carton', '🍊', '#ef7d17', 'Fresh-tasting orange juice, vitamin C rich.'),
      p('drk-apple', 'Apple Juice', 'Juices', 330, '1 L carton', '🍎', '#5aa02c', 'Crisp apple juice with no added colour.'),
    ]),
    ...forAisle('B', 'box', [p('drk-teabags', 'Black Tea Bags', 'Tea & Coffee', 420, '100 bags', '🍵', '#7a1f6d', 'Strong, full-bodied black tea.')]),
    ...forAisle('B', 'can', [
      p('drk-cola', 'Cola Can', 'Soft Drinks', 120, '330 ml can', '🥤', '#c62832', 'Ice-cold fizzy cola.'),
      p('drk-lemon', 'Lemon Soda Can', 'Soft Drinks', 110, '330 ml can', '🍋', '#2ea65a', 'Zesty lemon-lime soda.'),
      p('drk-energy', 'Energy Drink', 'Energy Drinks', 290, '250 ml can', '⚡', '#1f4fd1', 'Caffeine and B-vitamins for a quick boost.'),
      p('drk-sparkling', 'Sparkling Water', 'Water', 140, '330 ml can', '💧', '#1aa4c7', 'Naturally clean, lightly sparkling water.'),
    ]),
    ...forAisle('B', 'bottle', [
      p('drk-water', 'Mineral Water', 'Water', 110, '1.5 L bottle', '💧', '#1a8fd0', 'Pure mineral water, bottled at source.'),
      p('drk-cola15', 'Cola Family Bottle', 'Soft Drinks', 210, '1.5 L bottle', '🥤', '#c62832', 'Share-size cola for the whole table.'),
      p('drk-rose', 'Rose Syrup Sharbat', 'Syrups', 460, '800 ml bottle', '🌹', '#d11f5a', 'Classic rose sharbat. Mix with milk or water.'),
      p('drk-lassi', 'Sweet Lassi', 'Dairy Drinks', 180, '500 ml bottle', '🥛', '#e8a31c', 'Thick, chilled yogurt drink.'),
    ]),
  ],

  // Aisle 3: Snacks & Treats
  C: [
    ...forAisle('C', 'box', [
      p('snk-biscuit', 'Chocolate Cream Biscuits', 'Biscuits', 90, '6 pcs', '🍪', '#7b3f1d', 'Crunchy biscuits with chocolate cream.'),
      p('snk-wafer', 'Vanilla Wafers', 'Biscuits', 120, '8 pcs', '🍪', '#e0a21a', 'Light, crisp wafers with vanilla filling.'),
      p('snk-choc', 'Milk Chocolate Bars', 'Chocolate', 380, 'Pack of 6', '🍫', '#8a1f6b', 'Smooth milk chocolate bars.'),
      p('snk-popcorn', 'Butter Popcorn', 'Snacks', 150, '3-pack', '🍿', '#2d62d6', 'Microwave popcorn, movie night ready.'),
    ]),
    ...forAisle('C', 'packet', [p('snk-chips', 'Masala Chips Multipack', 'Chips', 360, '6 packs', '🥔', '#d22f27', 'Spicy masala potato chips.')]),
    ...forAisle('C', 'tube', [p('snk-crisps', 'Salted Crisps Tube', 'Chips', 380, '110 g tube', '🥔', '#e04a1f', 'Stackable crisps in a handy tube.')]),
    ...forAisle('C', 'tin', [
      p('snk-nuts', 'Mixed Nuts Tin', 'Dry Fruits & Nuts', 1450, '400 g tin', '🥜', '#b25a1a', 'Roasted almonds, cashews and pistachios.'),
      p('snk-cashew', 'Roasted Cashews', 'Dry Fruits & Nuts', 1200, '250 g tin', '🌰', '#c99a2e', 'Lightly salted roasted cashews.'),
      p('snk-gulab', 'Gulab Jamun Tin', 'Sweets', 560, '500 g tin', '🍮', '#8e2c8f', 'Soft, syrupy gulab jamun, ready to serve.'),
    ]),
    ...forAisle('C', 'bottle', [
      p('snk-chocsyrup', 'Chocolate Syrup', 'Sweet Sauces', 480, '350 ml bottle', '🍫', '#5a2d82', 'Drizzle over ice cream, milk or pancakes.'),
      p('snk-ketchup', 'Tomato Ketchup', 'Sauces', 360, '500 g bottle', '🍅', '#cc2a1f', 'Thick, tangy tomato ketchup.'),
      p('snk-chilli', 'Hot Chilli Sauce', 'Sauces', 290, '300 ml bottle', '🌶️', '#e2541a', 'Bold chilli heat for snacks and rolls.'),
      p('snk-strawberry', 'Strawberry Dessert Sauce', 'Sweet Sauces', 420, '300 ml bottle', '🍓', '#e0286b', 'Fruity topping for desserts and shakes.'),
    ]),
  ],
}

// Fresh produce table (the round items). Index matches the color group on the table.
export const PRODUCE_PRODUCTS: Product[] = forAisle('P', 'produce', [
  p('prd-apple', 'Red Apples', 'Fresh Fruit', 480, 'per kg', '🍎', '#e63946', 'Crisp, sweet red apples.'),
  p('prd-greenapple', 'Green Apples', 'Fresh Fruit', 520, 'per kg', '🍏', '#8ac926', 'Tart, juicy green apples.'),
  p('prd-kinnow', 'Kinnow Oranges', 'Fresh Fruit', 220, 'per kg', '🍊', '#f4a261', 'Sweet and juicy seasonal kinnow.'),
  p('prd-lemon', 'Lemons', 'Fresh Fruit', 300, 'per kg', '🍋', '#ffd23f', 'Fresh, tangy lemons.'),
])

// Every product in the store
export const PRODUCTS: Product[] = [...AISLE_PRODUCTS.A, ...AISLE_PRODUCTS.B, ...AISLE_PRODUCTS.C, ...PRODUCE_PRODUCTS]

const BY_ID = new Map(PRODUCTS.map((product) => [product.id, product]))

export function getProduct(id: string): Product | undefined {
  return BY_ID.get(id)
}

export function aisleLabel(aisle: ProductAisle): string {
  if (aisle === 'P') return 'Fresh Produce'
  const a = AISLES.find((x) => x.id === aisle)
  return a ? `${a.subtitle} · ${a.title}` : ''
}

// ---------------------------------------------------------------------------
// Catalog helpers (used by the product catalog page)
// ---------------------------------------------------------------------------

export const CATEGORIES: string[] = Array.from(new Set(PRODUCTS.map((product) => product.category))).sort((a, b) =>
  a.localeCompare(b),
)

export const AISLE_OPTIONS: { value: ProductAisle; label: string }[] = (['A', 'B', 'C', 'P'] as const).map((value) => ({
  value,
  label: aisleLabel(value),
}))
