// Can this browser run the 3D store at all? (Some locked-down or very old devices cannot.)
export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext() // give the test context back right away
    return true
  } catch {
    return false
  }
}
