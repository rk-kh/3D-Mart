import { AISLE_PRODUCTS } from '../../data/products'
import type { Product } from '../../data/products'
import { renderPackageCanvas } from '../../scene/labelArt'
import { LABEL_RANGE, STRIP, isRound } from '../../scene/packLayout'
import { specFor } from '../../scene/packaging'
import { shadeHex } from '../../utils/color'

// Draws a long strip of stocked shelves (flat, front-on) from the same label artwork the 3D store uses.
// The landing page bends it into an aisle with CSS 3D. No image files: it is generated in the browser.

const W = 2400
const H = 562
const LEVELS = 4
const PX_PER_M = 272 // scale: a 0.33 m cereal box becomes ~90 px tall on a 140 px shelf

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function roundedPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

// One product, seen from the front, standing on the shelf with its bottom edge at `baseY`
function drawProduct(ctx: CanvasRenderingContext2D, product: Product, label: HTMLCanvasElement | null, x: number, baseY: number) {
  const spec = specFor(product.id, product.shape)
  const w = spec.w * PX_PER_M
  const h = spec.h * PX_PER_M
  const y = baseY - h
  const kind = product.shape
  if (kind === 'produce') return

  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 6
  ctx.shadowOffsetY = 2

  if (!isRound(kind)) {
    // flat packs: the label IS the front
    if (kind === 'carton') {
      const roof = h * 0.2
      ctx.fillStyle = shadeHex(spec.body ?? '#f6f3ea', -0.05)
      ctx.beginPath()
      ctx.moveTo(x, y + roof)
      ctx.lineTo(x + w * 0.2, y)
      ctx.lineTo(x + w * 0.8, y)
      ctx.lineTo(x + w, y + roof)
      ctx.closePath()
      ctx.fill()
      ctx.shadowColor = 'transparent'
      if (label) ctx.drawImage(label, 0, 0, label.width, label.height * (1 - STRIP), x, y + roof, w, h - roof)
    } else {
      roundedPath(ctx, x, y, w, h, kind === 'bag' || kind === 'packet' ? 6 : 2)
      ctx.fillStyle = product.color
      ctx.fill()
      ctx.shadowColor = 'transparent'
      if (label) {
        ctx.save()
        roundedPath(ctx, x, y, w, h, kind === 'bag' || kind === 'packet' ? 6 : 2)
        ctx.clip()
        ctx.drawImage(label, 0, 0, label.width, label.height * (1 - STRIP), x, y, w, h)
        ctx.restore()
      }
    }
    ctx.restore()
    return
  }

  // round packs: a silhouette in the body color, with the front half of the wrapped label on it
  const body = spec.body ?? product.color
  const cap = spec.cap ?? shadeHex(product.color, -0.5)
  const [t0, t1] = LABEL_RANGE[kind as keyof typeof LABEL_RANGE]
  const bodyTop = kind === 'bottle' ? y + h * 0.25 : kind === 'tube' ? y + h * 0.08 : kind === 'jar' || kind === 'tin' ? y + h * 0.14 : y
  const neckW = w * 0.34

  ctx.fillStyle = body
  if (kind === 'bottle') {
    roundedPath(ctx, x, bodyTop, w, baseY - bodyTop, w * 0.22)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(x + w * 0.1, bodyTop + h * 0.08)
    ctx.quadraticCurveTo(x + w / 2 - neckW / 2, bodyTop - h * 0.04, x + w / 2 - neckW / 2, y + h * 0.08)
    ctx.lineTo(x + w / 2 + neckW / 2, y + h * 0.08)
    ctx.quadraticCurveTo(x + w / 2 + neckW / 2, bodyTop - h * 0.04, x + w * 0.9, bodyTop + h * 0.08)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = cap
    roundedPath(ctx, x + w / 2 - neckW * 0.62, y, neckW * 1.24, h * 0.1, 2)
    ctx.fill()
  } else {
    roundedPath(ctx, x, bodyTop, w, baseY - bodyTop, kind === 'can' ? 4 : 5)
    ctx.fill()
    if (kind !== 'can') {
      ctx.fillStyle = cap
      roundedPath(ctx, x - w * 0.03, y, w * 1.06, bodyTop - y + 3, 3)
      ctx.fill()
    }
  }
  ctx.shadowColor = 'transparent'

  // the front half of the wrapped label, cropped from the middle of the texture
  if (label) {
    const labelH = label.height * (1 - STRIP)
    const dy = baseY - (baseY - y) * t1 // label top edge on screen
    const dh = (baseY - y) * (t1 - t0)
    ctx.save()
    roundedPath(ctx, x, dy, w, dh, 3)
    ctx.clip()
    ctx.drawImage(label, label.width * 0.27, 0, label.width * 0.46, labelH, x, dy, w, dh)
    ctx.restore()
  }
  ctx.restore()
}

function pickWeighted(list: Product[], rand: () => number): Product {
  return list[Math.floor(rand() * list.length)]
}

export function buildAisleStrip(aisle: 'A' | 'B' | 'C', seed: number): string | null {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  // dark back panel + shelf planks
  const bg = ctx.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#0a1222')
  bg.addColorStop(1, '#101a2e')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  const products = AISLE_PRODUCTS[aisle]
  const labels = new Map<string, HTMLCanvasElement | null>()
  for (const p of products) labels.set(p.id, renderPackageCanvas(p))

  const rand = rng(seed)
  const shelfH = H / LEVELS
  const plank = 12

  for (let level = 0; level < LEVELS; level++) {
    const baseY = (level + 1) * shelfH - plank
    let x = 14
    while (x < W - 40) {
      if (rand() < 0.06) {
        x += 30 + rand() * 60 // an empty spot
        continue
      }
      const product = pickWeighted(products, rand)
      const spec = specFor(product.id, product.shape)
      if (spec.h * PX_PER_M > shelfH - plank - 6) continue // too tall for this shelf height
      const facings = 2 + Math.floor(rand() * 3)
      for (let f = 0; f < facings && x < W - 40; f++) {
        drawProduct(ctx, product, labels.get(product.id) ?? null, x, baseY)
        x += spec.w * PX_PER_M + 1.5
      }
      x += 8 + rand() * 14
    }
    // the plank, with a bright front lip
    const g = ctx.createLinearGradient(0, baseY, 0, baseY + plank)
    g.addColorStop(0, '#2b66d9')
    g.addColorStop(1, '#173f8f')
    ctx.fillStyle = g
    ctx.fillRect(0, baseY, W, plank)
    ctx.fillStyle = 'rgba(255,255,255,0.22)'
    ctx.fillRect(0, baseY, W, 2)
  }

  return canvas.toDataURL('image/jpeg', 0.86)
}
