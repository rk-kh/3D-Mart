import type { PackKind } from '../data/products'

// Every package gets ONE texture. Its top part is the printed label, its bottom strip holds four plain
// color swatches (body, cap/lid, top, shadow) that the non-label parts of the model sample.
export const STRIP = 0.125 // bottom fraction of the texture used for swatches

export const SWATCH = { body: 0, cap: 1, top: 2, dark: 3 } as const
export type Swatch = keyof typeof SWATCH

export const swatchUV = (s: Swatch): [number, number] => [(SWATCH[s] + 0.5) / 4, STRIP / 2]

// v coordinate inside the label region, t = 0 (bottom of label) to 1 (top of label)
export const labelV = (t: number) => STRIP + t * (1 - STRIP)

export const isRound = (kind: PackKind) => kind === 'bottle' || kind === 'can' || kind === 'jar' || kind === 'tin' || kind === 'tube'

// Where the printed label sits on round packages, as fractions of the height (bottom, top)
export const LABEL_RANGE: Record<'bottle' | 'can' | 'jar' | 'tin' | 'tube', [number, number]> = {
  bottle: [0.06, 0.58],
  can: [0.06, 0.92],
  jar: [0.07, 0.8],
  tin: [0.08, 0.82],
  tube: [0.04, 0.9],
}

// Texture size that keeps the printed art undistorted on the model
export function canvasSize(kind: PackKind, w: number, h: number): { width: number; height: number } {
  if (isRound(kind)) {
    const [t0, t1] = LABEL_RANGE[kind as keyof typeof LABEL_RANGE]
    const aspect = (Math.PI * w) / (h * (t1 - t0)) // wraps all the way around
    const width = 512
    const height = Math.round(Math.min(640, Math.max(200, width / aspect / (1 - STRIP))))
    return { width, height }
  }
  const aspect = w / h
  const width = 256
  const height = Math.round(Math.min(768, Math.max(180, width / aspect / (1 - STRIP))))
  return { width, height }
}
