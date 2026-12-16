// The light on each founder's face, for the field's rings to draw the face with (LiveContours, drive.portrait): read
// from the cut-out portraits (800 x 1000) in the browser, as 0 to 1 over the face's own range of light, row by row, each pixel as [light, how much of the person is there].

const W = 800
const H = 1000
const DETAIL = 1.3 // how much of the face's local light is added back (0 = none)
// (against grain and jagged lines: the lines are sampled about every 5 px, so finer light than that only breaks them up; it is
// smoothed away before the detail is added back, which used to sharpen the photo's noise too)
const SMOOTH = 2.6
const DETAIL_BLUR = 14 // the surroundings it is measured against (px)

/** the light on a face (0 to 1, over the portrait's 800 x 1000), from its cut-out portrait */
export async function toneMap(src: string): Promise<Float32Array> {
  const img = new Image()
  img.src = src
  await img.decode()
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const c = cv.getContext('2d', { willReadFrequently: true })
  if (!c) return new Float32Array(W * H)
  c.filter = 'blur(1px)'
  c.drawImage(img, 0, 0, W, H)
  const d = c.getImageData(0, 0, W, H).data
  c.clearRect(0, 0, W, H)
  c.filter = `blur(${SMOOTH}px)`
  c.drawImage(img, 0, 0, W, H)
  const ds = c.getImageData(0, 0, W, H).data
  // the face's detail (the photo's own lighting gives the face its contour): the light against
  // its own surroundings (a broad blur of it), added back so the brow, eyes, nose, cheekbones and mouth stand out
  c.clearRect(0, 0, W, H)
  c.filter = `blur(${DETAIL_BLUR}px)`
  c.drawImage(img, 0, 0, W, H)
  const db = c.getImageData(0, 0, W, H).data
  c.filter = 'none'
  const lum = new Float32Array(W * H)
  const hist = new Uint32Array(256)
  let count = 0
  for (let i = 0, p = 0; i < W * H; i++, p += 4) {
    const a = d[p + 3] / 255
    const l0 = (0.2126 * ds[p] + 0.7152 * ds[p + 1] + 0.0722 * ds[p + 2]) / 255 // (the outline, a, keeps its own sharper edge)
    const lb = (0.2126 * db[p] + 0.7152 * db[p + 1] + 0.0722 * db[p + 2]) / 255
    // (only where the blur is mostly the person: at the cut-out's edge the blur takes in the dark around it)
    const l = db[p + 3] > 200 ? Math.min(1, Math.max(0, l0 + DETAIL * (l0 - lb))) : l0
    lum[i] = a > 0 ? l * Math.min(1, a * 1.2) : 0
    if (a > 0.8) {
      hist[Math.min(255, Math.round(l * 255))]++
      count++
    }
  }
  // the face's own range (the darkest 4% to the brightest 1%), so both faces read alike
  const q = (f: number) => {
    let acc = 0
    for (let v = 0; v < 256; v++) {
      acc += hist[v]
      if (acc >= f * count) return v / 255
    }
    return 1
  }
  const lo = q(0.04)
  const hi = Math.max(lo + 0.01, q(0.99))
  // per pixel, two values: the light (0 to 1) and how much of the person is there (the cut-out's own soft edge, 0 to 1), so the face's
  // ridges fade out with the photo's edge rather than stopping on a hard line
  const out = new Float32Array(W * H * 2)
  for (let i = 0; i < W * H; i++) {
    const al = d[i * 4 + 3] / 255
    if (al < 0.02) continue
    const a = Math.min(1, al * 1.2)
    out[i * 2] = Math.min(1, Math.max(0, (lum[i] / Math.max(0.05, a) - lo) / (hi - lo)))
    out[i * 2 + 1] = Math.min(1, Math.max(0, (al - 0.05) / 0.7))
  }
  return out
}
