import * as THREE from 'three'

export function makeSignTexture(title: string, subtitle: string, bg: string) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 340
  const g = c.getContext('2d')!

  g.fillStyle = bg
  g.fillRect(0, 0, 1024, 340)
  g.fillStyle = 'rgba(255,255,255,0.18)'
  g.fillRect(0, 0, 1024, 16)
  g.fillRect(0, 324, 1024, 16)

  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#ffffff'

  g.font = '600 46px "Segoe UI", Arial, sans-serif'
  g.fillText(subtitle.toUpperCase(), 512, 88)

  let size = 120
  do {
    g.font = `800 ${size}px "Segoe UI", Arial, sans-serif`
    size -= 4
  } while (g.measureText(title).width > 940 && size > 40)
  g.fillText(title, 512, 205)

  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

export function makeFloorTexture(width: number, depth: number) {
  const size = 256
  const half = size / 2
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const g = c.getContext('2d')!

  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      g.fillStyle = (i + j) % 2 === 0 ? '#e9edf0' : '#cdd5dc'
      g.fillRect(i * half, j * half, half, half)
    }
  }
  g.strokeStyle = 'rgba(0,0,0,0.08)'
  g.lineWidth = 2
  g.strokeRect(0, 0, size, size)
  g.beginPath()
  g.moveTo(half, 0)
  g.lineTo(half, size)
  g.moveTo(0, half)
  g.lineTo(size, half)
  g.stroke()

  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(width / 2, depth / 2) // each canvas = 2m x 2m (four 1m tiles)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
