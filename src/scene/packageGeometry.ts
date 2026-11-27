import * as THREE from 'three'
import type { PackKind } from '../data/products'
import { LABEL_RANGE, labelV, swatchUV } from './packLayout'
import type { Swatch } from './packLayout'
import type { PackSpec } from './packaging'

type V3 = [number, number, number]
type UV = [number, number]

// Builds flat-shaded geometry from quads/triangles and flips any face that points inward
class Mesher {
  positions: number[] = []
  uvs: number[] = []
  center: THREE.Vector3

  constructor(center: THREE.Vector3) {
    this.center = center
  }

  private push(points: V3[], uvs: UV[]) {
    const [a, b, c] = points.map((p) => new THREE.Vector3(...p))
    const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a))
    const centroid = new THREE.Vector3()
    points.forEach((p) => centroid.add(new THREE.Vector3(...p)))
    centroid.divideScalar(points.length)
    const flip = normal.dot(centroid.sub(this.center)) < 0
    const order = points.map((_, i) => i)
    if (flip) order.reverse()
    const tri = points.length === 4 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]]
    for (const t of tri) {
      for (const k of t) {
        const i = order[k]
        this.positions.push(...points[i])
        this.uvs.push(...uvs[i])
      }
    }
  }

  quad(a: V3, b: V3, c: V3, d: V3, uvs: UV[]) {
    this.push([a, b, c, d], uvs)
  }

  tri(a: V3, b: V3, c: V3, uvs: UV[]) {
    this.push([a, b, c], uvs)
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2))
    g.computeVertexNormals()
    return g
  }
}

const flat = (s: Swatch): UV[] => {
  const uv = swatchUV(s)
  return [uv, uv, uv, uv]
}
const FRONT_UV: UV[] = [[0, labelV(0)], [1, labelV(0)], [1, labelV(1)], [0, labelV(1)]]

// Cereal / biscuit / tea box
function boxGeometry({ w, h, d }: PackSpec): THREE.BufferGeometry {
  const hx = w / 2, hz = d / 2
  const m = new Mesher(new THREE.Vector3(0, h / 2, 0))
  m.quad([-hx, 0, hz], [hx, 0, hz], [hx, h, hz], [-hx, h, hz], FRONT_UV) // front: the printed label
  m.quad([hx, 0, -hz], [-hx, 0, -hz], [-hx, h, -hz], [hx, h, -hz], flat('body'))
  m.quad([-hx, 0, -hz], [-hx, 0, hz], [-hx, h, hz], [-hx, h, -hz], flat('body'))
  m.quad([hx, 0, hz], [hx, 0, -hz], [hx, h, -hz], [hx, h, hz], flat('body'))
  m.quad([-hx, h, hz], [hx, h, hz], [hx, h, -hz], [-hx, h, -hz], flat('top'))
  m.quad([-hx, 0, -hz], [hx, 0, -hz], [hx, 0, hz], [-hx, 0, hz], flat('dark'))
  return m.build()
}

// Gable-top milk / juice carton: a box with a pitched roof
function cartonGeometry({ w, h, d, roof }: PackSpec): THREE.BufferGeometry {
  const hx = w / 2, hz = d / 2
  const roofH = roof ?? Math.min(0.045, h * 0.18)
  const bodyH = h - roofH
  const m = new Mesher(new THREE.Vector3(0, h / 2, 0))
  m.quad([-hx, 0, hz], [hx, 0, hz], [hx, bodyH, hz], [-hx, bodyH, hz], FRONT_UV)
  m.quad([hx, 0, -hz], [-hx, 0, -hz], [-hx, bodyH, -hz], [hx, bodyH, -hz], flat('body'))
  m.quad([-hx, 0, -hz], [-hx, 0, hz], [-hx, bodyH, hz], [-hx, bodyH, -hz], flat('body'))
  m.quad([hx, 0, hz], [hx, 0, -hz], [hx, bodyH, -hz], [hx, bodyH, hz], flat('body'))
  m.quad([-hx, 0, -hz], [hx, 0, -hz], [hx, 0, hz], [-hx, 0, hz], flat('dark'))
  // roof slopes + triangular gable ends
  m.quad([-hx, bodyH, hz], [hx, bodyH, hz], [hx, h, 0], [-hx, h, 0], flat('top'))
  m.quad([hx, bodyH, -hz], [-hx, bodyH, -hz], [-hx, h, 0], [hx, h, 0], flat('top'))
  const bodyUV = swatchUV('body')
  m.tri([-hx, bodyH, hz], [-hx, bodyH, -hz], [-hx, h, 0], [bodyUV, bodyUV, bodyUV])
  m.tri([hx, bodyH, -hz], [hx, bodyH, hz], [hx, h, 0], [bodyUV, bodyUV, bodyUV])
  // a thin sealing fin along the ridge
  const fin = Math.min(0.012, h * 0.05)
  m.quad([-hx, h, 0], [hx, h, 0], [hx, h + fin, 0.002], [-hx, h + fin, 0.002], flat('top'))
  m.quad([hx, h, -0.002], [-hx, h, -0.002], [-hx, h + fin, -0.002], [hx, h + fin, -0.002], flat('top'))
  return m.build()
}

// Soft pillow-shaped bags and packets (rice, flour, chips, bread...)
function pillowGeometry({ w, h, d }: PackSpec, crimped: boolean): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d, 10, 18, 2)
  const pos = g.attributes.position as THREE.BufferAttribute
  const nor = g.attributes.normal as THREE.BufferAttribute
  const uv = g.attributes.uv as THREE.BufferAttribute

  for (let i = 0; i < pos.count; i++) {
    const nz = nor.getZ(i)
    // texture mapping: printed front, plain colors elsewhere
    if (nz > 0.5) {
      uv.setXY(i, uv.getX(i), labelV(uv.getY(i)))
    } else {
      const sw: Swatch = nz < -0.5 ? 'body' : nor.getY(i) > 0.5 ? 'top' : nor.getY(i) < -0.5 ? 'dark' : 'body'
      const [u, v] = swatchUV(sw)
      uv.setXY(i, u, v)
    }
    // shape: thickest in the middle, pinched at the sealed ends and slimmer toward the sides
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    const nx = x / (w / 2), ny = y / (h / 2)
    const bulge = crimped ? 1 - Math.pow(Math.abs(ny), 3) : 1 - Math.pow(Math.abs(ny), 8)
    let nzp = z * Math.max(0.05, bulge) * (1 - 0.28 * nx * nx)
    if (crimped && Math.abs(ny) > 0.86) nzp += Math.sign(z || 1) * 0.0022 * Math.sin(x * 240) // crimped seal
    pos.setZ(i, nzp)
  }
  g.computeVertexNormals()
  return g
}

// Bottles, cans, jars, tins and tubes: a profile turned around the vertical axis
interface ProfilePoint {
  r: number
  y: number
  sw?: Swatch // plain color from the swatch strip
  t?: number // or: printed label (0 = bottom edge of the label, 1 = top edge)
}

const E = 0.0006 // tiny gap so the label edge and the plain color get separate vertices

function profileFor(kind: PackKind, w: number, h: number): ProfilePoint[] {
  const r = w / 2
  const [t0, t1] = LABEL_RANGE[kind as keyof typeof LABEL_RANGE]
  const y0 = h * t0, y1 = h * t1

  switch (kind) {
    case 'bottle':
      return [
        { r: 0, y: 0, sw: 'body' }, { r: r * 0.8, y: 0, sw: 'body' }, { r: r * 0.96, y: h * 0.012, sw: 'body' },
        { r, y: h * 0.035, sw: 'body' }, { r, y: y0 - E, sw: 'body' },
        { r, y: y0, t: 0 }, { r, y: y1, t: 1 },
        { r, y: y1 + E, sw: 'body' }, { r: r * 0.98, y: h * 0.64, sw: 'body' }, { r: r * 0.86, y: h * 0.72, sw: 'body' },
        { r: r * 0.6, y: h * 0.78, sw: 'body' }, { r: r * 0.36, y: h * 0.83, sw: 'body' }, { r: r * 0.36, y: h * 0.865, sw: 'body' },
        { r: r * 0.44, y: h * 0.865 + E, sw: 'cap' }, { r: r * 0.42, y: h * 0.885, sw: 'cap' }, { r: r * 0.42, y: h * 0.975, sw: 'cap' },
        { r: r * 0.37, y: h, sw: 'top' }, { r: 0, y: h, sw: 'top' },
      ]
    case 'can':
      return [
        { r: 0, y: 0, sw: 'dark' }, { r: r * 0.86, y: 0, sw: 'dark' }, { r: r * 0.88, y: h * 0.02, sw: 'cap' },
        { r, y: h * 0.045, sw: 'body' }, { r, y: y0 - E, sw: 'body' },
        { r, y: y0, t: 0 }, { r, y: y1, t: 1 },
        { r, y: y1 + E, sw: 'body' }, { r: r * 0.97, y: h * 0.95, sw: 'cap' }, { r: r * 0.88, y: h * 0.985, sw: 'cap' },
        { r: r * 0.86, y: h, sw: 'top' }, { r: 0, y: h, sw: 'top' },
      ]
    case 'jar':
      return [
        { r: 0, y: 0, sw: 'body' }, { r: r * 0.9, y: 0, sw: 'body' }, { r, y: h * 0.03, sw: 'body' }, { r, y: y0 - E, sw: 'body' },
        { r, y: y0, t: 0 }, { r, y: y1, t: 1 },
        { r, y: y1 + E, sw: 'body' }, { r, y: h * 0.84, sw: 'body' },
        { r: r * 1.06, y: h * 0.84 + E, sw: 'cap' }, { r: r * 1.06, y: h * 0.985, sw: 'cap' }, { r: r * 0.98, y: h, sw: 'top' }, { r: 0, y: h, sw: 'top' },
      ]
    case 'tin':
      return [
        { r: 0, y: 0, sw: 'dark' }, { r: r * 0.94, y: 0, sw: 'dark' }, { r, y: h * 0.03, sw: 'body' }, { r, y: y0 - E, sw: 'body' },
        { r, y: y0, t: 0 }, { r, y: y1, t: 1 },
        { r, y: y1 + E, sw: 'body' }, { r, y: h * 0.86, sw: 'body' },
        { r: r * 1.04, y: h * 0.86 + E, sw: 'cap' }, { r: r * 1.04, y: h * 0.975, sw: 'cap' }, { r: r * 0.96, y: h, sw: 'top' }, { r: 0, y: h, sw: 'top' },
      ]
    default: // tube
      return [
        { r: 0, y: 0, sw: 'dark' }, { r: r * 0.9, y: 0, sw: 'dark' }, { r, y: h * 0.015, sw: 'body' }, { r, y: y0 - E, sw: 'body' },
        { r, y: y0, t: 0 }, { r, y: y1, t: 1 },
        { r, y: y1 + E, sw: 'cap' }, { r: r * 1.03, y: h * 0.905, sw: 'cap' }, { r: r * 1.03, y: h * 0.985, sw: 'cap' },
        { r: r * 0.9, y: h, sw: 'top' }, { r: 0, y: h, sw: 'top' },
      ]
  }
}

function roundGeometry(kind: PackKind, { w, h }: PackSpec): THREE.BufferGeometry {
  const SEGMENTS = 28
  const points = profileFor(kind, w, h)
  const g = new THREE.LatheGeometry(points.map((p) => new THREE.Vector2(p.r, p.y)), SEGMENTS)
  const uv = g.attributes.uv as THREE.BufferAttribute
  const n = points.length

  // LatheGeometry orders vertices ring by ring: index = ring * points + point
  for (let ring = 0; ring <= SEGMENTS; ring++) {
    for (let j = 0; j < n; j++) {
      const p = points[j]
      const index = ring * n + j
      if (p.t !== undefined) {
        // label: centered on the front (+Z), wrapping all the way round (the texture repeats)
        uv.setXY(index, ring / SEGMENTS + 0.5, labelV(p.t))
      } else {
        const [u, v] = swatchUV(p.sw ?? 'body')
        uv.setXY(index, u, v)
      }
    }
  }
  return g
}

// Every product geometry is centered on its own middle, with the printed front facing +Z
export function createPackageGeometry(kind: PackKind, spec: PackSpec): THREE.BufferGeometry {
  let g: THREE.BufferGeometry
  switch (kind) {
    case 'box':
      g = boxGeometry(spec)
      break
    case 'carton':
      g = cartonGeometry(spec)
      break
    case 'bag':
      g = pillowGeometry(spec, false)
      break
    case 'packet':
      g = pillowGeometry(spec, true)
      break
    default:
      g = roundGeometry(kind, spec)
  }
  g.center()
  g.computeBoundingBox()
  g.computeBoundingSphere()
  return g
}
