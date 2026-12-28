'use client'

// FrostGlass — fancy-ui (https://github.com/RamaHerbin/fancy-ui, react 0.8.0). MIT License, Copyright (c) 2025 RamaHerbin.
import {
  useCallback,
  useEffect,
  useInsertionEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from 'react'

import { cn } from '@/lib/utils'

/**
 * A read-only ref mirroring `value`, written in `useInsertionEffect`.
 */
export function useLiveRef<T>(value: T): { readonly current: T } {
  const ref = useRef<T>(value)

  useInsertionEffect(() => {
    ref.current = value
  }, [value])

  return ref
}

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

function canMatchMedia(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
}

let cachedImpl: typeof window.matchMedia | undefined
let cache = new Map<string, MediaQueryList>()

function mediaQueryList(query: string): MediaQueryList {
  if (cachedImpl !== window.matchMedia) {
    cachedImpl = window.matchMedia
    cache = new Map()
  }

  const existing = cache.get(query)
  if (existing) return existing

  const mql = window.matchMedia(query)
  cache.set(query, mql)
  return mql
}

function invalidate(query: string): void {
  cache.delete(query)
}

export function useMediaQuery(query: string, fallback = false): boolean {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!canMatchMedia()) return () => {}

      const mql = mediaQueryList(query)
      const handleChange = () => {
        invalidate(query)
        onStoreChange()
      }

      mql.addEventListener('change', handleChange)
      return () => {
        mql.removeEventListener('change', handleChange)
      }
    },
    [query],
  )

  const getSnapshot = useCallback(() => {
    if (!canMatchMedia()) return fallback
    return mediaQueryList(query).matches
  }, [query, fallback])

  const getServerSnapshot = useCallback(() => fallback, [fallback])

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

export function useReducedMotion(): boolean {
  return useMediaQuery(REDUCED_MOTION_QUERY, false)
}

export interface FrostGlassElements {
  canvas: HTMLCanvasElement
  root: HTMLElement
  blurLayer?: HTMLElement | null
}

export interface FrostGlassLiveOptions {
  coverage?: number
  growth?: number
  melt?: boolean
  refreeze?: number
  tint?: string
  sparkle?: number
  reducedMotion?: boolean
  surfaceMode?: 'dark' | 'light'
  active?: boolean
}

export interface FrostGlassInitOptions extends FrostGlassLiveOptions {
  seed?: number
  releaseContext?: boolean
  /** The ice can be drawn from now on; until then the caller shows its stand-in. */
  onReady?: () => void
}

export interface FrostGlassEngine {
  setOptions(options: FrostGlassLiveOptions): void
  getState(): { grown: number; warm: boolean }
  destroy(): void
}

export const FROST_GLASS_DEFAULTS = {
  coverage: 0.45,
  growth: 2.4,
  melt: true,
  refreeze: 4,
  tint: '#cfe6ff',
  sparkle: 0.5,
  blur: 3,
  seed: 7,
} as const

export const MAX_PIXEL_RATIO = 2
export const MAX_STEP = 1 / 20
export const HEAT_CELL = 6
export const HEAT_MAX_CELLS = 128
export const MELT_RADIUS = 26
export const MASK_INTERVAL = 66
export const SPARKLE_FPS = 30

export function parseHexColor(
  value: string | undefined,
  fallback: readonly [number, number, number],
): [number, number, number] {
  if (!value) return [fallback[0], fallback[1], fallback[2]]
  const hex = value.trim().replace(/^#/, '')
  const full =
    hex.length === 3
      ? hex
          .split('')
          .map((c) => c + c)
          .join('')
      : hex
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return [fallback[0], fallback[1], fallback[2]]
  const n = Number.parseInt(full, 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(1, Math.max(0, value))
}

export function clampCoverage(coverage: number): number {
  return clamp01(coverage)
}

export function growthProgress(elapsed: number, growth: number): number {
  if (!Number.isFinite(growth) || growth <= 0) return 1
  const t = clamp01(elapsed / growth)
  return 1 - (1 - t) ** 3
}

export function fallbackBackground(tint: string, coverage: number, surfaceMode: 'dark' | 'light' = 'dark'): string {
  const [r, g, b] = parseHexColor(tint, [0.81, 0.9, 1])
  const rgb = `${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)}`
  const clear = Math.round((1 - clampCoverage(coverage)) * 100)
  const midAlpha = surfaceMode === 'light' ? 0.22 : 0.14
  const edgeAlpha = surfaceMode === 'light' ? 0.44 : 0.34
  return `radial-gradient(ellipse closest-side at 50% 50%, transparent ${clear}%, rgb(${rgb} / ${midAlpha}) ${Math.min(100, clear + 30)}%, rgb(${rgb} / ${edgeAlpha}) 100%)`
}

export function fallbackMask(coverage: number): string {
  const clear = Math.round((1 - clampCoverage(coverage)) * 100)
  return `radial-gradient(ellipse closest-side at 50% 50%, transparent ${clear}%, #000 ${Math.min(100, clear + 35)}%)`
}

export function blurLayerDeclarations(blur: number, coverage: number): Array<[string, string]> {
  if (!Number.isFinite(blur) || blur <= 0) return [['display', 'none']]
  const filter = `blur(${blur}px)`
  const mask = `var(--fancy-frost-mask, ${fallbackMask(coverage)})`
  return [
    ['backdrop-filter', filter],
    ['-webkit-backdrop-filter', filter],
    ['mask-image', mask],
    ['-webkit-mask-image', mask],
    ['mask-size', '100% 100%'],
    ['-webkit-mask-size', '100% 100%'],
  ]
}

export function frostAmount(edgeDistance: number, reach: number): number {
  if (reach <= 0) return 0
  const t = clamp01((reach - edgeDistance) / Math.max(0.08, reach * 0.6))
  return t * t * (3 - 2 * t)
}

export function valueNoise(x: number, y: number, seed: number): number {
  const hash = (ix: number, iy: number): number => {
    let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed | 0, 2246822519)
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
  }
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const top = hash(ix, iy) + (hash(ix + 1, iy) - hash(ix, iy)) * ux
  const bottom = hash(ix, iy + 1) + (hash(ix + 1, iy + 1) - hash(ix, iy + 1)) * ux
  return top + (bottom - top) * uy
}

export interface HeatGrid {
  cols: number
  rows: number
  cell: number
  data: Float32Array
}

export function createHeatGrid(width: number, height: number): HeatGrid {
  const long = Math.max(1, width, height)
  const cell = Math.max(HEAT_CELL, long / HEAT_MAX_CELLS)
  const cols = Math.max(1, Math.ceil(Math.max(1, width) / cell))
  const rows = Math.max(1, Math.ceil(Math.max(1, height) / cell))
  return { cols, rows, cell, data: new Float32Array(cols * rows) }
}

export function depositHeat(
  grid: HeatGrid,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number,
  amount: number,
): void {
  if (radius <= 0 || amount <= 0) return
  const length = Math.hypot(x1 - x0, y1 - y0)
  const steps = Math.max(1, Math.ceil(length / (radius * 0.5)))
  const share = amount / Math.max(1, Math.min(steps, length / (radius * 0.5)))
  const reach = radius / grid.cell
  for (let s = 0; s <= steps; s++) {
    if (s === 0 && length > 0) continue
    const k = s / steps
    const cx = (x0 + (x1 - x0) * k) / grid.cell - 0.5
    const cy = (y0 + (y1 - y0) * k) / grid.cell - 0.5
    const minX = Math.max(0, Math.floor(cx - reach))
    const maxX = Math.min(grid.cols - 1, Math.ceil(cx + reach))
    const minY = Math.max(0, Math.floor(cy - reach))
    const maxY = Math.min(grid.rows - 1, Math.ceil(cy + reach))
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const d = Math.hypot(x - cx, y - cy) / reach
        if (d >= 1) continue
        const falloff = (1 - d * d) ** 2
        const index = y * grid.cols + x
        grid.data[index] = Math.min(1, (grid.data[index] ?? 0) + share * falloff)
      }
    }
  }
}

export function coolHeat(grid: HeatGrid, dt: number, refreeze: number): boolean {
  const step = Number.isFinite(refreeze) && refreeze > 0 ? dt / refreeze : 1
  let warm = false
  const data = grid.data
  for (let i = 0; i < data.length; i++) {
    const value = data[i] ?? 0
    if (value === 0) continue
    const next = value - step
    data[i] = next > 0 ? next : 0
    if (next > 0) warm = true
  }
  return warm
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const VERTEX_SHADER = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`

export const FRAGMENT_SHADER = `
precision highp float;

uniform vec2 uRes;
uniform float uScale;
uniform float uReach;
uniform float uTime;
uniform float uSparkle;
uniform vec3 uTint;
uniform vec2 uSeed;
uniform sampler2D uHeat;
uniform vec2 uHeatSpan;
uniform vec2 uHeatCells;
uniform float uRadius;
uniform float uDaylight;

vec2 size;
float halfSide;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21) + uSeed);
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    a *= 0.5;
  }
  return v;
}

float inset(vec2 p) {
  vec2 h = size * 0.5;
  float r = min(uRadius, min(h.x, h.y));
  vec2 q = abs(p - h) - (h - r);
  return r - length(max(q, 0.0)) - min(max(q.x, q.y), 0.0);
}

float edgeDistance(vec2 p) {
  return inset(p) / halfSide;
}

float heatAt(vec2 p) {
  vec2 g = p / (uHeatSpan / uHeatCells) - 0.5;
  vec2 i = floor(g);
  vec2 f = g - i;
  f = f * f * (3.0 - 2.0 * f);
  vec2 inv = 1.0 / uHeatCells;
  float a = texture2D(uHeat, (i + 0.5) * inv).r;
  float b = texture2D(uHeat, (i + vec2(1.5, 0.5)) * inv).r;
  float c = texture2D(uHeat, (i + vec2(0.5, 1.5)) * inv).r;
  float d = texture2D(uHeat, (i + 1.5) * inv).r;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

vec2 edgeFrame(vec2 p) {
  float leftEdge = p.x;
  float rightEdge = size.x - p.x;
  float topEdge = p.y;
  float bottomEdge = size.y - p.y;
  float m = min(min(leftEdge, rightEdge), min(topEdge, bottomEdge));
  float r = inset(p);
  if (m == leftEdge) return vec2(p.y, r);
  if (m == rightEdge) return vec2(p.y + 3000.0, r);
  if (m == topEdge) return vec2(p.x + 6000.0, r);
  return vec2(p.x + 9000.0, r);
}

vec2 dendrites(vec2 f, float spacing, float salt, float thick, float lead, float width) {
  vec2 acc = vec2(0.0);
  float aa = 0.8 / uScale;
  float k0 = floor(f.x / spacing);
  for (int i = -1; i <= 1; i++) {
    float k = k0 + float(i);
    float h1 = hash(vec2(k, salt));
    float h2 = hash(vec2(k, salt + 7.0));
    float h3 = hash(vec2(k, salt + 13.0));
    if (h3 < 0.18) continue;
    float h4 = hash(vec2(k, salt + 19.0));
    float alive = thick - (1.0 - h4) * 0.4 + lead * h2;
    if (alive <= 0.0) continue;
    float r = f.y;
    float centre = (k + 0.2 + 0.6 * h1) * spacing;
    float lean = (h2 - 0.5) * 0.7;
    float bend = (noise(vec2(r * 0.02, k * 3.1 + salt)) - 0.5) * spacing * 0.28;
    float curve = (h4 - 0.5) * 0.004 * r * r;
    float x = f.x - centre - r * lean - bend - curve;
    float ax = abs(x);
    float tipFade = smoothstep(0.0, 0.12, alive);
    float w = width * mix(0.45, 1.0, clamp(thick, 0.0, 1.0));
    float spine = 1.0 - smoothstep(w, w + aa * 2.0, ax);
    float sx = x * sign(lean + 1e-3);
    float spineShade = smoothstep(w, w + aa, sx) * (1.0 - smoothstep(w + 0.8, w + 2.0, sx));
    float gap = spacing * (0.09 + 0.05 * h1);
    float side = x > 0.0 ? 0.5 : 0.0;
    float b = (r - ax * 0.58) / gap + side;
    float bi = floor(b);
    float hb = hash(vec2(bi + side * 2.0, k + salt));
    float hb2 = hash(vec2(bi + side * 2.0, k + salt + 5.0));
    float reach = spacing * (0.12 + 0.4 * hb * hb) * smoothstep(-0.05, 0.7, thick);
    float branch = 0.0;
    float branchShade = 0.0;
    if (ax < reach && hb > 0.22) {
      float at = 0.5 + (hb2 - 0.5) * 0.5 + ax * (hb - 0.5) * 0.12 / gap;
      float fb = (fract(b) - at) * gap * 0.86;
      float bw = width * 0.55 * (1.0 - 0.6 * ax / reach);
      float fade = 1.0 - ax / reach;
      branch = (1.0 - smoothstep(bw, bw + aa * 2.0, abs(fb))) * fade;
      branchShade = smoothstep(bw, bw + aa, fb) * (1.0 - smoothstep(bw + 0.7, bw + 1.6, fb)) * fade;
    }
    acc.x = max(acc.x, max(spine, branch * 0.85) * tipFade);
    acc.y = max(acc.y, max(spineShade, branchShade * 0.7) * tipFade);
  }
  return acc;
}

void main() {
  size = uRes / uScale;
  halfSide = 0.5 * min(size.x, size.y);
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uScale;

  float heat = heatAt(p);

  float d = edgeDistance(p) + (fbm(p * 0.006) - 0.5) * 0.5 + (fbm(p * 0.03 + 5.0) - 0.5) * 0.08;
  float thick = (uReach - d) / 0.45;
  float melted = max(0.0, heat * 2.2 + (fbm(p * 0.035 + 7.0) - 0.5) * 0.9 * smoothstep(0.0, 0.2, heat));
  float t = thick - melted;

  vec2 warp = vec2(fbm(p * 0.013 + 3.1), fbm(p * 0.013 + 8.7)) - 0.5;
  vec2 f = edgeFrame(p + warp * 18.0);
  vec2 big = dendrites(f, 96.0, 1.0, t, 0.22, 0.85);
  vec2 mid = dendrites(f + vec2(31.0, 0.0), 41.0, 2.0, t - 0.25, 0.08, 0.6);
  vec2 fine = dendrites(f + vec2(13.0, 0.0), 17.0, 3.0, t - 0.5, 0.0, 0.42);
  float ridge = max(big.x, max(mid.x * 0.75, fine.x * 0.5));
  float shade = max(big.y, max(mid.y * 0.7, fine.y * 0.45)) * (1.0 - ridge) * smoothstep(0.0, 0.3, t);
  vec2 toCorner = min(p, size - p);
  float corner = smoothstep(8.0, 30.0 + uRadius, length(toCorner));
  float rooted = smoothstep(0.5, 6.0, inset(p)) * corner;
  ridge *= rooted;
  shade *= rooted;
  float body = clamp(t, 0.0, 1.0);
  ridge *= 0.35 + 0.65 * body;

  float grain = noise(p * 1.1 + 11.0) * 0.55 + noise(p * 2.6 + 4.0) * 0.45;
  float rime = smoothstep(0.98 - body * 0.8, 1.2 - body * 0.8, grain) * smoothstep(0.0, 0.08, t);
  float haze = smoothstep(0.02, 0.45, t) * (0.55 + 0.45 * fbm(p * 0.03 + 2.0));

  vec3 frostInk = mix(
    mix(vec3(0.80, 0.86, 0.93), uTint, 0.5),
    mix(vec3(0.56, 0.78, 0.95), uTint, 0.65),
    uDaylight
  );
  vec3 deep = mix(
    mix(vec3(0.34, 0.43, 0.56), uTint * 0.5, 0.35),
    vec3(0.22, 0.47, 0.74),
    uDaylight
  );
  vec3 ridgeCol = mix(vec3(1.0), vec3(0.86, 0.95, 1.0), uDaylight);
  float aHaze = (haze * 0.2 + rime * (0.06 + 0.12 * body)) * mix(1.0, 1.55, uDaylight);
  float aRidge = ridge * mix(0.8, 0.92, uDaylight);
  float aShade = shade * (0.3 + 0.2 * body) * mix(1.0, 1.85, uDaylight);

  float e = 3.0;
  vec2 grad = vec2(heatAt(p + vec2(e, 0.0)) - heatAt(p - vec2(e, 0.0)),
    heatAt(p + vec2(0.0, e)) - heatAt(p - vec2(0.0, e))) / (2.0 * e);
  float slope = max(length(grad) * 2.2, 1e-3);
  float edge = (melted - thick) / slope;
  float wetZone = step(0.02, heat) * smoothstep(0.05, 0.25, thick);
  float meniscus = (1.0 - smoothstep(0.0, 1.1, abs(edge))) * wetZone;
  float waterEdge = (1.0 - smoothstep(0.0, 2.5, abs(edge - 3.0))) * wetZone;
  float along = smoothstep(0.3, 0.75, fbm(p * 0.045 + 13.0));
  float aMeniscus = meniscus * 0.4 * along;
  float aWater = waterEdge * 0.14 * (0.4 + 0.6 * along);

  vec3 col = frostInk * aHaze + ridgeCol * aRidge + deep * aShade
    + ridgeCol * aMeniscus + deep * aWater;
  float alpha = aHaze + aRidge + aShade + aMeniscus + aWater;

  vec2 sc = floor(p / 13.0);
  float sh = hash(sc + 71.0);
  if (uSparkle > 0.0 && sh > 0.9 && ridge > 0.45) {
    vec2 sp = (sc + 0.5) * 13.0;
    vec2 dd = abs(p - sp);
    float star = exp(-dot(dd, dd) / 2.0) + (exp(-dd.x * dd.x / 0.35) * exp(-dd.y / 3.0) + exp(-dd.y * dd.y / 0.35) * exp(-dd.x / 3.0)) * 0.5;
    float phase = sh * 91.0 + uTime * (0.35 + 0.5 * hash(sc + 3.0));
    float glint = pow(max(0.0, sin(phase)), 18.0) * uSparkle * body;
    col += vec3(1.0) * star * glint;
    alpha += star * glint;
  }

  alpha = clamp(alpha, 0.0, 0.94);
  col = min(col, vec3(alpha));
  gl_FragColor = vec4(col, alpha);
}
`

const UNIFORMS = [
  'uRes',
  'uScale',
  'uReach',
  'uTime',
  'uSparkle',
  'uTint',
  'uSeed',
  'uHeat',
  'uHeatSpan',
  'uHeatCells',
  'uRadius',
  'uDaylight',
] as const

type UniformName = (typeof UNIFORMS)[number]

interface GlResources {
  program: WebGLProgram
  buffer: WebGLBuffer | null
  texture: WebGLTexture | null
  uniforms: Record<UniformName, WebGLUniformLocation | null>
}

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  return shader
}

/** Hands the program to the graphics driver. Asking how it went makes the page wait, so nothing is asked here. */
function startProgram(gl: WebGLRenderingContext): WebGLProgram | null {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
  const program = gl.createProgram()
  if (!vertex || !fragment || !program) {
    if (vertex) gl.deleteShader(vertex)
    if (fragment) gl.deleteShader(fragment)
    if (program) gl.deleteProgram(program)
    return null
  }
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.bindAttribLocation(program, 0, 'aPos')
  gl.linkProgram(program)
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)
  return program
}

/** How often to look whether the driver is done (ms). */
const COMPILE_POLL = 120

/**
 * Calls `done` once the program can be asked about without holding the page up:
 * at once where the browser cannot tell (then the answer is waited for, as
 * ever). Returns the way to stop waiting.
 */
function whenCompiled(gl: WebGLRenderingContext, program: WebGLProgram, done: () => void): () => void {
  const parallel = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null
  if (!parallel) {
    done()
    return () => {}
  }
  let timer = 0
  const look = () => {
    if (gl.isContextLost()) return
    if (gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) done()
    else timer = window.setTimeout(look, COMPILE_POLL)
  }
  timer = window.setTimeout(look, COMPILE_POLL)
  return () => window.clearTimeout(timer)
}

function setupGl(gl: WebGLRenderingContext, program: WebGLProgram): GlResources | null {
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return null
  }
  gl.useProgram(program)

  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

  const uniforms = {} as Record<UniformName, WebGLUniformLocation | null>
  for (const name of UNIFORMS) uniforms[name] = gl.getUniformLocation(program, name)

  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.uniform1i(uniforms.uHeat, 0)
  gl.disable(gl.DEPTH_TEST)
  gl.clearColor(0, 0, 0, 0)
  return { program, buffer, texture, uniforms }
}

export function createFrostGlass(
  elements: FrostGlassElements,
  options: FrostGlassInitOptions = {},
): FrostGlassEngine | null {
  const { canvas, root } = elements
  const blurLayer = elements.blurLayer ?? null
  const releaseContext = options.releaseContext ?? true

  let gl: WebGLRenderingContext | null = null
  try {
    gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      powerPreference: 'low-power',
    }) as WebGLRenderingContext | null
  } catch {
    gl = null
  }
  if (!gl) return null
  const context = gl

  let resources: GlResources | null = null
  let stopWaiting = () => {}
  /** False when it is already known that there will be no ice. */
  function prepare(): boolean {
    const program = startProgram(context)
    if (!program) return false
    let failed = false
    stopWaiting = whenCompiled(context, program, () => {
      resources = setupGl(context, program)
      failed = !resources
      if (failed) return
      heatDirty = true
      options.onReady?.()
      if (started) wake()
    })
    return !failed
  }

  const live: Required<FrostGlassLiveOptions> = {
    coverage: options.coverage ?? FROST_GLASS_DEFAULTS.coverage,
    growth: options.growth ?? FROST_GLASS_DEFAULTS.growth,
    melt: options.melt ?? FROST_GLASS_DEFAULTS.melt,
    refreeze: options.refreeze ?? FROST_GLASS_DEFAULTS.refreeze,
    tint: options.tint ?? FROST_GLASS_DEFAULTS.tint,
    sparkle: options.sparkle ?? FROST_GLASS_DEFAULTS.sparkle,
    reducedMotion: options.reducedMotion ?? false,
    surfaceMode: options.surfaceMode ?? 'dark',
    active: options.active ?? true,
  }

  const random = mulberry32(options.seed ?? FROST_GLASS_DEFAULTS.seed)
  const seedOffset: [number, number] = [random() * 1000, random() * 1000]
  const maskSeed = Math.floor(random() * 1e6)

  let destroyed = false
  let started = false
  let contextLost = false
  let frame = 0
  let last = 0
  let lastDraw = 0
  let inView = true
  let pageVisible = typeof document === 'undefined' || !document.hidden
  let presence = live.active ? (live.reducedMotion ? 1 : 0) : 0
  let time = 0
  let warm = false
  let cssWidth = 0
  let cssHeight = 0
  let radius = 0
  // Reading clientWidth forces a synchronous layout, so the size is only
  // re-read after the ResizeObserver (or a pixel-ratio change) says it moved.
  let sizeDirty = true
  let sizedRatio = 0
  let grid = createHeatGrid(1, 1)
  let heatBytes = new Uint8Array(grid.data.length)
  let heatDirty = true
  let pointerX = Number.NaN
  let pointerY = Number.NaN

  let resizeObserver: ResizeObserver | null = null

  let maskCanvas: HTMLCanvasElement | null = null
  let maskContext: CanvasRenderingContext2D | null = null
  let maskDirty = true
  let maskAt = 0
  // The ragged edge of the frost, kept per grid: it never changes while the ice
  // grows, and working it out for every cell was most of the cost of a mask.
  let wobbles: { grid: HeatGrid; field: Float32Array } | null = null

  function grown(): number {
    if (live.reducedMotion) return live.active ? 1 : 0
    return 1 - (1 - clamp01(presence)) ** 3
  }

  function reach(): number {
    return clampCoverage(live.coverage) * grown()
  }

  function readRadius(): number {
    if (typeof getComputedStyle !== 'function') return 0
    const value = Number.parseFloat(getComputedStyle(canvas).borderTopLeftRadius)
    return Number.isFinite(value) ? Math.max(0, value) : 0
  }

  function resize(): void {
    const ratio = Math.min(
      (typeof window !== 'undefined' && window.devicePixelRatio) || 1,
      MAX_PIXEL_RATIO,
    )
    if (!sizeDirty && ratio === sizedRatio) return
    // Without a ResizeObserver nothing would report the next change: keep reading.
    sizeDirty = resizeObserver === null
    sizedRatio = ratio
    const width = Math.max(1, canvas.clientWidth)
    const height = Math.max(1, canvas.clientHeight)
    const deviceWidth = Math.max(1, Math.round(width * ratio))
    const deviceHeight = Math.max(1, Math.round(height * ratio))
    if (canvas.width !== deviceWidth || canvas.height !== deviceHeight) {
      canvas.width = deviceWidth
      canvas.height = deviceHeight
    }
    if (width !== cssWidth || height !== cssHeight) {
      cssWidth = width
      cssHeight = height
      radius = readRadius()
      grid = createHeatGrid(width, height)
      heatBytes = new Uint8Array(grid.data.length)
      heatDirty = true
      maskDirty = true
      warm = false
    }
  }

  function uploadHeat(): void {
    if (!resources) return
    const data = grid.data
    for (let i = 0; i < data.length; i++) heatBytes[i] = Math.round((data[i] ?? 0) * 255)
    context.activeTexture(context.TEXTURE0)
    context.bindTexture(context.TEXTURE_2D, resources.texture)
    context.texImage2D(
      context.TEXTURE_2D,
      0,
      context.LUMINANCE,
      grid.cols,
      grid.rows,
      0,
      context.LUMINANCE,
      context.UNSIGNED_BYTE,
      heatBytes,
    )
    heatDirty = false
  }

  function updateMask(now: number): void {
    if (!maskDirty) return
    if (!blurLayer) {
      maskDirty = false
      return
    }
    if (now - maskAt < MASK_INTERVAL && (warm || growing())) return
    if (!maskCanvas && typeof document !== 'undefined') {
      maskCanvas = document.createElement('canvas')
      try {
        // Read back many times a second while the ice grows: kept off the graphics card, where each reading waits for it.
        maskContext = maskCanvas.getContext('2d', { willReadFrequently: true })
      } catch {
        maskContext = null
      }
    }
    if (!maskCanvas || !maskContext) {
      maskDirty = false
      return
    }
    maskAt = now
    maskDirty = false
    const { cols, rows, cell } = grid
    if (maskCanvas.width !== cols || maskCanvas.height !== rows) {
      maskCanvas.width = cols
      maskCanvas.height = rows
    }
    if (wobbles?.grid !== grid) {
      const field = new Float32Array(cols * rows)
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++)
          field[y * cols + x] =
            (valueNoise((x + 0.5) * cell * 0.01, (y + 0.5) * cell * 0.01, maskSeed) - 0.5) * 0.45
      wobbles = { grid, field }
    }
    const { field } = wobbles
    const image = maskContext.createImageData(cols, rows)
    const half = 0.5 * Math.min(cssWidth, cssHeight)
    const front = reach()
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const px = (x + 0.5) * cell
        const py = (y + 0.5) * cell
        const edge = Math.min(px, cssWidth - px, py, cssHeight - py) / half + (field[y * cols + x] ?? 0)
        const heat = grid.data[y * cols + x] ?? 0
        const amount = frostAmount(edge, front) * (1 - Math.min(1, heat * 1.4))
        image.data[(y * cols + x) * 4 + 3] = Math.round(amount * 255)
      }
    }
    maskContext.putImageData(image, 0, 0)
    try {
      blurLayer.style.setProperty('--fancy-frost-mask', `url(${maskCanvas.toDataURL()})`)
    } catch {
      // Leave CSS fallback mask in place when readback is blocked.
    }
  }

  function draw(now: number): void {
    if (destroyed || contextLost || !resources) return
    resize()
    if (heatDirty) uploadHeat()
    const tint = parseHexColor(live.tint, [0.81, 0.9, 1])
    const { uniforms } = resources
    context.viewport(0, 0, canvas.width, canvas.height)
    context.clear(context.COLOR_BUFFER_BIT)
    context.uniform2f(uniforms.uRes, canvas.width, canvas.height)
    context.uniform1f(uniforms.uScale, canvas.width / cssWidth)
    context.uniform1f(uniforms.uReach, reach())
    context.uniform1f(uniforms.uTime, time)
    context.uniform1f(uniforms.uSparkle, clamp01(live.sparkle))
    context.uniform3f(uniforms.uTint, tint[0], tint[1], tint[2])
    context.uniform2f(uniforms.uSeed, seedOffset[0], seedOffset[1])
    context.uniform2f(uniforms.uHeatSpan, grid.cols * grid.cell, grid.rows * grid.cell)
    context.uniform2f(uniforms.uHeatCells, grid.cols, grid.rows)
    context.uniform1f(uniforms.uRadius, radius)
    context.uniform1f(uniforms.uDaylight, live.surfaceMode === 'light' ? 1.0 : 0.0)
    context.drawArrays(context.TRIANGLES, 0, 3)
    lastDraw = now
    updateMask(now)
  }

  function targetPresence(): number {
    return live.active ? 1 : 0
  }

  function growing(): boolean {
    return !live.reducedMotion && Math.abs(presence - targetPresence()) > 0.001
  }

  function glinting(): boolean {
    return !live.reducedMotion && live.active && clamp01(live.sparkle) > 0
  }

  function changing(): boolean {
    return growing() || warm || glinting()
  }

  function shouldRun(): boolean {
    return !destroyed && !contextLost && resources !== null && inView && pageVisible && changing()
  }

  function tick(now: number): void {
    frame = 0
    if (destroyed) return
    const dt = last === 0 ? 0 : Math.min(Math.max((now - last) / 1000, 0), MAX_STEP)
    last = now
    const target = targetPresence()
    const wasGrowing = growing()
    if (wasGrowing) {
      const duration = Math.max(0.4, live.growth)
      const step = dt / duration
      if (presence < target) presence = Math.min(target, presence + step)
      else presence = Math.max(target, presence - step)
      maskDirty = true
    } else if (live.reducedMotion) {
      presence = target
    }
    if (warm) {
      warm = coolHeat(grid, dt, live.refreeze)
      heatDirty = true
      maskDirty = true
    }
    time += dt
    const glintOnly = !wasGrowing && !warm && !heatDirty && !maskDirty
    if (!glintOnly || now - lastDraw >= 1000 / SPARKLE_FPS - 2) draw(now)
    if (shouldRun()) frame = requestAnimationFrame(tick)
    else last = 0
  }

  function wake(): void {
    if (destroyed) return
    if (frame !== 0) return
    if (shouldRun()) {
      last = 0
      frame = requestAnimationFrame(tick)
    } else {
      draw(typeof performance !== 'undefined' ? performance.now() : 0)
    }
  }

  function localPoint(event: PointerEvent): [number, number] {
    const rect = canvas.getBoundingClientRect()
    const sx = rect.width > 0 ? cssWidth / rect.width : 1
    const sy = rect.height > 0 ? cssHeight / rect.height : 1
    return [(event.clientX - rect.left) * sx, (event.clientY - rect.top) * sy]
  }

  function onPointerMove(event: PointerEvent): void {
    if (!live.melt || live.reducedMotion || destroyed || contextLost) return
    if (cssWidth <= 1) resize()
    const [x, y] = localPoint(event)
    const fromX = Number.isNaN(pointerX) ? x : pointerX
    const fromY = Number.isNaN(pointerY) ? y : pointerY
    const moved = Math.hypot(x - fromX, y - fromY)
    const amount = event.type === 'pointerdown' ? 0.9 : Math.min(1, 0.35 + moved * 0.025)
    depositHeat(grid, fromX, fromY, x, y, MELT_RADIUS, amount)
    pointerX = x
    pointerY = y
    warm = true
    heatDirty = true
    maskDirty = true
    wake()
  }

  function onPointerLeave(): void {
    pointerX = Number.NaN
    pointerY = Number.NaN
  }

  function onVisibility(): void {
    pageVisible = !document.hidden
    wake()
  }

  function onContextLost(event: Event): void {
    event.preventDefault()
    contextLost = true
    stopWaiting()
    resources = null
    if (frame !== 0) cancelAnimationFrame(frame)
    frame = 0
  }

  function onContextRestored(): void {
    if (destroyed) return
    contextLost = false
    prepare()
  }

  if (!prepare()) return null

  root.addEventListener('pointermove', onPointerMove)
  root.addEventListener('pointerdown', onPointerMove)
  root.addEventListener('pointerleave', onPointerLeave)
  root.addEventListener('pointercancel', onPointerLeave)
  canvas.addEventListener('webglcontextlost', onContextLost, false)
  canvas.addEventListener('webglcontextrestored', onContextRestored, false)
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibility)
  }

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      sizeDirty = true
      maskDirty = true
      wake()
    })
    resizeObserver.observe(canvas)
  }

  let intersectionObserver: IntersectionObserver | null = null
  if (typeof IntersectionObserver !== 'undefined') {
    intersectionObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) inView = entry.isIntersecting
      wake()
    })
    intersectionObserver.observe(canvas)
  }

  started = true
  wake()

  return {
    setOptions(next) {
      if (destroyed) return
      if (next.coverage !== undefined) live.coverage = next.coverage
      if (next.growth !== undefined) live.growth = next.growth
      if (next.melt !== undefined) live.melt = next.melt
      if (next.refreeze !== undefined) live.refreeze = next.refreeze
      if (next.tint !== undefined) live.tint = next.tint
      if (next.sparkle !== undefined) live.sparkle = next.sparkle
      if (next.surfaceMode !== undefined) live.surfaceMode = next.surfaceMode
      if (next.active !== undefined) live.active = next.active
      if (next.reducedMotion !== undefined) {
        live.reducedMotion = next.reducedMotion
        if (next.reducedMotion) {
          presence = live.active ? 1 : 0
          grid.data.fill(0)
          warm = false
          heatDirty = true
        }
      }
      maskDirty = true
      if (frame === 0) wake()
    },
    getState() {
      return { grown: grown(), warm }
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      stopWaiting()
      if (frame !== 0) cancelAnimationFrame(frame)
      frame = 0
      root.removeEventListener('pointermove', onPointerMove)
      root.removeEventListener('pointerdown', onPointerMove)
      root.removeEventListener('pointerleave', onPointerLeave)
      root.removeEventListener('pointercancel', onPointerLeave)
      canvas.removeEventListener('webglcontextlost', onContextLost, false)
      canvas.removeEventListener('webglcontextrestored', onContextRestored, false)
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility)
      }
      resizeObserver?.disconnect()
      intersectionObserver?.disconnect()
      blurLayer?.style.removeProperty('--fancy-frost-mask')
      maskCanvas = null
      maskContext = null
      if (resources) {
        context.deleteTexture(resources.texture)
        context.deleteBuffer(resources.buffer)
        context.deleteProgram(resources.program)
        resources = null
      }
      if (releaseContext) context.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}

export interface FrostGlassProps extends Omit<HTMLAttributes<HTMLDivElement>, 'className'> {
  coverage?: number
  growth?: number
  melt?: boolean
  refreeze?: number
  tint?: string
  sparkle?: number
  blur?: number
  seed?: number
  /** Allows the caller to force reduced motion (e.g. from the site MotionGate). */
  reducedMotion?: boolean
  surfaceMode?: 'dark' | 'light'
  /** Smoothly fades frost layers in/out without hiding child content. */
  frostActive?: boolean
  className?: string
  children?: ReactNode
}

function toReactStyle(declarations: Array<[string, string]>): CSSProperties {
  const style: Record<string, string> = {}
  for (const [property, value] of declarations) {
    const key = property
      .replace(/^-webkit-/, 'Webkit-')
      .replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())
    style[key] = value
  }
  return style as CSSProperties
}

export function FrostGlass({
  coverage = FROST_GLASS_DEFAULTS.coverage,
  growth = FROST_GLASS_DEFAULTS.growth,
  melt = FROST_GLASS_DEFAULTS.melt,
  refreeze = FROST_GLASS_DEFAULTS.refreeze,
  tint = FROST_GLASS_DEFAULTS.tint,
  sparkle = FROST_GLASS_DEFAULTS.sparkle,
  blur = FROST_GLASS_DEFAULTS.blur,
  seed = FROST_GLASS_DEFAULTS.seed,
  reducedMotion: reducedMotionProp,
  surfaceMode = 'dark',
  frostActive = true,
  className = '',
  children,
  ...rest
}: FrostGlassProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const blurRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<FrostGlassEngine | null>(null)
  const [ready, setReady] = useState(false)
  const systemReducedMotion = useReducedMotion()
  const effectiveReducedMotion = reducedMotionProp ?? systemReducedMotion

  // No drawing context (and no shader to compile) until there is frost to show.
  const [wanted, setWanted] = useState(frostActive)
  if (frostActive && !wanted) setWanted(true)

  const initRef = useLiveRef({
    coverage,
    growth,
    melt,
    refreeze,
    tint,
    sparkle,
    reducedMotion: effectiveReducedMotion,
    surfaceMode,
    active: frostActive,
    seed,
  })

  useEffect(() => {
    const canvas = canvasRef.current
    const root = rootRef.current
    if (!wanted || !canvas || !root) return
    let cancelled = false
    const instance = createFrostGlass(
      { canvas, root, blurLayer: blurRef.current },
      {
        ...initRef.current,
        releaseContext: false,
        onReady: () =>
          queueMicrotask(() => {
            if (!cancelled) setReady(true)
          }),
      },
    )
    if (!instance) return
    engineRef.current = instance
    return () => {
      cancelled = true
      engineRef.current = null
      instance.destroy()
    }
  }, [initRef, wanted])

  useEffect(() => {
    engineRef.current?.setOptions({
      coverage,
      growth,
      melt,
      refreeze,
      tint,
      sparkle,
      reducedMotion: effectiveReducedMotion,
      surfaceMode,
      active: frostActive,
    })
  }, [coverage, growth, melt, refreeze, tint, sparkle, effectiveReducedMotion, surfaceMode, frostActive])

  const layerOpacityStyle: CSSProperties = {
    opacity: frostActive ? 1 : 0,
    transition: effectiveReducedMotion
      ? 'none'
      : 'opacity 2000ms cubic-bezier(0.22, 1, 0.36, 1)',
  }

  return (
    <div
      ref={rootRef}
      {...rest}
      className={cn('fancy-frost-glass relative isolate overflow-hidden', className)}
      data-ready={ready ? '' : undefined}
    >
      {children}
      <div
        ref={blurRef}
        className="fancy-frost-glass-blur pointer-events-none absolute inset-0 rounded-[inherit]"
        style={{ ...toReactStyle(blurLayerDeclarations(blur, coverage)), ...layerOpacityStyle }}
        aria-hidden="true"
      />
      {ready ? null : (
        <div
          className="fancy-frost-glass-fallback pointer-events-none absolute inset-0 rounded-[inherit]"
          style={{ background: fallbackBackground(tint, coverage, surfaceMode), ...layerOpacityStyle }}
          aria-hidden="true"
        />
      )}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 block h-full w-full rounded-[inherit]"
        style={layerOpacityStyle}
        aria-hidden="true"
      />
    </div>
  )
}

export default FrostGlass
