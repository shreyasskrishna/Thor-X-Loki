import { useRef, useState } from 'react'
import GlyphPortrait from './GlyphPortrait.jsx'
import Stars from './Stars.jsx'

const SCENES = {
  thor: { src: `${import.meta.env.BASE_URL}thor.jpg`, focusY: 0, zoom: 1.28, label: 'Thor, rendered in binary glyphs' },
  loki: { src: `${import.meta.env.BASE_URL}loki.jpg`, focusY: 0.15, zoom: 1.22, label: 'Loki, rendered in binary glyphs' },
}

export default function App() {
  const [screen, setScreen] = useState('thor')
  const pointer = useRef({ x: 0, y: 0 })
  const stage = useRef(null)
  const isLoki = screen === 'loki'

  const onMove = (e) => {
    const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5
    pointer.current = { x, y }
    stage.current.style.setProperty('--px', `${-x * 16}px`)
    stage.current.style.setProperty('--py', `${-y * 12}px`)
  }

  return (
    <div className={`app ${screen}`} onPointerMove={onMove}>
      <Stars pointer={pointer} theme={screen} />
      <div ref={stage} className="stage">
        <div className="float"><GlyphPortrait scenes={SCENES} activeKey={screen} /></div>
      </div>
      <button
        type="button"
        className="switch-btn"
        onClick={() => setScreen((s) => (s === 'thor' ? 'loki' : 'thor'))}
        title="True Identity"
        aria-label={isLoki ? 'True Identity: switch to Thor' : 'True Identity: switch to Loki'}
      >
        <span className="switch-dot" aria-hidden="true" />
      </button>
    </div>
  )
}
