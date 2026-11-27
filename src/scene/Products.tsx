import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { getProduct } from '../data/products'
import type { Product } from '../data/products'
import type { Vec3 } from './Box'
import { createPackageGeometry } from './packageGeometry'
import { createPackageMaterial } from './packageTextures'
import { specFor } from './packaging'
import { buildPlacements } from './shelfLayout'
import type { Placement } from './shelfLayout'

// ---------------------------------------------------------------------------
// Generic instanced items (used by the fresh produce table)
// ---------------------------------------------------------------------------

export interface Item {
  position: Vec3
  scale: Vec3
  color: THREE.Color
  productId?: string // links this 3D item to its entry in src/data/products.ts
}

export type InstancedShape = 'box' | 'cylinder' | 'sphere'

export function Instanced({ items, shape }: { items: Item[]; shape: InstancedShape }) {
  const ref = useRef<THREE.InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    items.forEach((it, i) => {
      dummy.position.set(...it.position)
      dummy.scale.set(...it.scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, it.color)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere() // needed for raycasting against the final instance positions
    mesh.geometry.computeBoundingBox()

    // the raycaster returns an instanceId, this maps it back to the product
    mesh.userData.productIds = items.map((it) => it.productId)
  }, [items, shape])

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} castShadow receiveShadow frustumCulled={false}>
      {shape === 'box' && <boxGeometry args={[1, 1, 1]} />}
      {shape === 'cylinder' && <cylinderGeometry args={[0.5, 0.5, 1, 16]} />}
      {shape === 'sphere' && <sphereGeometry args={[0.5, 14, 14]} />}
      <meshStandardMaterial roughness={0.55} metalness={0.05} />
    </instancedMesh>
  )
}

// ---------------------------------------------------------------------------
// Packaged groceries: ONE instanced mesh per product, with its own model and printed label
// ---------------------------------------------------------------------------

function PackageMesh({ product, placements }: { product: Product; placements: Placement[] }) {
  const ref = useRef<THREE.InstancedMesh>(null)

  // Geometry, label texture and material are built once per product and disposed when the store closes
  const assets = useMemo(() => {
    const geometry = createPackageGeometry(product.shape as never, specFor(product.id, product.shape))
    const { material, texture } = createPackageMaterial(product)
    return { geometry, material, texture }
  }, [product])

  useEffect(
    () => () => {
      assets.geometry.dispose()
      assets.material.dispose()
      assets.texture?.dispose()
    },
    [assets],
  )

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    placements.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z)
      dummy.rotation.set(0, p.rotY, 0)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
    mesh.userData.productId = product.id
  }, [placements, product])

  return (
    <instancedMesh
      ref={ref}
      args={[assets.geometry, assets.material, placements.length]}
      castShadow
      receiveShadow
      frustumCulled={false}
    />
  )
}

export default function Products() {
  const byProduct = useMemo(() => buildPlacements(), [])
  return (
    <>
      {Array.from(byProduct, ([id, placements]) => {
        const product = getProduct(id)
        return product ? <PackageMesh key={id} product={product} placements={placements} /> : null
      })}
    </>
  )
}
