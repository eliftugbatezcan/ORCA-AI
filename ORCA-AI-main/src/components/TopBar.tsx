import { useEffect, useState } from 'react'
import { manifest, useStore } from '../engine/store'
import { scenarios } from '../data'

const SPEEDS = [0.5, 1, 2]

export function TopBar() {
  const {
    scenarioId, selectScenario, phase, speed, setSpeed, toggle, rewind,
    externalRequests, setWhatIsReal,
  } = useStore()
  const [online, setOnline] = useState(() => navigator.onLine)
  const [clock, setClock] = useState(() => new Date())
  const [tip, setTip] = useState(false)

  useEffect(() => {
    const on = () => setOnline(navigator.onLine)
    addEventListener('online', on); addEventListener('offline', on)
    const t = setInterval(() => setClock(new Date()), 1000)
    return () => {
      removeEventListener('online', on); removeEventListener('offline', on)
      clearInterval(t)
    }
  }, [])

  const paused = phase !== 'playing'

  return (
    <header
      className="flex items-center justify-between border-b border-[var(--line)]
                 bg-[var(--bg-panel)] px-4"
      style={{ height: 'var(--h-topbar)' }}
    >
      <div className="num text-[13px] tracking-[0.16em] text-[var(--text)]">
        {manifest.mission.toUpperCase()} · {manifest.channel_group.toUpperCase()} ·{' '}
        <span className="text-[var(--warn)]">REPLAY</span>
      </div>

      {/* cevrimdisi rozeti - iddia degil, olcum */}
      <div
        className="relative"
        onMouseEnter={() => setTip(true)}
        onMouseLeave={() => setTip(false)}
      >
        <button
          type="button"
          onFocus={() => setTip(true)}
          onBlur={() => setTip(false)}
          className="flex items-center gap-2 rounded border border-[var(--line)] px-2.5 py-1"
        >
          <span
            className="inline-block h-1.5 w-1.5 rounded-full"
            style={{ background: externalRequests === 0 ? 'var(--accent)' : 'var(--danger)' }}
          />
          <span className="text-[11.5px] text-[var(--text)]">
            Dış ağ isteği: <span className="num">{externalRequests}</span>
          </span>
          <span className="num text-[10px] text-[var(--text-dim)]">
            {online ? 'ağ var' : 'çevrimdışı'}
          </span>
        </button>
        {tip && (
          <div className="absolute left-1/2 top-full z-40 mt-1 w-[330px] -translate-x-1/2 rounded
                          border border-[var(--line)] bg-[var(--bg-raised)] p-2.5 text-[11.5px]
                          leading-snug text-[var(--text-dim)]">
            Sayaç <span className="num">performance.getEntriesByType('resource')</span> üzerinden
            kendi origin'i dışına giden istekleri sayar. Ağ bağlantısı olsa bile bu uygulama
            hiçbir dış istek yapmaz: font, kütüphane ve veri sayfanın içine gömülüdür.
          </div>
        )}
      </div>

      <div className="flex items-center gap-3">
        <select
          value={scenarioId}
          onChange={(e) => selectScenario(e.target.value)}
          disabled={phase === 'playing'}
          title={phase === 'playing' ? 'Senaryo değiştirmek için önce duraklatın (Space)' : ''}
          className="num rounded border border-[var(--line)] bg-[var(--bg-raised)] px-2 py-1
                     text-[11.5px] text-[var(--text)] disabled:opacity-45"
        >
          {manifest.scenarios.map((s, i) => (
            <option key={s} value={s}>{i + 1} · {scenarios[s]?.title ?? s}</option>
          ))}
        </select>

        <div className="flex items-center gap-1">
          <Btn onClick={rewind} label="başa sar" mono="R" />
          <Btn onClick={toggle} label={paused ? 'oynat' : 'duraklat'} mono="Space"
               accent={paused} />
        </div>

        <div className="flex overflow-hidden rounded border border-[var(--line)]">
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSpeed(s)}
              className="num px-2 py-1 text-[11px]"
              style={{
                background: speed === s ? 'var(--bg-raised)' : 'transparent',
                color: speed === s ? 'var(--accent)' : 'var(--text-dim)',
              }}
            >
              {s}x
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setWhatIsReal(true)}
          className="rounded border border-[var(--line)] px-2.5 py-1 text-[11.5px]
                     text-[var(--text)] hover:border-[var(--accent)]"
        >
          Bu demoda ne gerçek? <span className="num text-[10.5px]">[?]</span>
        </button>

        <span className="num w-[68px] text-right text-[12px] text-[var(--text-dim)]">
          {clock.toLocaleTimeString('tr-TR')}
        </span>
      </div>
    </header>
  )
}

function Btn({ onClick, label, mono, accent }: {
  onClick: () => void; label: string; mono: string; accent?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded border border-[var(--line)] px-2.5 py-1 text-[11.5px]"
      style={{ color: accent ? 'var(--accent)' : 'var(--text)' }}
    >
      {label} <span className="num text-[10px] text-[var(--text-dim)]">{mono}</span>
    </button>
  )
}
