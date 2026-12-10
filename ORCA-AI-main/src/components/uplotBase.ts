import { useEffect, useRef } from 'react'
import uPlot from 'uplot'

/** Token degerini CSS'ten okur - renkler tek kaynakta (tokens.css) kalsin. */
export const token = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim()

export const MONO = '11px "IBM Plex Mono", ui-monospace, monospace'

export const axisBase = (): Partial<uPlot.Axis> => ({
  stroke: token('--text-dim'),
  font: MONO,
  labelFont: MONO,
  ticks: { stroke: token('--line'), width: 1, size: 4 },
  grid: { stroke: token('--line'), width: 1 },
})

/**
 * uPlot ornegini olusturur ve kap boyutuna gore yeniden olculendirir.
 * `deps` degistiginde grafik BASTAN kurulur (senaryo/kanal degisimi);
 * veri guncellemeleri `setData` ile yapilir, yeniden kurulum yapilmaz.
 */
export function useUplot(
  makeOpts: (w: number, h: number) => uPlot.Options,
  data: uPlot.AlignedData,
  deps: unknown[],
) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const plotRef = useRef<uPlot | null>(null)
  const dataRef = useRef(data)
  dataRef.current = data

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const build = () => {
      plotRef.current?.destroy()
      const w = host.clientWidth || 800
      const h = host.clientHeight || 200
      plotRef.current = new uPlot(makeOpts(w, h), dataRef.current, host)
    }
    build()
    const ro = new ResizeObserver(() => {
      const p = plotRef.current
      if (p && host.clientWidth) p.setSize({ width: host.clientWidth, height: host.clientHeight })
    })
    ro.observe(host)
    return () => { ro.disconnect(); plotRef.current?.destroy(); plotRef.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => { plotRef.current?.setData(data) }, [data])

  return { hostRef, plotRef }
}

export const reducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
