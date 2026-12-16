// The measured site's 3D scene: the page's scroll timeline writes these values, the scene
// (SiteScene3D) reads them every frame and eases its camera toward them. The defaults are the finished scene (what reduced motion shows).
export const siteState = {
  /** the camera's orbit around the lot (degrees; 0 = looking north) */
  az: -64,
  /** the camera's height above the ground (degrees; 90 = straight down) */
  el: 32,
  /** the camera's distance from the lot's middle (metres) */
  dist: 700,
  /** where the lot's middle sits in the scene's frame (fractions of its width and height; wide screens only, narrow screens centre it) */
  sx: 0.62,
  sy: 0.62,
  /** how much of the boundary is traced (0 to 1); each corner lights up as the line reaches it */
  line: 1,
  /** the night grade on the ground around the lot (0 to 1) */
  grade: 1,
  /** the lot's own darkness before the line closes (1 = as dark as the ground around it) */
  cover: 0,
  /** the survey grid and contours inside the lot (0 to 1) */
  fill: 1,
  /** the walls standing on the boundary (0 to 1: their height) */
  walls: 1,
  /** the band of light passing over the lot (its position across the lot, -0.3 to 1.3; outside that range it is not seen) */
  scan: -1,
  /** extra haze over everything (0 to 1): the camera diving through it from altitude */
  haze: 0,
  /** how far the place has appeared (0 to 1): a ring of light runs out from the lot, leaving a survey drawing (building
   *  outlines, a faint grid) with the photograph developing in behind it; 1 = all of it, as a photograph */
  reveal: 1,
  /** the page's travelling lines (the founders' field) bring back the photograph's colour where they cross the map (0 to 1) */
  lines: 0,
}

export type SiteState = typeof siteState
