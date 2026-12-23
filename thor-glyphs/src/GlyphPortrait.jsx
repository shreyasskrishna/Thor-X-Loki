import { useEffect, useRef } from 'react'

const MIX_STEPS = 16
const MIXED_COLORS = Array.from({ length: MIX_STEPS + 1 }, (_, step) => {
  const m = step / MIX_STEPS
  return Array.from({ length: 32 }, (_, lv) => {
    const b = lv / 31
    const h = (224 - b * 14) * (1 - m) + (118 - b * 10) * m
    const s = (96 - b * 50) * (1 - m) + (82 - b * 22) * m
    const l = (10 + b * 74) * (1 - m) + (9 + b * 68) * m
    return `hsl(${h.toFixed(0)},${s.toFixed(0)}%,${l.toFixed(0)}%)`
  })
})

function sampleImage(img, cols, rows, focusY, zoom, W, H) {
  const s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * zoom
  const dw = img.naturalWidth * s * (cols / W)
  const dh = img.naturalHeight * s * (rows / H)
  const off = document.createElement('canvas')
  off.width = cols
  off.height = rows
  const o = off.getContext('2d', { willReadFrequently: true })
  o.drawImage(img, (cols - dw) / 2, (rows - dh) * focusY, dw, dh)
  const d = o.getImageData(0, 0, cols, rows).data
  const grid = new Float32Array(cols * rows)
  for (let i = 0; i < grid.length; i++) {
    const lum = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.5 + d[i * 4 + 2] * 0.2) / 255
    const b = Math.min(1, Math.pow(Math.max(0, lum - 0.075) * 1.78, 0.82)) // lift detail in the dark armour and face while keeping background black
    grid[i] = b < 0.05 ? -1 : b
  }
  return grid
}

// Converts photos into binary 0/1 glyphs and smoothly merges blue and green pixels on switch.
export default function GlyphPortrait({ scenes, activeKey }) {
  const ref = useRef(null)
  const activeRef = useRef(activeKey)
  const transitionFn = useRef(null)

  useEffect(() => {
    const cv = ref.current, ctx = cv.getContext('2d')
    const dpr = Math.min(devicePixelRatio || 1, 2)
    let cols = 0, rows = 0, cw = 5, ch = 6.5, W = 0, H = 0
    let dispB = new Float32Array(0), dispM = new Float32Array(0), seeds = new Float32Array(0)
    let fromB = new Float32Array(0), fromM = new Float32Array(0)
    let targetKey = activeRef.current
    let morphRaf = 0, morphStart = 0, prevT = 0
    const MORPH_MS = 950
    const imgs = {}
    const grids = {}

    const drawCell = (i, clear) => {
      const b = dispB[i]
      const x = (i % cols) * cw, y = ((i / cols) | 0) * ch
      if (clear) ctx.clearRect(x, y, cw, ch)
      if (b < 0.05) return
      const step = Math.max(0, Math.min(MIX_STEPS, Math.round(dispM[i] * MIX_STEPS)))
      ctx.fillStyle = MIXED_COLORS[step][(b * 31) | 0]
      ctx.fillText(Math.random() < 0.25 + b * 0.5 ? '0' : '1', x, y)
    }

    const drawAll = () => {
      ctx.clearRect(0, 0, W, H)
      for (let i = 0; i < dispB.length; i++) drawCell(i, false)
    }

    const buildSeeds = (cCount, rCount) => {
      const len = cCount * rCount
      const arr = new Float32Array(len)
      for (let i = 0; i < len; i++) {
        const c = i % cCount, r = (i / cCount) | 0
        const radial = Math.hypot(c / cCount - 0.5, (r / rCount - 0.42) * 0.85)
        arr[i] = Math.min(1, radial * 0.52 + Math.random() * 0.55)
      }
      return arr
    }

    const build = () => {
      W = innerWidth; H = innerHeight
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      cw = Math.max(3.8, W / 230); ch = cw * 1.3
      cols = Math.floor(W / cw); rows = Math.floor(H / ch)
      ctx.font = `${ch * 0.96}px "Space Mono",monospace`; ctx.textBaseline = 'top'

      for (const [k, cfg] of Object.entries(scenes)) {
        const im = imgs[k]
        if (im?.complete && im.naturalWidth) {
          grids[k] = sampleImage(im, cols, rows, cfg.focusY, cfg.zoom, W, H)
        }
      }

      const activeGrid = grids[targetKey]
      if (!activeGrid) return
      cancelAnimationFrame(morphRaf); morphRaf = 0
      dispB = new Float32Array(activeGrid)
      dispM = new Float32Array(activeGrid.length).fill(targetKey === 'loki' ? 1 : 0)
      seeds = buildSeeds(cols, rows)
      drawAll()
    }

    const startMorph = (nextKey) => {
      targetKey = nextKey
      const nextGrid = grids[nextKey]
      if (!nextGrid || !dispB.length) {
        build()
        return
      }
      cancelAnimationFrame(morphRaf)
      fromB = new Float32Array(dispB)
      fromM = new Float32Array(dispM)
      const targetM = nextKey === 'loki' ? 1 : 0
      if (seeds.length !== nextGrid.length) seeds = buildSeeds(cols, rows)
      morphStart = performance.now()
      prevT = 0
      let lastDraw = 0

      const stepFrame = (now) => {
        const t = Math.min(1, (now - morphStart) / MORPH_MS)
        if (t < 1 && now - lastDraw < 32) {
          morphRaf = requestAnimationFrame(stepFrame)
          return
        }
        lastDraw = now
        for (let i = 0; i < nextGrid.length; i++) {
          const s = seeds[i] * 0.55
          const prevP = (prevT - s) / 0.45
          const rawP = (t - s) / 0.45
          if (rawP <= 0 || prevP >= 1) continue
          const p = rawP >= 1 ? 1 : rawP * rawP * (3 - 2 * rawP)
          const b0 = fromB[i] < 0 ? 0 : fromB[i]
          const b1 = nextGrid[i] < 0 ? 0 : nextGrid[i]
          const b = b0 * (1 - p) + b1 * p
          dispB[i] = rawP >= 1 ? nextGrid[i] : (b < 0.05 ? -1 : b)
          dispM[i] = fromM[i] * (1 - p) + targetM * p
          drawCell(i, true)
        }
        prevT = t
        if (t < 1) {
          morphRaf = requestAnimationFrame(stepFrame)
        } else {
          morphRaf = 0
          dispB.set(nextGrid)
          dispM.fill(targetM)
        }
      }
      morphRaf = requestAnimationFrame(stepFrame)
    }

    transitionFn.current = startMorph

    for (const [k, cfg] of Object.entries(scenes)) {
      const im = new Image()
      imgs[k] = im
      im.onload = () => {
        if (!cols || !rows) {
          build()
          return
        }
        grids[k] = sampleImage(im, cols, rows, cfg.focusY, cfg.zoom, W, H)
        if (k === targetKey) {
          if (!dispB.length) build()
          else startMorph(k)
        }
      }
      im.src = cfg.src
    }

    build()

    const shimmer = setInterval(() => {
      if (document.hidden || !dispB.length || morphRaf) return
      for (let n = 0; n < Math.min(500, dispB.length / 40); n++) drawCell((Math.random() * dispB.length) | 0, true)
    }, 80)

    let t; const onResize = () => { clearTimeout(t); t = setTimeout(build, 150) }
    addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(morphRaf)
      clearInterval(shimmer)
      removeEventListener('resize', onResize)
    }
  }, [scenes])

  useEffect(() => {
    if (activeRef.current === activeKey) return
    activeRef.current = activeKey
    transitionFn.current?.(activeKey)
  }, [activeKey])

  return <canvas ref={ref} className="portrait" role="img" aria-label={scenes[activeKey].label} />
}
