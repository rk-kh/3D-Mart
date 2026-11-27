# 3D Mart

An interactive **3D virtual supermarket** you can walk through in first person, plus a regular product catalog, one shared cart, and checkout. Built with React, TypeScript, Vite and React Three Fiber. It runs entirely in the browser: no backend, database, accounts or payment gateway.

> **Portfolio project.** Orders are saved only in your own browser (`localStorage`) and are not sent anywhere. The "Online Payment" option is a simulation: no card details are ever requested and nothing is charged.

## Highlights

**The 3D store (the main experience)**
- An animated entrance: a shopper pushes a trolley through the sliding doors and the camera glides into first person. It plays once per browser session, can be skipped (button or `Esc`), and is skipped automatically for people who prefer reduced motion.
- Stocked, recognizable shelves: every product has its own model (gable-top cartons, PET bottles, cans, jars, tins, tubes, pillow bags, packets and boxes) with a generated printed label showing its name. Items sit in facings of 2 to 4 with small gaps and a few empty spots.
- **Quick-add:** aim at a product to see its name, price and a **+** button. Click to add one unit: a copy of the product lifts off the shelf and flies into the cart icon (the shelf keeps its stock).
- **E** opens the product panel (quantity selector and Add to Cart). The trolley button with the running total is always on screen; **C** opens the cart.
- **Checkout at the counter:** walk up to the register with items in your cart and a "Ready to check out?" prompt appears (Checkout / Continue shopping, or `E` / `Esc`). It opens the same checkout as the cart's Proceed to Checkout.
- First-person walking with mouse-look and collision (shelves, fridges, tables, counter, walls).

**Everything else**
- A redesigned landing page with a live aisle preview built from the real product artwork.
- Product catalog (`#/catalog`) with search, category and aisle filters and sorting, using the same cart.
- One cart shared by the 3D store, catalog and checkout, saved in `localStorage` and synced between tabs.
- Checkout with validation (Pakistani phone formats), Cash on Delivery or a simulated online payment, an order confirmation, and an Order History page (`#/orders`).
- Hash routing (Back button works), loading and error screens, empty states, toasts, keyboard and screen-reader friendly controls, responsive layout.

## Controls (3D store)

| Input | Action |
|---|---|
| W A S D / arrow keys | Move |
| Mouse | Look (click the scene to capture the mouse) |
| **Click** while aiming at a product | Add one to the cart (the **+** button) |
| **E** | Inspect the product under the crosshair |
| **C** | Open / close the cart |
| **Esc** | Close a panel, release the mouse, dismiss the checkout prompt, or skip the intro |

## Run it locally

You need **Node.js 20.19 or newer** (or 22.12+). Check with `node -v`.

```bash
npm install
npm run dev        # http://localhost:5173
```

```bash
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build at http://localhost:4173
npm run typecheck  # TypeScript only
npm run lint       # oxlint
```

## Deploy (free static hosting)

The build is plain static files in `dist/`. It uses relative paths and `#/` routes, so **no rewrite rules or server config are needed**.

**Vercel:** push the folder to GitHub, choose *Add New → Project*, import the repository and click *Deploy* (Framework: Vite, Build: `npm run build`, Output: `dist`).

**Netlify:** push to GitHub, choose *Add new site → Import an existing project*. Settings come from `netlify.toml`. (Or run `npm run build` and drag `dist` onto Netlify's deploy page.)

**GitHub Pages or any static host:** run `npm run build` and upload the contents of `dist/`.

## Project structure

```
src/
├── App.tsx                    Routes, header, cart drawer, loading/error handling
├── router.ts                  Tiny hash router (#/catalog, #/orders, ...)
├── data/products.ts           The single product catalog (ids, PKR prices, package kind)
├── data/checkout.ts           Delivery fee rules and totals math
├── store/                     Cart (persisted), orders and order history
├── scene/                     Everything inside the 3D world
│   ├── Store, Entrance        Building, walls with the doorway, sliding doors, street
│   ├── Shopper, IntroSequence Procedural shopper + trolley and the entrance camera timeline
│   ├── packaging.ts           Real-world size and colors of every package
│   ├── labelArt.ts            Draws the printed label of every product (pure canvas, no images)
│   ├── packageGeometry.ts     3D models of the package kinds (cartons, bottles, bags...)
│   ├── packageTextures.ts     Turns a label into a texture and material
│   ├── shelfLayout.ts         Decides what stands where on the shelves
│   ├── Products.tsx           One instanced mesh per product
│   ├── ProductInteraction.tsx Aim, highlight, E to inspect, click to quick-add
│   ├── FlyingItems.tsx        The "lift off the shelf into the cart" animation
│   ├── CheckoutProximity.tsx  Detects standing at the counter
│   ├── FirstPersonControls.tsx, collision.ts   Walking and collisions
│   └── StaticShadows.tsx      Shadows drawn once
├── components/                Pages and UI (landing, catalog, cart, checkout, orders, HUD...)
└── utils/                     Formatting, validation, focus trap, WebGL check, colors
```

## How the data is stored

Only in your browser's `localStorage`. Nothing is sent anywhere.

| Key | Contents |
|---|---|
| `3dmart.cart.v1` | Product ids and quantities (never prices, so totals always use the current catalog) |
| `3dmart.orders.v1` | Up to 20 order snapshots: items, the delivery details you typed, payment method |
| `sessionStorage 3dmart.intro.seen` | So the entrance plays once per browser session |

Saved data is validated when loaded: unknown products, bad quantities or unreadable data are dropped instead of crashing the app. No passwords or payment credentials are ever stored.

## Assets and licenses

- **No image, model, texture or audio files.** Every product model and printed label is generated in code, and the shelf and landing-page pictures are drawn from those same labels. Labels use a generic "FreshMart" house brand and each product's own name. No real brands or packages are reproduced.
- **Fonts (self-hosted via Fontsource, no CDN):** [Inter](https://rsms.me/inter/) and [DM Serif Display](https://fonts.google.com/specimen/DM+Serif+Display), both under the SIL Open Font License 1.1.
- Emoji on the labels are drawn with the operating system's own emoji font.
- Libraries: React, Three.js, React Three Fiber and drei (all MIT).

## Performance notes (8 GB laptops)

- The landing page does not load three.js (it uses CSS 3D). The 3D engine downloads only when the store opens.
- Shadows are drawn once instead of every frame (the store is static). Products are instanced, one mesh per product. Render resolution steps down by itself if the frame rate stays low.
- Targeting casts one ray 20 times a second and skips it while the view is not moving. Collision checks about 15 rectangles per frame.
- The 3D canvas stops rendering while checkout is on screen. Textures and geometry are disposed when you leave the store. Animations run on refs, not React state.

## Known console message

`THREE.Clock: This module has been deprecated` appears once when the 3D store opens. It comes from React Three Fiber 9.8 itself (it still uses `THREE.Clock`), not from this project, and is harmless.

## Troubleshooting

- **"The 3D store can't run here":** the browser or device has WebGL disabled. Enable hardware acceleration, or use the catalog (it works the same).
- **The mouse is not captured after pressing Esc:** browsers ignore a new capture request for about a second. Click the scene again.
- **Cart or orders disappeared:** browser data was cleared, or the site is in a private window.
