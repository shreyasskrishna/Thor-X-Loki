import { useEffect, useRef } from 'react'

export default function Stars({ pointer, theme = 'thor' }) {
  const ref = useRef(null)
  const targetMix = useRef(theme === 'loki' ? 1 : 0)
  targetMix.current = theme === 'loki' ? 1 : 0

  useEffect(() => {
    const cv = ref.current, g = cv.getContext('2d')
    const dpr = Math.min(devicePixelRatio || 1, 2)
    let stars = [], raf, mix = targetMix.current
    const init = () => {
      cv.width = innerWidth * dpr; cv.height = innerHeight * dpr
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      stars = Array.from({ length: Math.min(340, (innerWidth / 3.2) | 0) }, () => ({
        x: Math.random() * innerWidth, y: Math.random() * innerHeight,
        z: Math.random() * 0.9 + 0.1, t: Math.random() * 6,
        d: Math.random() < 0.1 ? (Math.random() < 0.5 ? '0' : '1') : '',
      }))
    }
    const tick = (t) => {
      mix += (targetMix.current - mix) * 0.06
      const r = Math.round(170 * (1 - mix) + 110 * mix)
      const gr = Math.round(200 * (1 - mix) + 225 * mix)
      const bl = Math.round(255 * (1 - mix) + 90 * mix)
      g.clearRect(0, 0, innerWidth, innerHeight)
      const { x: mx, y: my } = pointer.current
      for (const s of stars) {
        s.y += s.z * 0.08; s.x -= s.z * 0.03
        if (s.y > innerHeight) s.y = 0
        if (s.x < 0) s.x = innerWidth
        const a = (0.25 + 0.75 * Math.abs(Math.sin((t / 1400) * s.z + s.t))) * s.z
        g.fillStyle = `rgba(${r},${gr},${bl},${a})`
        const x = s.x + mx * s.z * 18, y = s.y + my * s.z * 18
        if (s.d) { g.font = '7px monospace'; g.fillText(s.d, x, y) }
        else g.fillRect(x, y, s.z > 0.7 ? 2 : 1, s.z > 0.7 ? 2 : 1)
      }
      raf = requestAnimationFrame(tick)
    }
    init(); raf = requestAnimationFrame(tick)
    addEventListener('resize', init)
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', init) }
  }, [pointer])

  return <canvas ref={ref} className="stars" aria-hidden="true" />
}
