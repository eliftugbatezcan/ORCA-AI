import { useMemo } from 'react'
import type uPlot from 'uplot'
import { useStore } from '../engine/store'
import { axisBase, MONO, token, useUplot } from './uplotBase'

/**
 * Konsolun imza goruntusu: ham sinyal ile filtre kestiriminin UST USTE cizimi.
 *
 * Gercek Katman 1 ciktisinda bu iki iz cogu ornekte CAKISIR - filtre yalnizca
 * aykiri ornekte ayrisir. Bu yuzden fark, olay aninda acilan yakinlastirma
 * kartiyla buyutulur; aksi halde konsolun en onemli mesaji tek piksellik bir
 * ayrimda kaybolur.
 */
export function TelemetryChart() {
  const { scenario, channels, selectedChannel, cursor, activeEvent, clockMs,
          eventHistory } = useStore()
  const s = channels[selectedChannel]
  const win = scenario.stream.view_window_samples

  const { data, from } = useMemo(() => {
    if (!s) return { data: [[], [], []] as uPlot.AlignedData, from: 0 }
    const to = Math.max(1, Math.min(cursor + 1, s.t_ms.length))
    const f = Math.max(0, to - win)
    return {
      data: [
        s.t_ms.slice(f, to).map((v) => v / 1000),
        s.v_raw.slice(f, to),
        s.x_level.slice(f, to),
      ] as uPlot.AlignedData,
      from: f,
    }
  }, [s, cursor, win])

  // Olay isareti: yalnizca odak kanalda ve pencere icindeyken cizilir.
  const markers = useMemo(() => {
    if (!s || selectedChannel !== scenario.stream.focus_channel) return []
    return eventHistory.map((e) => e.sample_index)
  }, [s, selectedChannel, scenario, eventHistory])

  const { hostRef } = useUplot(
    (width, height) => ({
      width, height,
      cursor: { show: true, x: true, y: false, drag: { x: false, y: false } },
      legend: { show: false },
      padding: [10, 12, 0, 0],
      scales: { x: { time: true }, y: { auto: true } },
      axes: [
        { ...axisBase(), space: 90, values: '{HH}:{mm}\n{D}/{M}/{YYYY}' },
        { ...axisBase(), size: 58, label: s?.unit ?? '', labelSize: 16,
          labelFont: MONO, values: (_u, sp) => sp.map((v) => v.toFixed(3)) },
      ],
      series: [
        {},
        { label: 'ham', stroke: token('--raw-signal'), width: 1, points: { show: false } },
        { label: 'filtrelenmiş', stroke: token('--accent'), width: 1.8, points: { show: false } },
      ],
      hooks: {
        draw: [(u: uPlot) => {
          const ctx = u.ctx
          for (const m of markers) {
            const rel = m - from
            if (rel < 0 || rel >= (u.data[0]?.length ?? 0)) continue
            const x = u.valToPos(u.data[0][rel] as number, 'x', true)
            ctx.save()
            ctx.strokeStyle = token('--warn')
            ctx.lineWidth = 1
            ctx.setLineDash([3, 3])
            ctx.beginPath()
            ctx.moveTo(x, u.bbox.top)
            ctx.lineTo(x, u.bbox.top + u.bbox.height)
            ctx.stroke()
            ctx.restore()
          }
        }],
      },
    }),
    data,
    [selectedChannel, scenario.id, s?.channel, markers.join(','), from],
  )

  if (!s) {
    return (
      <div className="flex h-full items-center justify-center rounded border border-[var(--line)]
                      bg-[var(--bg-panel)] text-[var(--text-dim)]">
        <div className="text-center">
          <div className="text-sm">{selectedChannel} · bu pencerede veri yok</div>
          <div className="num mt-1 text-[11px]">
            Katman 1 export'u bu zaman aralığında bu kanal için pencere içermiyor.
          </div>
        </div>
      </div>
    )
  }

  const zoom = activeEvent?.chart_hint?.zoom_inset
  const showZoom = zoom && selectedChannel === scenario.stream.focus_channel
    && cursor >= (activeEvent?.sample_index ?? 0)

  return (
    <div className="relative h-full rounded border border-[var(--line)] bg-[var(--bg-panel)]">
      <div className="flex items-center justify-between px-3 pt-2">
        <div className="flex items-center gap-3">
          <span className="num text-[12px] text-[var(--text)]">{s.channel}</span>
          <Legend color="--raw-signal" label="ham" thin />
          <Legend color="--accent" label="filtrelenmiş" />
          <span className="num text-[10px] text-[var(--text-dim)]">
            {s.unit} · {s.subsystem}
          </span>
        </div>
        <div className="num text-[10px] text-[var(--text-dim)]">
          {sourceLabel(s.source)} · kapsama: {s.coverage}
        </div>
      </div>
      <div ref={hostRef} className="h-[calc(100%-28px)] w-full" />
      {showZoom && <ZoomInset from={zoom!.from} to={zoom!.to} clockMs={clockMs} />}
    </div>
  )
}

function Legend({ color, label, thin }: { color: string; label: string; thin?: boolean }) {
  return (
    <span className="flex items-center gap-1.5 text-[11px] text-[var(--text-dim)]">
      <span
        className="inline-block w-4"
        style={{ borderTop: `${thin ? 1 : 2}px solid var(${color})` }}
      />
      {label}
    </span>
  )
}

export function sourceLabel(src: string) {
  switch (src) {
    case 'real_layer1_export': return 'gerçek telemetri'
    case 'real_filter_synthetic_input': return 'enjekte edilmiş segment · gerçek filtre'
    default: return 'sentetik'
  }
}

/**
 * Olay aninda acilan 40 orneklik yakinlastirma. Ham sinyalin tek ornekte
 * dustugu, filtre kestiriminin YERINDE KALDIGI an burada gorunur.
 */
function ZoomInset({ from, to, clockMs }: { from: number; to: number; clockMs: number }) {
  const { channels, selectedChannel, activeEvent } = useStore()
  const s = channels[selectedChannel]!
  const data = useMemo(() => {
    const f = Math.max(0, from), t = Math.min(to, s.t_ms.length)
    return [
      s.t_ms.slice(f, t).map((v) => v / 1000),
      s.v_raw.slice(f, t),
      s.x_level.slice(f, t),
    ] as uPlot.AlignedData
  }, [s, from, to])

  const { hostRef } = useUplot(
    (width, height) => ({
      width, height,
      legend: { show: false },
      cursor: { show: false },
      padding: [6, 6, 0, 0],
      scales: { x: { time: false }, y: { auto: true } },
      axes: [
        { show: false }, { ...axisBase(), size: 44, values: (_u, sp) => sp.map((v) => v.toFixed(3)) },
      ],
      series: [
        {},
        { stroke: token('--raw-signal'), width: 1.2, points: { show: true, size: 3 } },
        { stroke: token('--accent'), width: 2, points: { show: true, size: 3 } },
      ],
    }),
    data,
    [from, to, s.channel],
  )

  const hint = activeEvent?.chart_hint
  return (
    <div
      className="absolute right-3 top-9 w-[340px] rounded border border-[var(--line)]
                 bg-[var(--bg-raised)] shadow-none"
      style={{ transition: 'opacity var(--dur-panel) linear', opacity: 1 }}
      key={clockMs > 0 ? 'z' : 'z0'}
    >
      <div className="flex items-baseline justify-between px-2 pt-1.5">
        <span className="text-[10px] uppercase tracking-wide text-[var(--text-dim)]">
          olay yakınlaştırma · ±20 örnek
        </span>
        {hint && (
          <span className="num text-[10px] text-[var(--warn)]">
            ham {hint.v_raw_at_event.toFixed(4)} · filtre {hint.x_level_at_event.toFixed(4)}
          </span>
        )}
      </div>
      <div ref={hostRef} className="h-[92px] w-full" />
    </div>
  )
}
