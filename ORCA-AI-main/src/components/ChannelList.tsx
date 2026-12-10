import { useMemo } from 'react'
import { manifest, useStore } from '../engine/store'
import type { SeriesFile } from '../types/schema'
import octapodMark from '../assets/octapod-mark.png'

/** Kanal listesi. Secili kanal merkeze cizilir; ok tuslariyla gezilir. */
export function ChannelList() {
  const { channels, selectedChannel, selectChannel, cursor, scenario, eventHistory } = useStore()

  return (
    <div className="flex h-full flex-col border-r border-[var(--line)] bg-[var(--bg-deep)]">
      <div className="flex items-baseline justify-between px-3 py-2">
        <span className="text-[10px] uppercase tracking-[0.14em] text-[var(--text-dim)]">
          kanallar
        </span>
        <span className="num text-[10px] text-[var(--text-dim)]">{manifest.channel_group}</span>
      </div>
      <div className="shrink-0">
        {manifest.channels.map((c) => (
          <ChannelRow
            key={c}
            id={c}
            data={channels[c]}
            selected={c === selectedChannel}
            focus={c === scenario.stream.focus_channel}
            cursor={cursor}
            events={eventHistory.filter((e) => e.channel_id === c).length}
            onSelect={() => selectChannel(c)}
          />
        ))}
      </div>

      {/* Kanal listesi altindaki bosluk: ekip markasi. Sessiz kalsin diye
          idle katman kutularindaki soluklukla ayni opaklik kullanilir -
          dikkat cekmez, ama stant makinesinde kimin ekibi oldugu sorulmaz. */}
      <div className="flex min-h-0 flex-1 items-center justify-center px-4" style={{ opacity: 0.62 }}>
        <div className="flex flex-col items-center gap-1.5">
          <img src={octapodMark} alt="" aria-hidden className="w-[104px] max-w-full" />
          <span className="text-[10px] tracking-[0.2em] text-[var(--text-dim)]">OCTAPOD</span>
        </div>
      </div>

      <div className="px-3 py-2 text-[10px] leading-snug text-[var(--text-dim)]">
        <span className="num">← →</span> kanal değiştir
      </div>
    </div>
  )
}

function ChannelRow({
  id, data, selected, focus, cursor, events, onSelect,
}: {
  id: string; data: SeriesFile | null; selected: boolean; focus: boolean
  cursor: number; events: number; onSelect: () => void
}) {
  const path = useMemo(() => sparkline(data, cursor), [data, cursor])
  const value = data && cursor < data.v_raw.length ? data.v_raw[Math.max(0, cursor)] : null

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected}
      className="flex w-full items-center gap-2 border-b border-[var(--line)] px-3 text-left
                 h-[var(--h-channel-row)] hover:bg-[var(--bg-panel)]"
      style={{
        background: selected ? 'var(--bg-panel)' : undefined,
        boxShadow: selected ? 'inset 3px 0 0 0 var(--accent)' : undefined,
      }}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span
            className="inline-block h-1.5 w-1.5 rounded-full"
            style={{
              background: !data ? 'var(--line)'
                : events > 0 ? 'var(--warn)' : 'var(--accent)',
            }}
          />
          <span className="num text-[12px] text-[var(--text)]">{id}</span>
          {focus && (
            <span className="num text-[9px] text-[var(--text-dim)]">odak</span>
          )}
        </div>
        <svg viewBox="0 0 180 22" className="mt-1 h-[22px] w-full" preserveAspectRatio="none">
          {path
            ? <path d={path} fill="none" stroke="var(--raw-signal)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            : <line x1="0" y1="11" x2="180" y2="11" stroke="var(--line)" strokeDasharray="3 3" />}
        </svg>
      </div>
      <div className="num w-[52px] shrink-0 text-right text-[11px]">
        {value === null
          ? <span className="text-[var(--text-dim)]">—</span>
          : <span className="text-[var(--text)]">{value.toFixed(3)}</span>}
      </div>
    </button>
  )
}

/** Kanalin akmis kismini 180x22 kutuya sigdirir. Uydurma veri uretilmez. */
function sparkline(data: SeriesFile | null, cursor: number): string | null {
  if (!data) return null
  const n = Math.min(cursor + 1, data.v_raw.length)
  if (n < 2) return null
  const step = Math.max(1, Math.floor(n / 90))
  const pts: number[] = []
  for (let i = 0; i < n; i += step) pts.push(data.v_raw[i])
  let lo = Infinity, hi = -Infinity
  for (const v of pts) { if (v < lo) lo = v; if (v > hi) hi = v }
  const span = hi - lo || 1
  return pts.map((v, i) => {
    const x = (i / (pts.length - 1 || 1)) * 180
    const y = 21 - ((v - lo) / span) * 20
    return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`
  }).join(' ')
}
