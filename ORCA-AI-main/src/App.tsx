import { useEffect } from 'react'
import { manifest, useStore } from './engine/store'
import { countExternalRequests, startEngine, stopEngine } from './engine/replayEngine'
import { TopBar } from './components/TopBar'
import { ChannelList } from './components/ChannelList'
import { TelemetryChart } from './components/TelemetryChart'
import { ResidualStrip } from './components/ResidualStrip'
import { LayerPipeline } from './components/LayerPipeline'
import { ActionReport } from './components/ActionReport'
import { EventLog } from './components/EventLog'
import { WhatIsRealPanel } from './components/WhatIsRealPanel'
import { ActiveEventPanel } from './components/ActiveEventPanel'

export default function App() {
  const store = useStore()

  useEffect(() => {
    startEngine()
    const t = setInterval(
      () => useStore.getState().setExternalRequests(countExternalRequests()), 2000)
    useStore.getState().setExternalRequests(countExternalRequests())
    return () => { stopEngine(); clearInterval(t) }
  }, [])

  useKeyboard()

  return (
    <div className="relative flex h-full flex-col bg-[var(--bg-deep)]">
      <TopBar />
      <main className="flex min-h-0 flex-1">
        <aside style={{ width: 'var(--w-sidebar)' }} className="shrink-0">
          <ChannelList />
        </aside>
        <section
          className="relative flex min-w-0 flex-1 flex-col overflow-y-auto"
          style={{ padding: 'var(--pad-center)' }}
        >
          <div style={{ height: 'var(--h-chart)', marginBottom: 'var(--gap-a)' }}
               className="shrink-0">
            <TelemetryChart />
          </div>
          <div style={{ height: 'var(--h-residual)', marginBottom: 'var(--gap-b)' }}
               className="shrink-0">
            <ResidualStrip />
          </div>
          <div style={{ height: 'var(--h-pipeline)', marginBottom: 'var(--gap-b)' }}
               className="relative z-10 shrink-0">
            <LayerPipeline />
          </div>
          <div className="min-h-0 flex-1">
            <ActiveEventPanel />
          </div>
          <ActionReport />
        </section>
      </main>
      <EventLog />
      <WhatIsRealPanel />
      {store.phase === 'awaiting_operator' && !store.reportOpen && <ReopenHint />}
    </div>
  )
}

function ReopenHint() {
  const setReportOpen = useStore((s) => s.setReportOpen)
  return (
    <button
      type="button"
      onClick={() => setReportOpen(true)}
      className="absolute bottom-[calc(var(--h-bottombar)+10px)] right-6 z-30 rounded border
                 border-[var(--warn)] bg-[var(--bg-raised)] px-3 py-1.5 text-[12px]
                 text-[var(--warn)]"
    >
      Eylem raporunu aç
    </button>
  )
}

/** Fare olmadan tam demo: Bolum 8 kisayollari. */
function useKeyboard() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
      const s = useStore.getState()

      switch (e.key) {
        case ' ':
          e.preventDefault(); s.toggle(); return
        case 'r': case 'R':
          s.rewind(); return
        case 'ArrowLeft':
          e.preventDefault(); s.stepChannel(-1); return
        case 'ArrowRight':
          e.preventDefault(); s.stepChannel(1); return
        case 'a': case 'A':
          if (s.phase === 'awaiting_operator') s.approve(); return
        case 'x': case 'X':
          if (s.phase === 'awaiting_operator' && s.rejectReasons.length) {
            s.reject(s.rejectReasons[0])
          }
          return
        case '?':
          s.setWhatIsReal(!s.whatIsRealOpen); return
        case 'Escape':
          if (s.whatIsRealOpen) s.setWhatIsReal(false)
          else if (s.openReference !== null) s.setOpenReference(null)
          return
        case 'f': case 'F':
          if (document.fullscreenElement) document.exitFullscreen()
          else document.documentElement.requestFullscreen?.().catch(() => {})
          return
      }

      // Senaryo secimi YALNIZCA duraklatilmisken: juri anlatimi sirasinda
      // yanlis tusla demo basa donmesin (R19).
      if (/^[1-4]$/.test(e.key)) {
        if (s.phase === 'playing') return
        s.selectScenario(manifest.scenarios[Number(e.key) - 1])
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])
}
