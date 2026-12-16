import { useEffect, useRef, useState } from 'react'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  EdgesGeometry,
  ExtrudeGeometry,
  FramebufferTexture,
  HemisphereLight,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  RingGeometry,
  Scene,
  ShaderMaterial,
  Shape,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector4,
  WebGLRenderer,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import FieldStage from './FieldStage'
import { CORNERS, FIELD_PX, IMAGE, SITE_CENTER } from './fieldGeometry'
import { SITE_BUILDINGS } from './siteBuildings'
import { siteState } from './siteState'

// The measured site as a real 3D scene, built with three.js. The aerial photo is the ground; the buildings around the lot stand up as real blocks (their roofs
// traced from the photo, siteBuildings.ts, and wearing it) under a low light with soft shadows; the ground around the lot is graded to a cool night while the
// lot keeps its own colour; the boundary is a glowing line traced on the ground, each corner lights up with a ping, glass walls rise
// on the boundary and a band of light sweeps the lot. The page's scroll timeline only sets values (siteState); the camera eases toward
// them every frame with a slight hand-held drift, so it moves like a camera, not like a scroll bar. Everything fades into the page
// at the edges (the canvas is see-through there, so the page's own contour lines carry on under it). How the place first appears,
// matching the look of the page: from the lot's middle a thin ring of light runs out over the ground,
// leaving the district drawn the way the page draws, hairline building outlines on a faint survey grid, and the photograph develops
// in behind it (siteState.reveal). Units are metres: x east, z south, y up, centred on the lot.

// ---- where things are, in metres ----
const LAT0 = (IMAGE.north + IMAGE.south) / 2
const GROUND_W = (IMAGE.east - IMAGE.west) * 111_320 * Math.cos((LAT0 * Math.PI) / 180)
const GROUND_H = (IMAGE.north - IMAGE.south) * 110_960
const MX = GROUND_W / IMAGE.width
const MZ = GROUND_H / IMAGE.height
const CXP = SITE_CENTER.x * IMAGE.width
const CZP = SITE_CENTER.y * IMAGE.height
const toWorld = ([x, y]: [number, number]): [number, number] => [(x - CXP) * MX, (y - CZP) * MZ]
const IMG0 = toWorld([0, 0])
const LOT = FIELD_PX.map(toWorld)
const LOT_PAD = 6
const LOT_X0 = Math.min(...LOT.map((p) => p[0])) - LOT_PAD
const LOT_Z0 = Math.min(...LOT.map((p) => p[1])) - LOT_PAD
const LOT_W = Math.max(...LOT.map((p) => p[0])) + LOT_PAD - LOT_X0
const LOT_H = Math.max(...LOT.map((p) => p[1])) + LOT_PAD - LOT_Z0
/** the ground fades into the page beyond this ellipse (metres from the lot's middle, x and z): inside the photo on every side */
const FADE = new Vector2(Math.min(-IMG0[0], GROUND_W + IMG0[0]) * 0.94, Math.min(-IMG0[1], GROUND_H + IMG0[1]) * 0.94)
const WALL_H = 7
/** the reveal: how far the ring runs (to the farthest corner of the faded ground) and how far the photograph trails behind it */
const R_END = Math.hypot(FADE.x, FADE.y)
// how far a ground point is from the landing point, in the reveal's own shape: a rounded rectangle with the photograph's proportions,
// so the ring, the drawing and the photograph all open in the same shape the photograph ends in. Needs uniform vec2 uFade
const REACH = /* glsl */ `
float reach(vec2 p) {
  vec2 q = abs(p) / uFade;
  return pow(pow(q.x, 3.5) + pow(q.y, 3.5), 1.0 / 3.5) * uFade.x;
}`
/** the survey sheet's reach: well beyond the photograph, so the drawing fills the screen */
const R_SHEET = R_END * 2.6
/** the shared frame's reach: ring, grid, drawing and photo all end here */
const R_FRAME = FADE.x * 1.04
const smoothstep01 = (x: number) => {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}

/** where along the boundary (0 to 1) each corner is, and the boundary's length */
const loop = [...LOT, LOT[0]]
const segLen = loop.slice(1).map((p, i) => Math.hypot(p[0] - loop[i][0], p[1] - loop[i][1]))
const PERIM = segLen.reduce((a, b) => a + b, 0)
const AT: number[] = [0]
for (const l of segLen) AT.push(AT[AT.length - 1] + l / PERIM)
const pointAt = (f: number): [number, number] => {
  const d = Math.min(Math.max(f, 0), 1) * PERIM
  let run = 0
  for (let i = 0; i < segLen.length; i++) {
    if (run + segLen[i] >= d) {
      const t = (d - run) / segLen[i]
      return [loop[i][0] + (loop[i + 1][0] - loop[i][0]) * t, loop[i][1] + (loop[i + 1][1] - loop[i][1]) * t]
    }
    run += segLen[i]
  }
  return loop[loop.length - 1]
}

// ---- shaders shared by the ground and the buildings ----
const COMMON = /* glsl */ `
uniform sampler2D uPhoto;
uniform sampler2D uMask;
uniform sampler2D uOverlay;
uniform vec2 uImg0;
uniform vec2 uImgSize;
uniform vec2 uLot0;
uniform vec2 uLotSize;
uniform vec2 uFade;
uniform vec3 uBg;
uniform vec2 uHaze;
uniform float uGrade;
uniform float uCover;
uniform float uFill;
uniform float uScan;
uniform float uFog;
uniform float uDraw;
uniform float uDev;
uniform vec3 uInk;
uniform vec3 uGlow;
uniform sampler2D uLines;
uniform float uLinesOn;
uniform vec4 uLineRect;
uniform float uLineDpr;
uniform vec2 uLineView;
#define LINE_VW uLineView.x
#define LINE_VH uLineView.y
varying vec3 vWPos;
// the page's lines over this pixel: the founders' field canvas covers the window; this canvas sits at uLineRect.xy in it.
// A few taps around the pixel, so the line is a little wider and soft
float linesAt() {
  if (uLinesOn < 0.001) return 0.0;
  vec2 css = vec2(gl_FragCoord.x, uLineRect.w * uLineDpr - gl_FragCoord.y) / uLineDpr;
  vec2 scr = uLineRect.xy + css;
  vec2 uv = vec2(scr.x / LINE_VW, 1.0 - scr.y / LINE_VH);
  vec2 px = vec2(1.0 / LINE_VW, 1.0 / LINE_VH);
  // one clean, soft line (taps 2 px out would draw each line as two or three thin ones): the pixel and its four neighbours, so the
  // strand is about 2 px wide with soft edges
  float a = texture2D(uLines, uv).a * 0.5;
  a += texture2D(uLines, uv + vec2(px.x, 0.0)).a * 0.125;
  a += texture2D(uLines, uv - vec2(px.x, 0.0)).a * 0.125;
  a += texture2D(uLines, uv + vec2(0.0, px.y)).a * 0.125;
  a += texture2D(uLines, uv - vec2(0.0, px.y)).a * 0.125;
  return smoothstep(0.0, 0.35, a) * uLinesOn;
}
varying float vUp;
vec2 photoUv(vec2 xz) { vec2 t = (xz - uImg0) / uImgSize; return vec2(t.x, 1.0 - t.y); }
vec2 lotUv(vec2 xz) { vec2 t = (xz - uLot0) / uLotSize; return vec2(t.x, 1.0 - t.y); }
float lotMask(vec2 xz) {
  vec2 l = lotUv(xz);
  if (l.x < 0.0 || l.y < 0.0 || l.x > 1.0 || l.y > 1.0) return 0.0;
  return texture2D(uMask, l).r;
}
vec3 nightOf(vec3 c) {
  float y = dot(c, vec3(0.299, 0.587, 0.114));
  return mix(vec3(y), c, 0.32) * vec3(0.76, 0.85, 1.0) * 0.8;
}
/** how much of the page shows through here (0 to 1): the edges, the haze of distance, the dive's haze */
float pageFade(vec3 wpos) {
  // a rounded rectangle, not an oval: the photograph keeps its corners and fills more of
  // the view, its edges feathering softly into the page
  vec2 q = abs(wpos.xz / uFade);
  // a crisper edge, so the
  // photo, the drawing and the ring all end on the same rounded rectangle
  float edge = smoothstep(0.8, 1.0, pow(pow(q.x, 3.5) + pow(q.y, 3.5), 1.0 / 3.5));
  float haze = smoothstep(uHaze.x, uHaze.y, distance(cameraPosition, wpos)) * 0.55;
  return max(max(edge, haze), uFog);
}
${REACH}
/** how far the photograph has developed here (0 to 1), behind the reveal ring */
float developed(vec3 wpos) {
  float soft = 30.0 + uDev * 0.55; // a long feathered edge, so the photo never reads as a patch
  return 1.0 - smoothstep(uDev - soft, uDev, reach(wpos.xz));
}
/** an anti-aliased line at every whole value of x (1 on the line, 0 between) */
float line1(float x) {
  return 1.0 - min(abs(fract(x - 0.5) - 0.5) / max(fwidth(x), 1e-4), 1.0);
}
`
const VERT_DECL = /* glsl */ `varying vec3 vWPos;\nvarying float vUp;\n`
const VERT_BODY = /* glsl */ `
vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vUp = normalize(mat3(modelMatrix) * objectNormal).y;
`

type Uniforms = Record<string, { value: unknown }>

function patch(shader: WebGLProgramParametersWithUniforms, uniforms: Uniforms, surface: string, post: string) {
  Object.assign(shader.uniforms, uniforms)
  shader.vertexShader = VERT_DECL + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_BODY)
  shader.fragmentShader = COMMON + shader.fragmentShader
    .replace('#include <map_fragment>', surface)
    // after the colour has been converted for the screen: the reveal, and the fade into the page (written premultiplied: the canvas is
    // see-through, so the page itself shows where the scene fades)
    .replace('#include <fog_fragment>', post)
}

// the ground and the buildings after lighting: only where the photograph has developed (ahead of it the survey sheet draws the grid and
// the buildings are drawn as outlines, which they hide behind them)
const PHOTO_POST = /* glsl */ `{
  float a = developed(vWPos) * (1.0 - pageFade(vWPos));
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}`
// the buildings ahead of the photograph are drafted volumes: a faint ink wash, the roofs hatched at 45 degrees and the walls ruled with their floor lines, under the outlines; behind the
// photograph's front they are the photograph
const BUILDING_POST = /* glsl */ `{
  float k = pageFade(vWPos);
  float dev = developed(vWPos);
  float drawn = 1.0 - smoothstep(uDraw - 3.0, uDraw, reach(vWPos.xz));
  float roof = step(0.6, vUp);
  float hatch = mix(line1(vWPos.y / 1.7) * 0.3, line1((vWPos.x + vWPos.z) / 2.4) * 0.2, roof);
  float wash = mix(0.12, 0.06, roof);
  float ink = (hatch + wash) * drawn * (1.0 - dev);
  // not reached by the ring yet: not there at all (it must not hide the ring or the grid)
  if (drawn < 0.01 && dev < 0.01) discard;
  vec3 rgb = (gl_FragColor.rgb * dev + uInk * ink) * (1.0 - k);
  float a = (dev + ink * (1.0 - dev)) * (1.0 - k);
  gl_FragColor = vec4(rgb, a);
}`

// the survey sheet: a grid of fine 40 m lines and
// stronger 200 m lines reaching far beyond the photograph, and the ring of light running out over it; drawn just above the ground
// ahead of the photograph, it clears as the photograph comes in
const SHEET_VERT = /* glsl */ `
varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`
const SHEET_FRAG = /* glsl */ `
uniform float uDraw; uniform float uDev; uniform float uSheet; uniform float uFog; uniform float uR; uniform vec3 uInk; uniform vec3 uGlow;
uniform vec2 uFade; uniform float uFrame;
varying vec3 vW;
${REACH}
float lines(vec2 q) {
  vec2 g = abs(fract(q - 0.5) - 0.5) / max(fwidth(q), vec2(1e-4));
  return 1.0 - min(min(g.x, g.y), 1.0);
}
void main() {
  float d = reach(vW.xz);
  float drawn = 1.0 - smoothstep(uDraw - 3.0, uDraw, d);
  float dev = 1.0 - smoothstep(uDev - 30.0 - uDev * 0.55, uDev, d);
  float far = 1.0 - smoothstep(0.85 * uR, uR, d); // the grid fills the frame and stops at its edge
  float grid = max(lines(vW.xz / 40.0) * 0.22, lines(vW.xz / 200.0) * 0.5) * drawn * (1.0 - dev) * far;
  // the frame: a single ink hairline drafted around the land
  // photograph's rounded rectangle, from one corner all the way round, like a map border being drawn; a pixel wide at any distance,
  // its pen point a touch brighter while it draws. The survey drawing grows inside it from the landing point and the photograph
  // develops inside it
  float edgeD = uFade.x * 0.97;
  float px = max(fwidth(d), 1e-4);
  float hair = 1.0 - smoothstep(0.35, 1.1, abs(d - edgeD) / px);
  float t = fract((atan(vW.z, vW.x) + 2.356) / 6.2832); // 0..1 round the frame, from the corner at (-x, -z)
  float drawnFrame = step(t, uFrame) * step(0.0005, uFrame);
  float pen = uFrame < 0.999 ? smoothstep(uFrame - 0.025, uFrame, t) * drawnFrame : 0.0;
  float frame = hair * drawnFrame * (0.72 + 0.5 * pen);
  float a = (grid + frame) * uSheet * (1.0 - uFog);
  if (a < 0.003) discard;
  a = min(a, 1.0);
  gl_FragColor = vec4(mix(uInk, uGlow, pen) * a, a);
}`


const GROUND_SURFACE = /* glsl */ `
vec2 xz = vWPos.xz;
vec3 c = texture2D(uPhoto, photoUv(xz)).rgb;
float m = lotMask(xz);
vec3 outside = mix(c, nightOf(c), uGrade);
vec3 inside = c * mix(1.0, 0.45, uCover) * (1.0 + 0.32 * uGrade * (1.0 - uCover));
c = mix(outside, inside, m);
// along the page's lines, the photograph's own colour, a little brighter
c = mix(c, texture2D(uPhoto, photoUv(xz)).rgb * 1.7 + 0.04, linesAt());
vec4 ov = texture2D(uOverlay, lotUv(xz));
c = mix(c, vec3(1.0), ov.a * uFill * m * 0.55);
// the lot's own contours light up in the ground's colour while the page's lines leave them (the lines start from the real lie of
// the land, fixed to it)
c = mix(c, texture2D(uPhoto, photoUv(xz)).rgb * 1.9 + 0.06, ov.a * m * 0.75 * uLinesOn);
float lu = lotUv(xz).x;
float band = smoothstep(uScan - 0.24, uScan, lu) * (1.0 - smoothstep(uScan, uScan + 0.012, lu));
c += vec3(1.0, 0.95, 0.86) * band * 0.5 * m;
diffuseColor.rgb = c;
`
const BUILDING_SURFACE = /* glsl */ `
vec2 xz = vWPos.xz;
vec3 photo = texture2D(uPhoto, photoUv(xz)).rgb;
float lift = clamp(vWPos.y / 9.0, 0.0, 1.0);
vec3 wall = mix(vec3(0.24, 0.245, 0.25), photo * 0.75, 0.3) * (0.45 + 0.55 * lift);
vec3 c = mix(wall, photo * 1.04, step(0.6, vUp));
c = mix(c, nightOf(c) * 1.12, uGrade);
c = mix(c, photo * 1.6 + 0.04, linesAt());
diffuseColor.rgb = c;
`

// ---- textures drawn here ----
function radialTexture(stops: [number, string][]) {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 128
  const g = cv.getContext('2d')!
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [o, c] of stops) grad.addColorStop(o, c)
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  const t = new CanvasTexture(cv)
  t.colorSpace = SRGBColorSpace
  return t
}

/** the lot's mask and its grid and contours, drawn over the lot's box (so they stay sharp up close) */
function lotTextures() {
  const S = 1024
  const sx = S / LOT_W
  const sz = S / LOT_H
  const px = ([x, z]: [number, number]) => [(x - LOT_X0) * sx, (z - LOT_Z0) * sz] as const
  const path = (g: CanvasRenderingContext2D) => {
    g.beginPath()
    LOT.forEach((p, i) => {
      const [x, y] = px(p)
      if (i) g.lineTo(x, y)
      else g.moveTo(x, y)
    })
    g.closePath()
  }
  const mask = document.createElement('canvas')
  mask.width = mask.height = S
  const mg = mask.getContext('2d')!
  mg.fillStyle = '#000'
  mg.fillRect(0, 0, S, S)
  mg.fillStyle = '#fff'
  path(mg)
  mg.fill()

  const over = document.createElement('canvas')
  over.width = over.height = S
  const og = over.getContext('2d')!
  og.save()
  path(og)
  og.clip()
  og.strokeStyle = 'rgba(255,255,255,0.32)'
  og.lineWidth = 1.4
  const step = 7 // metres between grid lines
  og.beginPath()
  for (let x = Math.ceil(LOT_X0 / step) * step; x < LOT_X0 + LOT_W; x += step) {
    og.moveTo((x - LOT_X0) * sx, 0)
    og.lineTo((x - LOT_X0) * sx, S)
  }
  for (let z = Math.ceil(LOT_Z0 / step) * step; z < LOT_Z0 + LOT_H; z += step) {
    og.moveTo(0, (z - LOT_Z0) * sz)
    og.lineTo(S, (z - LOT_Z0) * sz)
  }
  og.stroke()
  // the lot's own topography: the brand's contour rings, centred on the lot
  const cx = LOT.reduce((s, p) => s + p[0], 0) / LOT.length
  const cz = LOT.reduce((s, p) => s + p[1], 0) / LOT.length
  for (let i = 0; i < 11; i++) {
    const r = 5.5 + i * 6.7
    og.beginPath()
    for (let j = 0; j <= 96; j++) {
      const a = (j / 96) * Math.PI * 2
      const wob = 1 + 0.09 * Math.sin(3 * a + i * 0.7) + 0.05 * Math.sin(5 * a - i * 1.3)
      const [x, y] = px([cx + r * 1.25 * wob * Math.cos(a), cz + r * 0.95 * wob * Math.sin(a)])
      if (j) og.lineTo(x, y)
      else og.moveTo(x, y)
    }
    og.strokeStyle = i % 4 === 3 ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.42)'
    og.lineWidth = i % 4 === 3 ? 2.6 : 1.6
    og.stroke()
  }
  og.restore()
  const mt = new CanvasTexture(mask)
  const ot = new CanvasTexture(over)
  for (const t of [mt, ot]) {
    t.minFilter = LinearMipmapLinearFilter
    t.anisotropy = 8
  }
  return { mask: mt, overlay: ot }
}

// ---- geometry drawn here ----
/** a flat band along the boundary (closed), on the ground: aDist runs 0 to 1 along it, aSide -1 to 1 across it */
function ribbon(half: number, y: number) {
  const n = LOT.length
  const pos: number[] = []
  const dist: number[] = []
  const side: number[] = []
  const idx: number[] = []
  for (let k = 0; k <= n; k++) {
    const i = k % n
    const p = LOT[i]
    const a = LOT[(i - 1 + n) % n]
    const b = LOT[(i + 1) % n]
    const d0 = norm([p[0] - a[0], p[1] - a[1]])
    const d1 = norm([b[0] - p[0], b[1] - p[1]])
    const t = norm([d0[0] + d1[0], d0[1] + d1[1]])
    const nrm: [number, number] = [-t[1], t[0]]
    const miter = Math.min(2.4, 1 / Math.max(0.2, nrm[0] * -d1[1] + nrm[1] * d1[0]))
    for (const s of [-1, 1]) {
      pos.push(p[0] + nrm[0] * half * miter * s, y, p[1] + nrm[1] * half * miter * s)
      dist.push(AT[k])
      side.push(s)
    }
    if (k < n) {
      const v = k * 2
      idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('aDist', new BufferAttribute(new Float32Array(dist), 1))
  g.setAttribute('aSide', new BufferAttribute(new Float32Array(side), 1))
  g.setIndex(idx)
  return g
}
const norm = ([x, y]: [number, number]): [number, number] => {
  const l = Math.hypot(x, y) || 1
  return [x / l, y / l]
}

function lineMaterial(color: string, opacity: number, soft: number, head: number) {
  return new ShaderMaterial({
    uniforms: { uProgress: { value: 0 }, uColor: { value: new Color(color) }, uOpacity: { value: opacity }, uSoft: { value: soft }, uHead: { value: head } },
    vertexShader: /* glsl */ `
      attribute float aDist; attribute float aSide; varying float vDist; varying float vSide;
      void main() { vDist = aDist; vSide = aSide; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uProgress; uniform vec3 uColor; uniform float uOpacity; uniform float uSoft; uniform float uHead;
      varying float vDist; varying float vSide;
      void main() {
        if (vDist > uProgress) discard;
        float a = pow(1.0 - abs(vSide), uSoft) * uOpacity;
        float head = uProgress < 0.999 ? smoothstep(uProgress - 0.04, uProgress, vDist) * uHead : 0.0;
        gl_FragColor = vec4(uColor * (1.0 + head), clamp(a * (1.0 + head * 1.5), 0.0, 1.0));
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  })
}

/** the glass walls on the boundary: aV runs 0 (ground) to 1 (top), aRun the distance along the boundary (metres) */
function wallGeometry() {
  const pos: number[] = []
  const v: number[] = []
  const run: number[] = []
  const idx: number[] = []
  let r = 0
  LOT.forEach((a, i) => {
    const b = LOT[(i + 1) % LOT.length]
    const o = pos.length / 3
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    pos.push(a[0], 0, a[1], b[0], 0, b[1], a[0], 1, a[1], b[0], 1, b[1])
    v.push(0, 0, 1, 1)
    run.push(r, r + l, r, r + l)
    r += l
    idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2)
  })
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('aV', new BufferAttribute(new Float32Array(v), 1))
  g.setAttribute('aRun', new BufferAttribute(new Float32Array(run), 1))
  g.setIndex(idx)
  return g
}

function buildingGeometry() {
  const parts: BufferGeometry[] = []
  for (const b of SITE_BUILDINGS) {
    const pts = b.px.map((p) => toWorld(p))
    const shape = new Shape()
    pts.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)))
    const g = new ExtrudeGeometry(shape, { depth: b.h, bevelEnabled: false })
    g.rotateX(-Math.PI / 2)
    g.deleteAttribute('uv')
    parts.push(g)
  }
  if (!parts.length) return null
  const merged = mergeGeometries(parts, false)
  parts.forEach((g) => g.dispose())
  return merged
}

/** the buildings' outline edges as strips: four corners per edge, each knowing both ends (aA, aB) and which corner it is (aCorner: side
 *  -1/1, end 0/1); the vertex shader spreads them across the edge on screen */
function outlineGeometry(src: BufferGeometry) {
  const edges = new EdgesGeometry(src, 20)
  const p = edges.getAttribute('position')
  const n = p.count / 2
  const aA = new Float32Array(n * 12)
  const aB = new Float32Array(n * 12)
  const corner = new Float32Array(n * 8)
  const index: number[] = []
  for (let i = 0; i < n; i++) {
    for (let v = 0; v < 4; v++) {
      const o = (i * 4 + v) * 3
      aA[o] = p.getX(2 * i)
      aA[o + 1] = p.getY(2 * i)
      aA[o + 2] = p.getZ(2 * i)
      aB[o] = p.getX(2 * i + 1)
      aB[o + 1] = p.getY(2 * i + 1)
      aB[o + 2] = p.getZ(2 * i + 1)
      corner[(i * 4 + v) * 2] = v % 2 ? 1 : -1
      corner[(i * 4 + v) * 2 + 1] = v < 2 ? 0 : 1
    }
    const b = i * 4
    index.push(b, b + 1, b + 2, b + 1, b + 3, b + 2)
  }
  edges.dispose()
  const g = new BufferGeometry()
  // position is only there for three's bookkeeping (bounds); the shader places the corners from aA and aB
  g.setAttribute('position', new BufferAttribute(aA.slice(), 3))
  g.setAttribute('aA', new BufferAttribute(aA, 3))
  g.setAttribute('aB', new BufferAttribute(aB, 3))
  g.setAttribute('aCorner', new BufferAttribute(corner, 2))
  g.setIndex(index)
  return g
}

const cssColor = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#0f110d'

export default function SiteScene3D({ className = '' }: { className?: string }) {
  const host = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const el = host.current
    if (!el) return
    let renderer: WebGLRenderer
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    } catch {
      setFailed(true)
      return
    }
    const narrow = () => window.innerWidth < 1024
    const coarse = window.matchMedia('(pointer: coarse)').matches
    const light = !coarse && !narrow()
    renderer.outputColorSpace = SRGBColorSpace
    renderer.setClearColor(0x000000, 0)
    renderer.shadowMap.enabled = light
    renderer.shadowMap.type = PCFShadowMap
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%'
    // the page's lines, as a texture; its image is set to the founders' field canvas once that is drawing
    // (a half-size copy of that canvas, so each upload is a quarter of the size; the lines are soft in the map's shader anyway)
    const linesHalf = document.createElement('canvas')
    const linesHalfCtx = linesHalf.getContext('2d')
    const linesTex = new CanvasTexture(linesHalf)
    linesTex.minFilter = LinearFilter
    linesTex.generateMipmaps = false
    const linesView = new Vector2(innerWidth, innerHeight)
    el.appendChild(renderer.domElement)

    const scene = new Scene()
    const bgSrgb = new Color()
    // the drawing's ink and the ring's light, per theme (written after the colour is converted for the screen, so as CSS writes them)
    const ink = new Color()
    const glow = new Color()
    const dark = () => document.documentElement.dataset.theme !== 'light'
    const setBg = () => {
      bgSrgb.setStyle(cssColor('--canvas'), SRGBColorSpace)
      bgSrgb.copyLinearToSRGB(bgSrgb)
      ink.setStyle(dark() ? '#efe4d0' : '#2b2722', SRGBColorSpace).copyLinearToSRGB(ink)
      glow.setStyle(dark() ? '#fff1dc' : '#4a4032', SRGBColorSpace).copyLinearToSRGB(glow)
    }
    setBg()

    const camera = new PerspectiveCamera(30, 1, 5, 6000)

    // light: a low sun from the south-west (fixed to the ground, so the shadows turn with the map) and a cool sky
    const hemi = new HemisphereLight(0xb8c6d8, 0x2f2a22, 1.0)
    scene.add(hemi)
    const sun = new DirectionalLight(0xffe6c4, 1.35)
    sun.position.set(-300, 330, 260)
    sun.castShadow = light
    sun.shadow.mapSize.set(4096, 4096)
    sun.shadow.radius = 3
    Object.assign(sun.shadow.camera, { left: -330, right: 330, top: 330, bottom: -330, near: 10, far: 1400 })
    sun.shadow.bias = -0.0004
    sun.shadow.normalBias = 0.6
    scene.add(sun)

    const loader = new TextureLoader()
    const photo: Texture = loader.load(window.innerWidth < 1024 ? IMAGE.srcSmall : IMAGE.src)
    photo.colorSpace = SRGBColorSpace
    photo.anisotropy = renderer.capabilities.getMaxAnisotropy()
    const { mask, overlay } = lotTextures()

    const shared: Uniforms = {
      uPhoto: { value: photo },
      uMask: { value: mask },
      uOverlay: { value: overlay },
      uImg0: { value: new Vector2(IMG0[0], IMG0[1]) },
      uImgSize: { value: new Vector2(GROUND_W, GROUND_H) },
      uLot0: { value: new Vector2(LOT_X0, LOT_Z0) },
      uLotSize: { value: new Vector2(LOT_W, LOT_H) },
      uFade: { value: FADE },
      uBg: { value: bgSrgb },
      uHaze: { value: new Vector2(900, 2200) },
      uGrade: { value: 0 },
      uCover: { value: 0 },
      uFill: { value: 0 },
      uScan: { value: -1 },
      uFog: { value: 0 },
      uDraw: { value: R_SHEET },
      uDev: { value: R_END },
      uInk: { value: ink },
      uGlow: { value: glow },
      uLines: { value: linesTex },
      uLinesOn: { value: 0 },
      uLineRect: { value: new Vector4(0, 0, 0, 0) },
      uLineDpr: { value: 1 },
      uLineView: { value: linesView },
    }

    // the ground
    const groundGeo = new PlaneGeometry(GROUND_W, GROUND_H, 1, 1)
    groundGeo.rotateX(-Math.PI / 2)
    groundGeo.translate(IMG0[0] + GROUND_W / 2, 0, IMG0[1] + GROUND_H / 2)
    const groundMat = new MeshLambertMaterial({ color: 0xffffff })
    groundMat.onBeforeCompile = (s) => patch(s, shared, GROUND_SURFACE, PHOTO_POST)
    const ground = new Mesh(groundGeo, groundMat)
    ground.receiveShadow = light
    scene.add(ground)

    // the buildings
    // the outlines' size on screen: the drawing buffer in pixels, and a line 1.3 css pixels wide
    const outlineRes = { value: new Vector2(1, 1) }
    const outlineWidth = { value: 1.3 }
    const bGeo = buildingGeometry()
    const bMat = new MeshLambertMaterial({ color: 0xffffff })
    bMat.onBeforeCompile = (s) => patch(s, shared, BUILDING_SURFACE, BUILDING_POST)
    // pushed back a little so their outlines draw cleanly on their edges
    Object.assign(bMat, { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 })
    if (bGeo) {
      const buildings = new Mesh(bGeo, bMat)
      buildings.castShadow = light
      buildings.receiveShadow = light
      scene.add(buildings)
      // their outlines: the survey drawing ahead of the photograph, brightest where the ring passes, gone once the photograph is in.
      // Drawn as thin strips facing the screen with soft edges, so they are neither jagged nor jittery: plain GL lines are one hard pixel and step from pixel to pixel as the camera moves; these are anti-aliased and glide
      const outline = new Mesh(
        outlineGeometry(bGeo),
        new ShaderMaterial({
          uniforms: {
            uDraw: shared.uDraw,
            uDev: shared.uDev,
            uInk: shared.uInk,
            uGlow: shared.uGlow,
            uFade: shared.uFade,
            uFog: shared.uFog,
            uRes: outlineRes,
            uWidth: outlineWidth,
          },
          vertexShader: /* glsl */ `
            attribute vec3 aA; attribute vec3 aB; attribute vec2 aCorner;
            uniform vec2 uRes; uniform float uWidth; uniform vec2 uFade;
            varying vec3 vW; varying float vAcross; varying float vHalf; varying float vT; varying float vDa; varying float vDb;
            ${REACH}
            void main() {
              vec4 wa = modelMatrix * vec4(aA, 1.0);
              vec4 wb = modelMatrix * vec4(aB, 1.0);
              vec4 ca = projectionMatrix * viewMatrix * wa;
              vec4 cb = projectionMatrix * viewMatrix * wb;
              vec2 half_ = uRes * 0.5;
              vec2 sa = ca.xy / ca.w * half_;
              vec2 sb = cb.xy / cb.w * half_;
              vec2 dir = sb - sa;
              float len = length(dir);
              dir = len > 1e-4 ? dir / len : vec2(1.0, 0.0);
              vec2 nrm = vec2(-dir.y, dir.x);
              bool atB = aCorner.y > 0.5;
              vec4 c = atB ? cb : ca;
              vW = atB ? wb.xyz : wa.xyz;
              // half the width plus a pixel for the soft edge; the ends run on a little so the corners meet
              float h = uWidth * 0.5 + 1.0;
              vec2 off = nrm * aCorner.x * h + dir * (atB ? 1.0 : -1.0) * uWidth * 0.5;
              c.xy += off / half_ * c.w;
              vAcross = aCorner.x * h;
              vHalf = uWidth * 0.5;
              vT = atB ? 1.0 : 0.0;
              vDa = reach(wa.xz);
              vDb = reach(wb.xz);
              gl_Position = c;
            }`,
          fragmentShader: /* glsl */ `
            uniform float uDraw; uniform float uDev; uniform vec3 uInk; uniform vec3 uGlow; uniform vec2 uFade; uniform float uFog;
            varying vec3 vW; varying float vAcross; varying float vHalf; varying float vT; varying float vDa; varying float vDb;
            ${REACH}
            void main() {
              float cover = clamp(vHalf + 0.5 - abs(vAcross), 0.0, 1.0);
              float d = reach(vW.xz);
              // plotted: each edge draws itself from its nearer end as the ring reaches it, finishing just after the ring passes its far end
              float t = vDa <= vDb ? vT : 1.0 - vT;
              float d0 = min(vDa, vDb);
              float grow = clamp((uDraw - d0) / (abs(vDb - vDa) + 25.0), 0.0, 1.0);
              float drawn = 1.0 - smoothstep(grow - 0.03, grow, t);
              float dev = 1.0 - smoothstep(uDev - 30.0 - uDev * 0.55, uDev, d);
              float keep = (1.0 - smoothstep(0.85, 1.0, reach(vW.xz) / uFade.x)) * (1.0 - uFog);
              float front = exp(-pow((d - uDraw) / (6.0 + uDraw * 0.02), 2.0)) * drawn;
              // line weights: the roofline full, the footprint on the ground lighter
              float weight = mix(0.5, 1.0, clamp(vW.y / 4.0, 0.0, 1.0));
              float a = (drawn * 0.85 * weight * (1.0 - dev) + front * 0.25) * keep * cover;
              if (a < 0.004) discard;
              gl_FragColor = vec4(mix(uInk, uGlow, front) * a, a);
            }`,
          transparent: true,
          premultipliedAlpha: true,
          depthWrite: false,
          // a strip faces either way, depending on which way its edge runs on screen
          side: DoubleSide,
        })
      )
      outline.frustumCulled = false
      outline.renderOrder = 1
      scene.add(outline)
    }

    // the survey sheet: just above the ground, hidden by the buildings, gone once the photograph is in
    const sheetGeo = new PlaneGeometry(R_SHEET * 2, R_SHEET * 2, 1, 1)
    sheetGeo.rotateX(-Math.PI / 2)
    const sheetMat = new ShaderMaterial({
      uniforms: {
        uDraw: shared.uDraw,
        uDev: shared.uDev,
        uFog: shared.uFog,
        uInk: shared.uInk,
        uGlow: shared.uGlow,
        uSheet: { value: 0 },
        uFrame: { value: 0 },
        uR: { value: R_FRAME },
        uFade: shared.uFade,
      },
      vertexShader: SHEET_VERT,
      fragmentShader: SHEET_FRAG,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
    })
    const sheet = new Mesh(sheetGeo, sheetMat)
    sheet.position.y = 0.15
    sheet.renderOrder = 1
    scene.add(sheet)

    // the boundary line: a wide warm bloom, a softer middle and a white-hot core, drawn as the trace advances
    const lines = [
      new Mesh(ribbon(5.5, 0.25), lineMaterial('#ffd9a0', 0.22, 2.2, 0.8)),
      new Mesh(ribbon(1.6, 0.3), lineMaterial('#fff1dc', 0.45, 1.3, 1.2)),
      new Mesh(ribbon(0.42, 0.35), lineMaterial('#ffffff', 1, 0.35, 1.5)),
    ]
    lines.forEach((m) => {
      m.renderOrder = 2
      scene.add(m)
    })

    // the pen tip
    const glowTex = radialTexture([
      [0, 'rgba(255,255,255,1)'],
      [0.18, 'rgba(255,246,228,0.75)'],
      [0.45, 'rgba(255,226,180,0.18)'],
      [1, 'rgba(255,226,180,0)'],
    ])
    const sprite = (size: number, opacity: number) => {
      const s = new Sprite(new SpriteMaterial({ map: glowTex, blending: AdditiveBlending, depthWrite: false, transparent: true, opacity }))
      s.scale.set(size, size, 1)
      s.renderOrder = 3
      scene.add(s)
      return s
    }
    const pen = sprite(16, 1)

    // the corners: a light and a ping each, kept small, soft and diffused: each corner's glow and ping stay within less than half the way to its nearest
    // neighbour, so two corners close together never run into each other
    const ringGeo = new RingGeometry(0.9, 1, 64)
    ringGeo.rotateX(-Math.PI / 2)
    const corners = CORNERS.map((i) => {
      const [x, z] = LOT[i]
      const near = Math.min(...CORNERS.filter((j) => j !== i).map((j) => Math.hypot(LOT[j][0] - x, LOT[j][1] - z)))
      const glowR = Math.min(13, near * 0.8)
      const pingR = Math.min(12, near * 0.42)
      const halo = sprite(glowR, 0.48)
      const core = sprite(3.6, 0.95)
      halo.position.set(x, 1.2, z)
      core.position.set(x, 1.4, z)
      const ping = new Mesh(ringGeo, new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }))
      ping.position.set(x, 0.4, z)
      ping.renderOrder = 3
      scene.add(ping)
      return { at: AT[i], halo, core, ping, glowR, pingR, on: false, t0: -10 }
    })

    // the walls: frosted glass. The scene is drawn first
    // without them; that picture (as shown on screen) is copied, and the walls are drawn over it showing it blurred and a little lifted,
    // with a lit top edge, a glow where they meet the ground and a slow sheen, so the raised boundary reads as a solid pane of glass
    const back = { tex: null as FramebufferTexture | null, size: new Vector2(1, 1) }
    const glassScene = new Scene()
    const wallMat = new ShaderMaterial({
      uniforms: {
        uRise: { value: 0 },
        uH: { value: WALL_H },
        uBg: { value: bgSrgb },
        uBack: { value: null as Texture | null },
        uRes: { value: back.size },
        uBlur: { value: 14 },
        uTime: { value: 0 },
        uDarkUi: { value: 1 },
      },
      vertexShader: /* glsl */ `
        attribute float aV; attribute float aRun; uniform float uRise; uniform float uH; varying float vV; varying float vRun;
        void main() { vV = aV; vRun = aRun; vec3 p = position; p.y = aV * uH * uRise; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uRise; uniform sampler2D uBack; uniform vec2 uRes; uniform float uBlur; uniform float uTime; uniform vec3 uBg;
        uniform float uDarkUi; varying float vV; varying float vRun;
        void main() {
          if (uRise < 0.01) discard;
          // what is behind the pane, blurred (a golden-angle spiral of taps), seen slightly displaced as through thick glass
          vec2 uv = gl_FragCoord.xy / uRes + vec2(0.0, 0.006 * (1.0 - vV));
          float rot = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831;
          vec4 acc = vec4(0.0);
          for (int i = 0; i < 20; i++) {
            float f = (float(i) + 0.5) / 20.0;
            float ang = float(i) * 2.39996 + rot;
            acc += texture2D(uBack, uv + vec2(cos(ang), sin(ang)) * sqrt(f) * uBlur / uRes);
          }
          acc /= 20.0;
          vec3 behind = acc.rgb + uBg * (1.0 - acc.a); // the copy is premultiplied: where it is clear the page shows
          vec3 frost = uDarkUi > 0.5 ? vec3(1.0, 0.965, 0.91) : vec3(0.98, 0.96, 0.93);
          vec3 c = mix(behind, frost, 0.1) * 1.05 + 0.015;
          // light: a bright top edge, a glow at the foot, a slow sheen travelling along the panes
          float top = smoothstep(0.86, 1.0, vV);
          float foot = pow(1.0 - vV, 3.0) * 0.22;
          float sheen = pow(max(0.0, sin(vRun * 0.018 - vV * 0.9 - uTime * 0.35)), 28.0) * 0.16;
          c += frost * (top * 0.9 + foot + sheen);
          float a = smoothstep(0.0, 0.35, uRise) * mix(0.9, 0.97, top);
          gl_FragColor = vec4(c * a, a);
        }`,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      side: DoubleSide,
    })
    const walls = new Mesh(wallGeometry(), wallMat)
    walls.renderOrder = 2
    glassScene.add(walls)
    // build the glass shader now, not on the frame the walls first rise (a visible hitch mid-scroll)
    renderer.compile(glassScene, camera)

    // ---- size ----
    let W = 1
    let H = 1
    const resize = () => {
      W = Math.max(1, el.clientWidth)
      H = Math.max(1, el.clientHeight)
      const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 1.75)
      // keep the drawn pixels within reason on very large screens
      const pr = Math.min(dpr, Math.sqrt(6_000_000 / (W * H)))
      renderer.setPixelRatio(pr)
      renderer.setSize(W, H, false)
      outlineRes.value.set(W * pr, H * pr)
      renderer.getDrawingBufferSize(back.size)
      back.tex?.dispose()
      back.tex = new FramebufferTexture(back.size.x, back.size.y)
      back.tex.minFilter = back.tex.magFilter = LinearFilter
      wallMat.uniforms.uBack.value = back.tex
      wallMat.uniforms.uBlur.value = 14 * pr
      outlineWidth.value = 1.3 * Math.max(1, pr)
      camera.aspect = W / H
      // the framing was set for a layer 1.4 screens tall (wide screens): a taller layer (it reaches up behind the pause) widens the
      // view to match, so the lot keeps its size on screen
      const ref = narrow() ? H : window.innerHeight * 1.4
      camera.fov = (2 * Math.atan(Math.tan((15 * Math.PI) / 180) * (H / ref)) * 180) / Math.PI
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    const themeObs = new MutationObserver(setBg)
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

    // ---- the camera: eased toward the page's values, with a slight hand-held drift ----
    const cam = { az: siteState.az, el: siteState.el, dist: siteState.dist, sx: siteState.sx, sy: siteState.sy, reveal: siteState.reveal }
    const rad = Math.PI / 180
    let last = performance.now()
    let raf = 0
    let running = false
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const t = now / 1000
      const k = 1 - Math.exp(-dt * 4.2)
      const s = siteState
      const wide = !narrow()
      // each value eases toward the page's, but never slower than a small steady speed, and lands exactly: the camera comes to rest
      // about a second and a half after the scroll stops, instead of creeping by fractions of a pixel for seconds
      const towards = (v: number, to: number, f: number, rate: number) => {
        const d = to - v
        const step = Math.max(Math.abs(d) * f, rate * dt)
        return step >= Math.abs(d) ? to : v + Math.sign(d) * step
      }
      cam.az = towards(cam.az, s.az, k, 1.5)
      cam.el = towards(cam.el, s.el, k, 1)
      cam.dist = towards(cam.dist, s.dist, k, cam.dist * 0.02)
      cam.sx = towards(cam.sx, wide ? s.sx : 0.5, k, 0.01)
      cam.sy = towards(cam.sy, wide ? s.sy : 0.5, k, 0.01)
      cam.reveal = towards(cam.reveal, s.reveal, 1 - Math.exp(-dt * 6), 0.02)
      // the hand-held drift is held off while the survey drawing is on screen: its hairlines would crawl with it;
      // it eases back in once the photograph has come in
      const sway = Math.min(1, Math.max(0, (cam.reveal - 0.85) / 0.15))
      const az = (cam.az + sway * (0.55 * Math.sin(t * 0.21) + 0.3 * Math.sin(t * 0.37 + 2))) * rad
      const elv = Math.min(88.5, cam.el + sway * 0.4 * Math.sin(t * 0.29 + 1.3)) * rad
      const dist = cam.dist * (1 + sway * 0.006 * Math.sin(t * 0.17))
      const tx = sway * 1.2 * Math.sin(t * 0.19)
      const tz = sway * 0.9 * Math.sin(t * 0.23 + 0.7)
      camera.position.set(tx + dist * Math.cos(elv) * Math.sin(az), dist * Math.sin(elv), tz + dist * Math.cos(elv) * Math.cos(az))
      camera.lookAt(tx, 0, tz)
      camera.setViewOffset(W, H, (0.5 - cam.sx) * W, (0.5 - cam.sy) * H, W, H)
      camera.updateProjectionMatrix()
      ;(shared.uHaze.value as Vector2).set(dist * 1.05, dist * 2.6)

      shared.uGrade.value = s.grade * (dark() ? 1 : 0.45)
      // the page's lines: the founders' field canvas, read each frame while they cross the map
      // (only while that field is on screen; it is hidden, visibility hidden, the rest of the time)
      const lineHost = s.lines > 0.001 ? document.querySelector<HTMLElement>('[data-flow-field]') : null
      const lineCv =
        lineHost && lineHost.style.visibility !== 'hidden' && lineHost.style.opacity !== '0' ? lineHost.querySelector<HTMLCanvasElement>('canvas') : null
      shared.uLinesOn.value = lineCv ? s.lines : 0
      if (lineCv && linesHalfCtx) {
        // the copy is the field's own size (at half size the lines come out stepped on the map), and is only
        // made while the lines cross the map
        const hw = Math.max(1, Math.round(lineCv.clientWidth || innerWidth))
        const hh = Math.max(1, Math.round(lineCv.clientHeight || innerHeight))
        if (linesHalf.width !== hw || linesHalf.height !== hh) {
          linesHalf.width = hw
          linesHalf.height = hh
          linesTex.dispose()
        }
        linesHalfCtx.clearRect(0, 0, hw, hh)
        linesHalfCtx.drawImage(lineCv, 0, 0, hw, hh)
        linesTex.needsUpdate = true
        const r = renderer.domElement.getBoundingClientRect()
        ;(shared.uLineRect.value as Vector4).set(r.left, r.top, r.width, r.height)
        shared.uLineDpr.value = renderer.getPixelRatio()
        linesView.set(lineCv.clientWidth || innerWidth, lineCv.clientHeight || innerHeight)
      }
      shared.uCover.value = s.cover
      shared.uFill.value = s.fill
      shared.uScan.value = s.scan
      shared.uFog.value = s.haze
      // the ring runs out across the whole sheet; the photograph starts a third of the way in and reaches the edge of the ground at the
      // end; the sheet clears over the last part
      // the ring runs from the landing point out to the photo's edge (the frame) and fades there, so it ends as the photo's border
      shared.uDraw.value = cam.reveal * R_FRAME
      // a bigger, softer reveal: it starts a little sooner and runs well past the ground's edge, so with its long feather the
      // whole scene is developed by the end, never an oval patch
      // the photograph develops right behind the ring (its feathered front sits on the ring, never ahead of it); once the ring has reached
      // the frame's edge it fills the rest of the frame
      shared.uDev.value = cam.reveal * R_FRAME + smoothstep01((cam.reveal - 0.75) / 0.25) * R_FRAME * 1.3
      sheetMat.uniforms.uSheet.value = 1 - Math.min(1, Math.max(0, (cam.reveal - 0.8) / 0.2))
      // the hairline frame drafts itself round the photo over the first half of the reveal
      sheetMat.uniforms.uFrame.value = smoothstep01(cam.reveal / 0.5)
      wallMat.uniforms.uRise.value = s.walls
      for (const m of lines) (m.material as ShaderMaterial).uniforms.uProgress.value = s.line

      // the pen tip rides the head of the line while it is being drawn
      const drawing = s.line > 0.001 && s.line < 0.999
      pen.visible = drawing
      if (drawing) {
        const [px, pz] = pointAt(s.line)
        pen.position.set(px, 1.5, pz)
        const pulse = 1 + 0.08 * Math.sin(t * 9)
        pen.scale.set(16 * pulse, 16 * pulse, 1)
      }
      // each corner lights up when the line reaches it, with a ping on the ground; it goes out if the line goes back past it
      for (const c of corners) {
        const on = s.line > 0.001 && s.line >= c.at - 0.0015
        if (on !== c.on) {
          c.on = on
          c.t0 = on ? t : -10
        }
        const u = c.on ? Math.min(1, (t - c.t0) / 0.55) : 0
        const pop = c.on ? 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2) : 0 // back-out
        c.core.scale.setScalar(3.6 * pop)
        c.halo.scale.setScalar(c.glowR * pop * (1 + 0.04 * Math.sin(t * 2.1 + c.at * 20)))
        c.core.visible = c.halo.visible = c.on
        const p = c.on ? (t - c.t0) / 1.2 : 1
        const pm = c.ping.material as MeshBasicMaterial
        if (p < 1) {
          const e = 1 - Math.pow(1 - p, 3)
          c.ping.scale.setScalar(1.5 + (c.pingR - 1.5) * e)
          pm.opacity = 0.45 * (1 - p) * (1 - p)
          c.ping.visible = true
        } else c.ping.visible = false
      }
      renderer.render(scene, camera)
      // the glass: only while the walls are up
      if (s.walls > 0.01 && back.tex) {
        wallMat.uniforms.uTime.value = t
        wallMat.uniforms.uDarkUi.value = dark() ? 1 : 0
        renderer.copyFramebufferToTexture(back.tex)
        renderer.autoClear = false
        renderer.render(glassScene, camera)
        renderer.autoClear = true
      }
    }
    const start = () => {
      if (running) return
      running = true
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    const stop = () => {
      running = false
      cancelAnimationFrame(raf)
    }
    // draw only while the scene is near the screen
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()), { rootMargin: '200px 0px' })
    io.observe(el)

    return () => {
      stop()
      io.disconnect()
      ro.disconnect()
      themeObs.disconnect()
      scene.traverse((o) => {
        const m = o as Mesh
        m.geometry?.dispose()
        const mat = m.material as { dispose?: () => void } | undefined
        mat?.dispose?.()
      })
      for (const t of [photo, mask, overlay, glowTex]) t.dispose()
      walls.geometry.dispose()
      wallMat.dispose()
      back.tex?.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  if (failed) return <FieldStage className={className} />
  return (
    <div className={`relative ${className}`}>
      <div ref={host} className="absolute inset-0" aria-label="A vacant lot by Fresno Yosemite International Airport, in 3D, with its boundary traced" role="img" />
      <p className="absolute bottom-4 left-6 text-xs text-ink-4">Imagery: USDA NAIP, Fresno County, California</p>
    </div>
  )
}
