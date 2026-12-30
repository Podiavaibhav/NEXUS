/* eslint-disable */
// Delivered by Originkit · stack: nextjs · styling: tailwind
"use client"

import * as React from "react"
import { useEffect, useRef } from "react"

const MAX_DPR = 2
const SPAN = 2.4

const VERT_SRC = `
precision highp float;

attribute vec2 a_cell;

uniform vec2  uRes;
uniform float uTime, uPx, uFreq, uContrast, uDpr;
uniform vec2  uOrigin;

varying float v_scale;
varying float v_ramp;

void main(){
  float ar = uRes.x / max(uRes.y, 1.0);
  vec2 p = (a_cell - 0.5) * 2.0 * vec2(ar, 1.0) * ${SPAN.toFixed(2)};

  float dist = length(p - uOrigin);
  float s = sin(dist * uFreq - uTime * 2.5) * 0.5 + 0.5;
  s = pow(s, uContrast);

  v_scale = s;
  v_ramp = clamp(a_cell.y, 0.0, 1.0);

  gl_PointSize = max(s * uPx * uDpr, 0.0);
  gl_Position = vec4(p / vec2(ar, 1.0) / ${SPAN.toFixed(2)}, 0.0, 1.0);
}
`

const FRAG_SRC = `
precision mediump float;

uniform vec3 uBase, uAccent;

varying float v_scale;
varying float v_ramp;

void main(){
  vec2 q = gl_PointCoord - 0.5;
  float d = length(q) * 2.0;
  if (d > 1.0) discard;
  float m = 1.0 - smoothstep(0.70, 1.0, d);
  vec3 col = mix(uBase, uAccent, v_ramp);
  float a = v_scale * 0.9 * m;
  gl_FragColor = vec4(col * a, a);
}
`

function compile(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
    const sh = gl.createShader(type)
    if (!sh) return null
    gl.shaderSource(sh, src)
    gl.compileShader(sh)
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error("HalftonePulse shader:", gl.getShaderInfoLog(sh))
        gl.deleteShader(sh)
        return null
    }
    return sh
}

function parseColor(input: string | undefined, fb: [number, number, number]): [number, number, number] {
    if (!input) return fb
    const str = String(input).trim()
    if (str.charAt(0) === "#") {
        let hex = str.slice(1)
        if (hex.length === 3 || hex.length === 4) {
            hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2]
        }
        if (hex.length >= 6) {
            const r = parseInt(hex.slice(0, 2), 16)
            const g = parseInt(hex.slice(2, 4), 16)
            const b = parseInt(hex.slice(4, 6), 16)
            if (!isNaN(r) && !isNaN(g) && !isNaN(b)) return [r / 255, g / 255, b / 255]
        }
        return fb
    }
    const m = str.match(/[\d.]+/g)
    if (m && m.length >= 3) {
        return [
            Math.min(255, parseFloat(m[0])) / 255,
            Math.min(255, parseFloat(m[1])) / 255,
            Math.min(255, parseFloat(m[2])) / 255,
        ]
    }
    return fb
}

function num(v: unknown, fb: number): number {
    return typeof v === "number" && isFinite(v) ? v : fb
}

function clampN(v: number, lo: number, hi: number): number {
    return v < lo ? lo : v > hi ? hi : v
}

function grid(n: number): { cell: Float32Array; count: number } {
    const cols = Math.max(2, n)
    const rows = Math.max(2, Math.round(n * 0.68))
    const count = cols * rows
    const cell = new Float32Array(count * 2)
    let k = 0
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            cell[k * 2] = cols > 1 ? x / (cols - 1) : 0.5
            cell[k * 2 + 1] = rows > 1 ? y / (rows - 1) : 0.5
            k++
        }
    }
    return { cell, count }
}

type WaveGroup = { frequency?: number; contrast?: number }
const WAVE_DEFAULTS: Required<WaveGroup> = { frequency: 100, contrast: 100 }

interface HalftonePulseProps {
    style?: React.CSSProperties
    width?: number
    height?: number
    background?: string
    baseColor?: string
    accentColor?: string
    density?: number
    dotSize?: number
    speed?: number
    hover?: number
    wave?: WaveGroup
    /** Local patch: where the ripple starts when the pointer is away, 0–1 across and down. */
    origin?: { x: number; y: number }
}

export default function HalftonePulse(props: HalftonePulseProps) {
    const {
        style,
        background = "#0A0A0A",
        baseColor = "#FFFFFF",
        accentColor = "#FFFFFF",
        density = 55,
        dotSize = 100,
        speed = 50,
        hover = 200,
        wave,
        width,
        height,
        origin,
    } = props

    const wave_ = { ...WAVE_DEFAULTS, ...(wave || {}) }

    const canvasRef = useRef<HTMLCanvasElement>(null)
    const home = { x: origin?.x ?? 0.5, y: origin?.y ?? 0.5 }
    const homeRef = useRef(home)
    homeRef.current = home
    const ptrRef = useRef({ tx: home.x, ty: home.y, x: home.x, y: home.y, inside: false })
    const sizeRef = useRef({ w: 0, h: 0 })
    sizeRef.current = { w: num(width, 0), h: num(height, 0) }

    const vRef = useRef<Record<string, number | string>>({})
    vRef.current = {
        base: baseColor,
        accent: accentColor,
        density: Math.round(clampN(num(density, 60), 12, 160)),
        dotSize: clampN(num(dotSize, 100), 20, 400) / 100,
        speed: clampN(num(speed, 50), 0, 100) / 50,
        hover: clampN(num(hover, 100), 0, 200) / 100,
        frequency: (clampN(num(wave_.frequency, 100), 20, 400) / 100) * 6.0,
        contrast: (clampN(num(wave_.contrast, 100), 20, 400) / 100) * 1.0,
    }

    useEffect(() => {
        const canvas = canvasRef.current
        if (!canvas) return
        const gl = canvas.getContext("webgl", {
            alpha: true,
            antialias: false,
            depth: false,
            premultipliedAlpha: true,
        })
        if (!gl) {
            console.error("HalftonePulse: WebGL unavailable")
            return
        }

        const vs = compile(gl, gl.VERTEX_SHADER, VERT_SRC)
        const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG_SRC)
        if (!vs || !fs) return
        const prog = gl.createProgram()
        if (!prog) return
        gl.attachShader(prog, vs)
        gl.attachShader(prog, fs)
        gl.linkProgram(prog)
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            console.error("HalftonePulse link:", gl.getProgramInfoLog(prog))
            return
        }
        gl.useProgram(prog)

        const aCell = gl.getAttribLocation(prog, "a_cell")
        gl.enableVertexAttribArray(aCell)

        const locs: Record<string, WebGLUniformLocation | null> = {}
        const u = (name: string) => {
            if (!(name in locs)) locs[name] = gl.getUniformLocation(prog, name)
            return locs[name]
        }

        const bCell = gl.createBuffer()
        let builtFor = 0
        let count = 0
        const build = (n: number) => {
            const g = grid(n)
            gl.bindBuffer(gl.ARRAY_BUFFER, bCell)
            gl.bufferData(gl.ARRAY_BUFFER, g.cell, gl.STATIC_DRAW)
            builtFor = n
            count = g.count
        }

        let raf = 0
        let last = performance.now()
        const PTR_RATE = 4.5
        let clock = 0

        const render = (now: number) => {
            const dt = Math.min(0.05, (now - last) / 1000)
            last = now
            const v = vRef.current
            clock = (clock + dt * (v.speed as number)) % 3600

            const ptr = ptrRef.current
            if (!ptr.inside) {
                ptr.tx = homeRef.current.x
                ptr.ty = homeRef.current.y
            }
            const k = 1 - Math.exp(-dt * PTR_RATE)
            ptr.x += (ptr.tx - ptr.x) * k
            ptr.y += (ptr.ty - ptr.y) * k

            const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
            const cw = sizeRef.current.w || canvas.clientWidth || 1200
            const ch = sizeRef.current.h || canvas.clientHeight || 800
            const bw = Math.max(1, Math.round(cw * dpr))
            const bh = Math.max(1, Math.round(ch * dpr))
            if (canvas.width !== bw || canvas.height !== bh) {
                canvas.width = bw
                canvas.height = bh
            }
            gl.viewport(0, 0, bw, bh)

            const wantN = v.density as number
            if (wantN !== builtFor) build(wantN)

            gl.clearColor(0, 0, 0, 0)
            gl.clear(gl.COLOR_BUFFER_BIT)
            gl.disable(gl.DEPTH_TEST)
            gl.enable(gl.BLEND)
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

            gl.bindBuffer(gl.ARRAY_BUFFER, bCell)
            gl.vertexAttribPointer(aCell, 2, gl.FLOAT, false, 0, 0)

            const pitch = Math.min(bw, bh) / Math.max(wantN, 1)
            gl.uniform2f(u("uRes"), bw, bh)
            gl.uniform1f(u("uTime"), clock)
            gl.uniform1f(u("uPx"), Math.max(1.0, (pitch / dpr) * 0.9 * (v.dotSize as number)))
            gl.uniform1f(u("uDpr"), dpr)
            gl.uniform1f(u("uFreq"), v.frequency as number)
            gl.uniform1f(u("uContrast"), v.contrast as number)

            gl.uniform2f(
                u("uOrigin"),
                (ptr.x - 0.5) * 2 * (bw / Math.max(bh, 1)) * SPAN * (v.hover as number),
                (0.5 - ptr.y) * 2 * SPAN * (v.hover as number)
            )
            const cb = parseColor(v.base as string, [1, 1, 1])
            const ca = parseColor(v.accent as string, [0.984, 0.749, 0.141])
            gl.uniform3f(u("uBase"), cb[0], cb[1], cb[2])
            gl.uniform3f(u("uAccent"), ca[0], ca[1], ca[2])

            gl.drawArrays(gl.POINTS, 0, count)
            raf = requestAnimationFrame(render)
        }

        build(vRef.current.density as number)

        const track = (e: PointerEvent) => {
            const r = canvas.getBoundingClientRect()
            if (r.width <= 0 || r.height <= 0) return
            ptrRef.current.tx = clampN((e.clientX - r.left) / r.width, 0, 1)
            ptrRef.current.ty = clampN((e.clientY - r.top) / r.height, 0, 1)
            ptrRef.current.inside = true
        }
        // Local patch: on leave the ripple returns to `origin` instead of the centre.
        const onLeave = () => {
            ptrRef.current.inside = false
        }
        canvas.addEventListener("pointermove", track)
        canvas.addEventListener("pointerenter", track)
        canvas.addEventListener("pointerleave", onLeave)

        raf = requestAnimationFrame(render)

        return () => {
            cancelAnimationFrame(raf)
            canvas.removeEventListener("pointermove", track)
            canvas.removeEventListener("pointerenter", track)
            canvas.removeEventListener("pointerleave", onLeave)
        }
    }, [])

    return (
        <div
            style={{
                position: "relative",
                overflow: "hidden",
                background,
                minWidth: 1200,
                minHeight: 800,
                width: typeof width === "number" && width > 0 ? width : "100%",
                height: typeof height === "number" && height > 0 ? height : "100%",
                ...style,
            }}
        >
            <canvas
                ref={canvasRef}
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
            />
        </div>
    )
}