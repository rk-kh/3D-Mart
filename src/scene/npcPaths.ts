// Where the store's shoppers are allowed to walk: a small graph laid over the real aisles and open floor.
// Every node and every straight line between two nodes sits in clear floor space (checked against the shelf,
// fridge, produce-table and counter positions in constants.ts), so a walker can never cross a shelf.

export type NodeKind = 'lane' | 'cross' | 'hall' | 'door' | 'pay' | 'produce' | 'out'

export interface PathNode {
  id: string
  x: number
  z: number
  kind: NodeKind
  lane?: 'A' | 'B' | 'C'
}

// Aisle centers and the spots next to each shelf face where a shopper stands to browse
export const LANES = {
  A: { x: -6.5, left: -8.3, right: -4.6 },
  B: { x: 0, left: -1.4, right: 1.4 },
  C: { x: 6.5, left: 4.6, right: 8.3 },
} as const

const LANE_Z = [-9, -4.5, 0.5] // browsing stops along each aisle
export const CROSS_Z = 4.6 // the open lane between the shelf ends and the checkout/produce area
export const NORTH_Z = -12 // the lane behind the shelves, in front of the fridges
export const DOOR_X = 0
export const DOOR_Z = 12.2
export const OUT_Z = 17.5

export const NODES: Record<string, PathNode> = {}
const edges: [string, string][] = []

function add(node: PathNode) {
  NODES[node.id] = node
}

;(['A', 'B', 'C'] as const).forEach((lane) => {
  const x = LANES[lane].x
  add({ id: `${lane}N`, x, z: NORTH_Z, kind: 'cross', lane })
  LANE_Z.forEach((z, i) => add({ id: `${lane}${i}`, x, z, kind: 'lane', lane }))
  add({ id: `${lane}3`, x, z: CROSS_Z, kind: 'cross', lane })
  edges.push([`${lane}N`, `${lane}0`], [`${lane}0`, `${lane}1`], [`${lane}1`, `${lane}2`], [`${lane}2`, `${lane}3`])
})
edges.push(['AN', 'BN'], ['BN', 'CN'], ['A3', 'B3'], ['B3', 'C3'])

add({ id: 'P', x: -5.5, z: 6.2, kind: 'produce' }) // in front of the fruit table, facing it
add({ id: 'Hm', x: 0, z: 8.6, kind: 'hall' })
add({ id: 'H1', x: -2.4, z: 10.3, kind: 'hall' })
add({ id: 'H2', x: 2.4, z: 10.3, kind: 'hall' })
add({ id: 'Q', x: 4.6, z: 9.0, kind: 'pay' }) // waiting at the checkout counter
add({ id: 'Dn', x: DOOR_X, z: DOOR_Z, kind: 'door' })
add({ id: 'Out', x: DOOR_X, z: OUT_Z, kind: 'out' })
edges.push(['A3', 'P'], ['B3', 'Hm'], ['Hm', 'H1'], ['Hm', 'H2'], ['H2', 'Q'], ['Hm', 'Dn'], ['Dn', 'Out'], ['H1', 'Dn'])

export const NEIGHBORS: Record<string, string[]> = {}
for (const id of Object.keys(NODES)) NEIGHBORS[id] = []
for (const [a, b] of edges) {
  NEIGHBORS[a].push(b)
  NEIGHBORS[b].push(a)
}

// While the entrance animation plays, walkers keep off the middle of the store (the shopper walks down x = 0)
export const CENTER_NODES = new Set(['B2', 'B3', 'Hm', 'Dn', 'Out', 'H1', 'H2'])

// Some places are visited more often than others: the checkout, the produce table and the entrance hall
const WEIGHT: Record<string, number> = { Hm: 2, Q: 3, P: 2 }

export function pickNext(current: string, previous: string | null, rand: () => number, avoidCenter: boolean, canLeave: boolean): string {
  let options = NEIGHBORS[current].filter((id) => id !== previous)
  if (options.length === 0) options = NEIGHBORS[current]
  if (avoidCenter) {
    const safe = options.filter((id) => !CENTER_NODES.has(id))
    options = safe.length ? safe : NEIGHBORS[current].filter((id) => !CENTER_NODES.has(id))
  }
  if (!canLeave) options = options.filter((id) => id !== 'Dn') // only leave when the walker decided to
  if (options.length === 0) options = NEIGHBORS[current].filter((id) => id !== 'Dn')
  const weighted = options.flatMap((id) => Array<string>(WEIGHT[id] ?? 1).fill(id))
  return weighted[Math.floor(rand() * weighted.length)]
}

// The list of routes (used by tests to check that every route is clear of the shelves)
export function edgeList(): [string, string][] {
  return edges.slice()
}
