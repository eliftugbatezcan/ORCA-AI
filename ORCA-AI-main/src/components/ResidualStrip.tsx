import { useMemo } from 'react'
import type uPlot from 'uplot'
import { useStore } from '../engine/store'
import { axisBase, token, useUplot } from './uplotBase'

/**
 * "Filtreleme nasil karar veriyor" sorusunun gorsel cevabi.
 *
 * Cizilen buyuklук normalize innovation (d_norm). Gercek veride bu iz olay
 * disinda TAM SIFIRDIR - bu bir cizim hatasi degil, filtrenin sessizligidir.
 * Bu yuzden esik bandi her zaman gorunur durur: sifir bir cizgi degil, bir
 * mesajdir ve yaninda esigin degeri yazar.
 */
export function ResidualStrip() {
  const { channels, selectedChannel, cursor, scenario } = useStore()
  const s = channels[selectedChannel]
  const win = scenario.stream.view_window_samples

  const data = useMemo(() => {
    if (!s) return [[], []] as uPlot.AlignedData
    const to = Math.max(1, Math.min(cursor + 1, s.t_ms.length))
    const from = Math.max(0, to - win)
    return [
      s.t_ms.slice(from, to).map((v) => v / 1000),
      s.d_norm.slice(from, to),
    ] as uPlot.AlignedData
  }, [s, cursor, win])

  const thr = s?.threshold_d ?? 0
  const { hostRef } = useUplot(
    (width, height) => ({
      width, height,
      legend: { show: false },
      cursor: { show: false },
      padding: [6, 12, 0, 0],
      scales: { x: { time: true }, y: { range: () => [-thr * 2.2, thr * 2.2] } },
      axes: [
        { show: false },
        { ...axisBase(), size: 58, splits: () => [-thr, 0, thr],
          values: (_u, sp) => sp.map((v) => v.toFixed(1)) },
      ],
      series: [
        {},
        { stroke: token('--text'), width: 1.2, points: { show: false } },
      ],
      hooks: {
        drawClear: [(u: uPlot) => {
          // Esik bandi: |d| <= esik bolgesi soluk doldurulur.
          const ctx = u.ctx
          const yTop = u.valToPos(thr, 'y', true)
          const yBot = u.valToPos(-thr, 'y', true)
          ctx.save()
          ctx.fillStyle = token('--bg-raised')
          ctx.fillRect(u.bbox.left, yTop, u.bbox.width, yBot - yTop)
          ctx.strokeStyle = token('--warn')
          ctx.globalAlpha = 0.55
          ctx.setLineDash([4, 4])
          ctx.beginPath()
          ctx.moveTo(u.bbox.left, yTop); ctx.lineTo(u.bbox.left + u.bbox.width, yTop)
          ctx.moveTo(u.bbox.left, yBot); ctx.lineTo(u.bbox.left + u.bbox.width, yBot)
          ctx.stroke()
          ctx.restore()
        }],
      },
    }),
    data,
    [selectedChannel, scenario.id, thr],
  )

  return (
    <div className="relative h-full rounded border border-[var(--line)] bg-[var(--bg-panel)]">
      <div className="absolute left-3 top-1.5 z-10 flex items-baseline gap-3">
        <span className="text-[10px] uppercase tracking-wide text-[var(--text-dim)]">
          normalize innovation
        </span>
        <span className="num text-[10px] text-[var(--warn)]">
          eşik d = {thr.toFixed(3)} · ampirik kuantil
        </span>
      </div>
      <div ref={hostRef} className="h-full w-full" />
    </div>
  )
}
