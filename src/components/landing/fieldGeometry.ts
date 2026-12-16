// The measured site on the landing page: a real vacant lot by Fresno Yosemite International Airport's commercial area
// (chosen so the section reads for every trade, not only farming), on USDA NAIP aerial imagery
// (public domain; public/images/landing/site-3d.webp). The image covers this box exactly, in plain latitude /
// longitude (EPSG:4326), so a pixel maps straight to a coordinate.
// For a sharp image: the camera only ever shows the ground around the lot, so the image is that part of the NAIP export
// (1200 x 750 of its 2400 x 1500 pixels), upscaled 3x offline (lanczos + a light unsharp) instead of stretched by the browser.
export const IMAGE = {
  src: '/images/landing/site-3d.webp',
  srcSmall: '/images/landing/site-3d-1800.webp',
  width: 3600,
  height: 2250,
  west: -119.7300633,
  east: -119.7220633,
  south: 36.7695,
  north: 36.7735,
}

/** the lot's boundary in image pixels, clockwise from the north-west corner, traced along its curbs on a 50 px grid, to match the
 *  plot of land: the south edge follows the curb's curve with four points instead of two */
export const FIELD_PX: [number, number][] = [
  [1460, 803],
  [2095, 805],
  [2148, 1138],
  [2003, 1177],
  [1993, 1396],
  [1770, 1402],
  [1660, 1381],
  [1560, 1356],
  [1456, 1331],
]

/** the lot's corners (indexes into FIELD_PX): only these get a marker. The south edge's in-between points shape the curb's curve and
 *  stay unmarked, so the bottom edge is not crowded with markers */
export const CORNERS = [0, 1, 2, 3, 4, 8]

/** the app numbers measured points 1 to n (MeasurementOverlay): the page does the same */
export const POINT_NAMES = FIELD_PX.map((_, i) => `Point ${i + 1}`)

/** where the lot sits in the image (its middle), for the camera */
export const SITE_CENTER = {
  x: FIELD_PX.reduce((s, p) => s + p[0], 0) / FIELD_PX.length / IMAGE.width,
  y: FIELD_PX.reduce((s, p) => s + p[1], 0) / FIELD_PX.length / IMAGE.height,
}

export const pxToLatLng = ([x, y]: [number, number]) => ({
  lat: IMAGE.north - (y / IMAGE.height) * (IMAGE.north - IMAGE.south),
  lng: IMAGE.west + (x / IMAGE.width) * (IMAGE.east - IMAGE.west),
})

export const FIELD_COORDS = FIELD_PX.map(pxToLatLng)

const M_PER_DEG_LAT = 110_960 // at 36.7° N
const toMetres = (lat0: number) => {
  const mPerDegLng = 111_320 * Math.cos((lat0 * Math.PI) / 180)
  return ({ lat, lng }: { lat: number; lng: number }) => [lng * mPerDegLng, lat * M_PER_DEG_LAT] as const
}

/** area and perimeter from the points' coordinates (the app's measuring tool works the same way) */
export function fieldStats() {
  const lat0 = FIELD_COORDS.reduce((s, c) => s + c.lat, 0) / FIELD_COORDS.length
  const m = FIELD_COORDS.map(toMetres(lat0))
  let area2 = 0
  let perimeter = 0
  for (let i = 0; i < m.length; i++) {
    const [x1, y1] = m[i]
    const [x2, y2] = m[(i + 1) % m.length]
    area2 += x1 * y2 - x2 * y1
    perimeter += Math.hypot(x2 - x1, y2 - y1)
  }
  const sqM = Math.abs(area2) / 2
  return {
    acres: sqM / 4046.8564,
    sqft: sqM * 10.7639,
    perimeterFt: Math.round(perimeter * 3.28084),
  }
}

export const formatCoord = ({ lat, lng }: { lat: number; lng: number }) =>
  `${Math.abs(lat).toFixed(5)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lng).toFixed(5)}° ${lng >= 0 ? 'E' : 'W'}`
