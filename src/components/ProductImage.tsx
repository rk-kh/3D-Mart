import { useId } from 'react'
import type { Product } from '../data/products'

// Mixes a #rrggbb color toward white (amount > 0) or black (amount < 0)
function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16)
  const target = amount < 0 ? 0 : 255
  const t = Math.abs(amount)
  const mix = (c: number) => Math.round(c + (target - c) * t)
  const r = mix((n >> 16) & 255)
  const g = mix((n >> 8) & 255)
  const b = mix(n & 255)
  return `rgb(${r}, ${g}, ${b})`
}

/**
 * A small picture of the product, drawn from the same shape and color as its 3D model on the shelf
 * (carton, tin, bottle or fruit). Pure SVG: no image files to download.
 */
export default function ProductImage({ product, className }: { product: Product; className?: string }) {
  const uid = useId().replace(/:/g, '')
  const c = product.color
  const side = `side-${uid}`
  const body = `body-${uid}`
  const ball = `ball-${uid}`

  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden focusable="false">
      <defs>
        <linearGradient id={body} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={shade(c, -0.22)} />
          <stop offset="0.45" stopColor={shade(c, 0.18)} />
          <stop offset="1" stopColor={shade(c, -0.32)} />
        </linearGradient>
        <radialGradient id={ball} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor={shade(c, 0.5)} />
          <stop offset="0.55" stopColor={c} />
          <stop offset="1" stopColor={shade(c, -0.35)} />
        </radialGradient>
        <linearGradient id={side} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={shade(c, -0.25)} />
          <stop offset="1" stopColor={shade(c, -0.4)} />
        </linearGradient>
      </defs>

      <ellipse cx="60" cy="108" rx="34" ry="5" fill="rgba(15, 23, 42, 0.18)" />

      {product.shape === 'box' && (
        <g>
          <polygon points="28,24 40,16 92,16 80,24" fill={shade(c, 0.35)} />
          <polygon points="80,24 92,16 92,98 80,106" fill={`url(#${side})`} />
          <rect x="28" y="24" width="52" height="82" rx="2" fill={c} />
          <rect x="28" y="24" width="52" height="10" fill={shade(c, -0.18)} />
          <rect x="34" y="46" width="40" height="40" rx="8" fill="rgba(255,255,255,0.92)" />
          <text x="54" y="74" fontSize="26" textAnchor="middle">
            {product.emoji}
          </text>
        </g>
      )}

      {product.shape === 'can' && (
        <g>
          <ellipse cx="60" cy="96" rx="24" ry="7" fill={shade(c, -0.35)} />
          <rect x="36" y="34" width="48" height="62" fill={`url(#${body})`} />
          <ellipse cx="60" cy="34" rx="24" ry="7" fill={shade(c, 0.4)} />
          <ellipse cx="60" cy="34" rx="19" ry="4.5" fill={shade(c, 0.15)} />
          <rect x="36" y="50" width="48" height="32" fill="rgba(255,255,255,0.9)" />
          <text x="60" y="73" fontSize="24" textAnchor="middle">
            {product.emoji}
          </text>
        </g>
      )}

      {product.shape === 'bottle' && (
        <g>
          <rect x="53" y="22" width="14" height="28" rx="3" fill={shade(c, -0.1)} />
          <rect x="51" y="13" width="18" height="11" rx="3" fill={shade(c, -0.45)} />
          <rect x="40" y="44" width="40" height="60" rx="11" fill={`url(#${body})`} />
          <rect x="43" y="60" width="34" height="30" rx="5" fill="rgba(255,255,255,0.92)" />
          <text x="60" y="82" fontSize="22" textAnchor="middle">
            {product.emoji}
          </text>
          <rect x="45" y="48" width="5" height="50" rx="2.5" fill="rgba(255,255,255,0.28)" />
        </g>
      )}

      {product.shape === 'carton' && (
        <g>
          <polygon points="34,42 46,24 74,24 86,42" fill={shade(c, 0.3)} />
          <rect x="46" y="19" width="28" height="6" rx="2" fill={shade(c, -0.15)} />
          <polygon points="86,42 98,36 98,104 86,106" fill={`url(#${side})`} />
          <rect x="34" y="42" width="52" height="64" fill={shade(c, 0.78)} />
          <rect x="34" y="82" width="52" height="24" fill={c} />
          <circle cx="60" cy="62" r="15" fill="rgba(255,255,255,0.95)" />
          <text x="60" y="69" fontSize="20" textAnchor="middle">
            {product.emoji}
          </text>
        </g>
      )}

      {(product.shape === 'jar' || product.shape === 'tin') && (
        <g>
          <ellipse cx="60" cy="102" rx="30" ry="6" fill={shade(c, -0.35)} />
          <rect x={product.shape === 'tin' ? 28 : 34} y={product.shape === 'tin' ? 50 : 44} width={product.shape === 'tin' ? 64 : 52} height={product.shape === 'tin' ? 52 : 58} fill={`url(#${body})`} />
          <rect x={product.shape === 'tin' ? 26 : 32} y={product.shape === 'tin' ? 40 : 34} width={product.shape === 'tin' ? 68 : 56} height="14" rx="3" fill={shade(c, -0.5)} />
          <rect x={product.shape === 'tin' ? 34 : 38} y={product.shape === 'tin' ? 62 : 58} width={product.shape === 'tin' ? 52 : 44} height="30" rx="5" fill="rgba(255,248,232,0.95)" />
          <text x="60" y={product.shape === 'tin' ? 84 : 80} fontSize="22" textAnchor="middle">
            {product.emoji}
          </text>
        </g>
      )}

      {product.shape === 'tube' && (
        <g>
          <rect x="38" y="18" width="44" height="12" rx="4" fill={shade(c, -0.55)} />
          <rect x="40" y="28" width="40" height="78" rx="3" fill={`url(#${body})`} />
          <rect x="44" y="52" width="32" height="34" rx="6" fill="rgba(255,255,255,0.92)" />
          <text x="60" y="77" fontSize="22" textAnchor="middle">
            {product.emoji}
          </text>
        </g>
      )}

      {(product.shape === 'bag' || product.shape === 'packet') && (
        <g>
          <polygon
            points="26,24 32,20 38,24 44,20 50,24 56,20 62,24 68,20 74,24 80,20 86,24 92,20 94,26 90,102 94,106 88,110 82,106 76,110 70,106 64,110 58,106 52,110 46,106 40,110 34,106 28,110 26,106 30,102"
            fill={`url(#${body})`}
          />
          <rect x="36" y="44" width="48" height="46" rx="9" fill="rgba(255,255,255,0.93)" />
          <text x="60" y="76" fontSize="28" textAnchor="middle">
            {product.emoji}
          </text>
        </g>
      )}

      {product.shape === 'produce' && (
        <g>
          <circle cx="60" cy="64" r="36" fill={`url(#${ball})`} />
          <ellipse cx="46" cy="48" rx="9" ry="6" fill="rgba(255,255,255,0.4)" transform="rotate(-30 46 48)" />
          <rect x="58" y="21" width="4" height="12" rx="2" fill="#6b4423" />
          <ellipse cx="70" cy="25" rx="10" ry="5" fill="#4d9a3f" transform="rotate(-25 70 25)" />
        </g>
      )}
    </svg>
  )
}
