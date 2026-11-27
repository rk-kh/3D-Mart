import type { Product } from '../data/products'
import { shadeHex } from '../utils/color'
import { specFor } from './packaging'
import type { PackSpec } from './packaging'
import { STRIP, canvasSize, isRound } from './packLayout'

// Draws the printed front of a package onto a canvas. Pure 2D canvas code (no three.js), so the landing page can
// reuse the very same artwork. Everything is generated: no image files, no real brands.
// Labels carry a generic "FreshMart" house brand and the product's own name.

const FONT = '"Segoe UI", "Arial Black", Arial, sans-serif'

interface Palette {
  main: string
  dark: string
  deep: string
  light: string
  paper: string
  ink: string
}

function palette(product: Product, spec: PackSpec): Palette {
  const main = product.color
  return {
    main,
    dark: shadeHex(main, -0.28),
    deep: shadeHex(main, -0.55),
    light: shadeHex(main, 0.4),
    paper: spec.paper ?? '#fff8e8',
    ink: spec.ink ?? shadeHex(main, -0.62),
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

// Largest font size (<= maxSize) at which the text fits in maxWidth using at most maxLines lines
function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number, maxSize: number, weight = 800) {
  for (let size = maxSize; size >= 12; size -= 2) {
    ctx.font = `${weight} ${size}px ${FONT}`
    const words = text.split(' ')
    const lines: string[] = []
    let line = ''
    for (const word of words) {
      const test = line ? `${line} ${word}` : word
      if (ctx.measureText(test).width <= maxWidth || !line) line = test
      else {
        lines.push(line)
        line = word
      }
    }
    lines.push(line)
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxWidth)) return { lines, size }
  }
  ctx.font = `${weight} 12px ${FONT}`
  return { lines: [text], size: 12 }
}

function drawLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  size: number,
  cx: number,
  top: number,
  fill: string,
  stroke?: string,
  weight = 800,
) {
  ctx.font = `${weight} ${size}px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  lines.forEach((line, i) => {
    const y = top + i * size * 1.05
    if (stroke) {
      ctx.lineJoin = 'round'
      ctx.lineWidth = Math.max(3, size * 0.16)
      ctx.strokeStyle = stroke
      ctx.strokeText(line, cx, y)
    }
    ctx.fillStyle = fill
    ctx.fillText(line, cx, y)
  })
}

function drawEmoji(ctx: CanvasRenderingContext2D, emoji: string, cx: number, cy: number, size: number) {
  ctx.font = `${size}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#000'
  ctx.fillText(emoji, cx, cy + size * 0.06)
}

function rays(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, count: number, color: string) {
  ctx.fillStyle = color
  for (let i = 0; i < count; i += 2) {
    const a0 = (i / count) * Math.PI * 2
    const a1 = ((i + 1) / count) * Math.PI * 2
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.arc(cx, cy, radius, a0, a1)
    ctx.closePath()
    ctx.fill()
  }
}

function hatch(ctx: CanvasRenderingContext2D, w: number, h: number, step: number, color: string) {
  ctx.strokeStyle = color
  ctx.lineWidth = 1
  ctx.beginPath()
  for (let x = -h; x < w; x += step) {
    ctx.moveTo(x, 0)
    ctx.lineTo(x + h, h)
    ctx.moveTo(x + h, 0)
    ctx.lineTo(x, h)
  }
  ctx.stroke()
}

// ---------------------------------------------------------------------------
// Flat packages: boxes, cartons, bags, packets (the whole front face is the label)
// ---------------------------------------------------------------------------

function paintPanel(ctx: CanvasRenderingContext2D, W: number, H: number, product: Product, spec: PackSpec, pal: Palette) {
  const kind = product.shape
  const cream = kind === 'carton'
  const g = ctx.createLinearGradient(0, 0, 0, H)
  if (cream) {
    g.addColorStop(0, spec.body ?? '#f7f3ea')
    g.addColorStop(1, shadeHex(spec.body ?? '#f7f3ea', -0.06))
  } else {
    g.addColorStop(0, pal.light)
    g.addColorStop(0.35, pal.main)
    g.addColorStop(1, pal.dark)
  }
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)

  if (kind === 'box') rays(ctx, W / 2, H * 0.4, W * 1.2, 24, 'rgba(255,255,255,0.13)')
  if (kind === 'bag') hatch(ctx, W, H, 7, 'rgba(0,0,0,0.07)')

  if (cream) {
    // colored wave at the bottom, a splash behind the badge
    ctx.fillStyle = pal.main
    ctx.beginPath()
    ctx.moveTo(0, H * 0.62)
    for (let x = 0; x <= W; x += 8) ctx.lineTo(x, H * 0.62 + Math.sin((x / W) * Math.PI * 3) * H * 0.025)
    ctx.lineTo(W, H)
    ctx.lineTo(0, H)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = pal.light
    ctx.globalAlpha = 0.35
    ctx.beginPath()
    ctx.arc(W / 2, H * 0.3, W * 0.42, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
  }

  // brand header
  const headH = H * 0.1
  ctx.fillStyle = cream ? pal.deep : kind === 'packet' ? 'rgba(0,0,0,0.25)' : pal.deep
  ctx.fillRect(0, 0, W, headH)
  ctx.fillStyle = '#fff'
  ctx.font = `800 ${Math.max(11, headH * 0.5)}px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('F R E S H M A R T', W / 2, headH / 2 + 1)
  if (kind === 'bag') {
    ctx.setLineDash([6, 5])
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(8, headH + 6)
    ctx.lineTo(W - 8, headH + 6)
    ctx.stroke()
    ctx.setLineDash([])
  }

  // hero badge with the emoji
  const cx = W / 2
  const cy = H * 0.36
  const rad = Math.min(W * 0.3, H * 0.19)
  ctx.beginPath()
  ctx.arc(cx, cy, rad * 1.1, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.28)'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cx, cy, rad, 0, Math.PI * 2)
  ctx.fillStyle = '#fffdf6'
  ctx.fill()
  ctx.lineWidth = Math.max(3, rad * 0.09)
  ctx.strokeStyle = cream ? pal.main : pal.deep
  ctx.stroke()
  drawEmoji(ctx, product.emoji, cx, cy, rad * 1.25)

  // product name
  const nameColor = cream ? pal.deep : '#ffffff'
  const nameStroke = cream ? undefined : pal.deep
  const fit = fitText(ctx, product.name.toUpperCase(), W * 0.86, 3, Math.min(W * 0.17, H * 0.1))
  drawLines(ctx, fit.lines, fit.size, cx, H * 0.36 + rad * 1.2, cream ? '#ffffff' : nameColor, cream ? pal.deep : nameStroke)

  // bottom ribbon: package size
  const ribH = H * 0.075
  const ribY = H - ribH - H * 0.035
  roundRect(ctx, W * 0.17, ribY, W * 0.66, ribH, ribH / 2)
  ctx.fillStyle = cream ? '#ffffff' : 'rgba(255,255,255,0.92)'
  ctx.fill()
  ctx.fillStyle = pal.ink
  ctx.font = `800 ${Math.max(11, ribH * 0.52)}px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(product.unit.toUpperCase(), W / 2, ribY + ribH / 2 + 1)

  if (kind === 'packet') {
    // glossy diagonal shine
    const shine = ctx.createLinearGradient(0, 0, W, H)
    shine.addColorStop(0.25, 'rgba(255,255,255,0)')
    shine.addColorStop(0.4, 'rgba(255,255,255,0.22)')
    shine.addColorStop(0.55, 'rgba(255,255,255,0)')
    ctx.fillStyle = shine
    ctx.fillRect(0, 0, W, H)
  }
}

// ---------------------------------------------------------------------------
// Round packages: the label wraps all the way around; the front is the middle of the canvas
// ---------------------------------------------------------------------------

function paintWrap(ctx: CanvasRenderingContext2D, W: number, H: number, product: Product, spec: PackSpec, pal: Palette) {
  const kind = product.shape
  const paperLabel = kind === 'jar' || kind === 'bottle'
  const frontW = W * 0.46 // the part of the label that faces the shopper
  const cx = W / 2

  // background around the whole package
  const bg = ctx.createLinearGradient(0, 0, 0, H)
  if (paperLabel) {
    bg.addColorStop(0, spec.paper ?? pal.paper)
    bg.addColorStop(1, shadeHex(spec.paper ?? pal.paper, -0.05))
  } else {
    bg.addColorStop(0, pal.light)
    bg.addColorStop(0.4, pal.main)
    bg.addColorStop(1, pal.dark)
  }
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  if (!paperLabel) {
    // diagonal stripes make cans/tins/tubes read as printed metal
    ctx.save()
    ctx.globalAlpha = 0.16
    ctx.fillStyle = '#fff'
    for (let x = -H; x < W; x += 46) {
      ctx.beginPath()
      ctx.moveTo(x, H)
      ctx.lineTo(x + 18, H)
      ctx.lineTo(x + 18 + H * 0.6, 0)
      ctx.lineTo(x + H * 0.6, 0)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }

  // top and bottom color bands run all the way around
  const band = H * 0.13
  ctx.fillStyle = paperLabel ? pal.main : pal.deep
  ctx.fillRect(0, 0, W, band)
  ctx.fillRect(0, H - band, W, band)
  ctx.fillStyle = paperLabel ? '#fff' : pal.light
  ctx.font = `800 ${Math.max(11, band * 0.5)}px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('F R E S H M A R T', cx, band / 2 + 1)
  ctx.fillText(product.unit.toUpperCase(), cx, H - band / 2 + 1)
  // brand again on the far side so the back is never empty
  ctx.fillText('F R E S H M A R T', cx - W / 2 + 40, band / 2 + 1)

  // front panel
  const px = cx - frontW / 2
  const pyTop = band + H * 0.04
  const pH = H - 2 * band - H * 0.08
  if (paperLabel) {
    roundRect(ctx, px, pyTop, frontW, pH, 14)
    ctx.fillStyle = '#ffffff'
    ctx.fill()
    ctx.lineWidth = 4
    ctx.strokeStyle = pal.main
    ctx.stroke()
  }

  const nameColor = paperLabel ? pal.deep : '#ffffff'
  const emojiSize = Math.min(frontW * 0.42, pH * 0.4)
  drawEmoji(ctx, product.emoji, cx, pyTop + pH * 0.26, emojiSize)
  const fit = fitText(ctx, product.name.toUpperCase(), frontW * 0.88, 3, Math.min(frontW * 0.2, pH * 0.2))
  drawLines(ctx, fit.lines, fit.size, cx, pyTop + pH * 0.5, nameColor, paperLabel ? undefined : pal.deep)
}

// Four plain swatches along the bottom: what the cap, top and underside of the model look like
function paintStrip(ctx: CanvasRenderingContext2D, W: number, H: number, spec: PackSpec, pal: Palette) {
  const y0 = Math.round(H * (1 - STRIP))
  const colors = [
    spec.body ?? pal.main,
    spec.cap ?? shadeHex(pal.main, -0.5),
    shadeHex(spec.body ?? pal.main, 0.18),
    shadeHex(spec.body ?? pal.main, -0.5),
  ]
  colors.forEach((c, i) => {
    ctx.fillStyle = c
    ctx.fillRect(Math.floor((i * W) / 4), y0, Math.ceil(W / 4) + 1, H - y0)
  })
}

export function paintPackage(ctx: CanvasRenderingContext2D, W: number, H: number, product: Product, spec: PackSpec) {
  const pal = palette(product, spec)
  const labelH = Math.round(H * (1 - STRIP))
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, W, labelH)
  ctx.clip()
  if (isRound(product.shape as never)) paintWrap(ctx, W, labelH, product, spec, pal)
  else paintPanel(ctx, W, labelH, product, spec, pal)
  ctx.restore()
  paintStrip(ctx, W, H, spec, pal)
}

/** Renders the full texture canvas of a product (label + swatch strip). */
export function renderPackageCanvas(product: Product): HTMLCanvasElement | null {
  if (product.shape === 'produce') return null
  const spec = specFor(product.id, product.shape)
  const { width, height } = canvasSize(product.shape, spec.w, spec.h)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  paintPackage(ctx, width, height, product, spec)
  return canvas
}
