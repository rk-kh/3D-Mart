import * as THREE from 'three'
import type { Product } from '../data/products'
import { renderPackageCanvas } from './labelArt'
import { isRound } from './packLayout'
import type { PackKind } from '../data/products'

// How shiny each kind of package is
const FINISH: Record<PackKind, { roughness: number; metalness: number }> = {
  box: { roughness: 0.85, metalness: 0 },
  carton: { roughness: 0.6, metalness: 0 },
  bag: { roughness: 0.75, metalness: 0 },
  packet: { roughness: 0.4, metalness: 0.05 },
  bottle: { roughness: 0.22, metalness: 0 },
  jar: { roughness: 0.3, metalness: 0 },
  can: { roughness: 0.38, metalness: 0.45 },
  tin: { roughness: 0.4, metalness: 0.4 },
  tube: { roughness: 0.5, metalness: 0.1 },
}

export interface PackageMaterial {
  material: THREE.MeshStandardMaterial
  texture: THREE.CanvasTexture | null
}

// One material (and one generated texture) per product. The caller owns it and must dispose it.
export function createPackageMaterial(product: Product): PackageMaterial {
  const kind = product.shape as PackKind
  const finish = FINISH[kind] ?? FINISH.box
  const canvas = renderPackageCanvas(product)

  if (!canvas) {
    return { material: new THREE.MeshStandardMaterial({ color: product.color, ...finish }), texture: null }
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  // Round labels wrap all the way around, so the texture must repeat horizontally
  texture.wrapS = isRound(kind) ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping

  return { material: new THREE.MeshStandardMaterial({ map: texture, ...finish }), texture }
}
