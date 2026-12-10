import { create } from 'zustand'
import { manifest, scenarios, series } from '../data'
import type {
  ActionReportDoc, Layer1EventPayload, Layer2Payload, Layer3Payload,
  Scenario, SeriesFile, TimelineEvent,
} from '../types/schema'

/**
 * TEK ENTEGRASYON NOKTASI.
 *
 * Katman 2 gercekten hazir oldugunda degisecek yer burasidir: `applyEvent`
 * icindeki `layer2_result` dali, senaryo yukunu okumak yerine canli servisi
 * cagirir. Manifest'te `layer_status.layer2.mode` "replay_real" olur ve
 * rozetler kendiliginden guncellenir. Baska hicbir dosya degismez (Bolum 11).
 */

export type Phase = 'idle' | 'playing' | 'paused' | 'awaiting_operator' | 'ended'
export type LayerKey = 'layer1' | 'layer2' | 'layer3' | 'layer4'
/**
 * `blocked`  : katman bu senaryoda uretimde degil (Katman 2, donma durumu)
 * `skipped`  : katman TETIKLENMEDI - onceki katman sonuc uretmedigi icin hic
 *              cagrilmadi. `idle` ile ayni GORUNMEZ: `idle` "sirasini
 *              bekliyor" demektir, `skipped` "bu kosuda hic calismayacak".
 *              Ayrimi yapmazsak duran boru hatti, takilmis bir demo gibi okunur.
 */
export type LayerStatus = 'idle' | 'running' | 'done' | 'blocked' | 'skipped'

export interface LogEntry {
  id: string
  line: string
  kind: 'event' | 'approval' | 'reject' | 'note'
  atMs: number
}

export interface ApprovalState {
  decision: 'pending' | 'approved' | 'rejected'
  operator: string | null
  reason: string | null
  sentSteps: number[]
  /** Onay anindaki replay saati - post_approval olaylari buna gore dagitilir. */
  baseMs: number | null
}

interface State {
  scenarioId: string
  scenario: Scenario
  channels: Record<string, SeriesFile | null>
  selectedChannel: string

  phase: Phase
  speed: number
  clockMs: number
  cursor: number

  layers: Record<LayerKey, { status: LayerStatus; latencyMs: number | null }>
  activeEvent: Layer1EventPayload | null
  eventHistory: Layer1EventPayload[]
  layer2: Layer2Payload | null
  layer3: Layer3Payload | null
  report: ActionReportDoc | null
  reportOpen: boolean
  openReference: number | null

  approval: ApprovalState
  rejectReasons: string[]

  e2e: { running: boolean; startedMs: number | null; totalMs: number | null }
  log: LogEntry[]
  whatIsRealOpen: boolean
  externalRequests: number

  dispatched: number
  postDispatched: number

  // eylemler
  tick: (dtMs: number) => void
  play: () => void
  pause: () => void
  toggle: () => void
  rewind: () => void
  setSpeed: (s: number) => void
  selectScenario: (id: string) => void
  selectChannel: (c: string) => void
  stepChannel: (d: number) => void
  approve: () => void
  reject: (reason: string) => void
  setReportOpen: (open: boolean) => void
  setOpenReference: (i: number | null) => void
  setWhatIsReal: (open: boolean) => void
  setExternalRequests: (n: number) => void
}

const emptyLayers = (): State['layers'] => ({
  layer1: { status: 'idle', latencyMs: null },
  layer2: { status: 'idle', latencyMs: null },
  layer3: { status: 'idle', latencyMs: null },
  layer4: { status: 'idle', latencyMs: null },
})

function freshScenario(id: string) {
  const scenario = scenarios[id]
  if (!scenario) throw new Error(`Senaryo yok: ${id}`)
  return {
    scenarioId: id,
    scenario,
    channels: series[id],
    selectedChannel: scenario.stream.focus_channel,
    phase: 'playing' as Phase,
    clockMs: 0,
    cursor: 0,
    layers: emptyLayers(),
    activeEvent: null,
    eventHistory: [],
    layer2: null,
    layer3: null,
    report: null,
    reportOpen: false,
    openReference: null,
    approval: {
      decision: 'pending' as const, operator: null, reason: null,
      sentSteps: [] as number[], baseMs: null,
    },
    rejectReasons: [] as string[],
    e2e: { running: false, startedMs: null, totalMs: null },
    log: [] as LogEntry[],
    dispatched: 0,
    postDispatched: 0,
  }
}

let logSeq = 0
const mkLog = (line: string, kind: LogEntry['kind'], atMs: number): LogEntry =>
  ({ id: `L${++logSeq}`, line, kind, atMs })

export const useStore = create<State>((set, get) => ({
  ...freshScenario(manifest.default_scenario),
  speed: 1,
  whatIsRealOpen: false,
  externalRequests: 0,

  tick: (dtMs) => {
    const s = get()
    if (s.phase !== 'playing') return
    const next = s.clockMs + dtMs * s.speed
    const sps = s.scenario.stream.playback_sps
    const total = s.channels[s.scenario.stream.focus_channel]?.t_ms.length ?? 0
    const cursor = Math.min(total - 1, Math.floor((next / 1000) * sps))
    const patch: Partial<State> = { clockMs: next, cursor }

    // --- ana zaman cizelgesi ---------------------------------------------
    let d = s.dispatched
    const tl = s.scenario.timeline
    while (d < tl.length && tl[d].at_ms <= next) {
      Object.assign(patch, applyEvent(tl[d], { ...s, ...patch } as State))
      d++
      if ((patch.phase ?? s.phase) === 'awaiting_operator') break
    }
    patch.dispatched = d

    // --- operator sonrasi akis -------------------------------------------
    const appr = (patch.approval ?? s.approval) as ApprovalState
    if (appr.baseMs !== null && appr.decision !== 'pending') {
      const list = appr.decision === 'approved'
        ? s.scenario.post_approval : s.scenario.post_reject
      let p = s.postDispatched
      while (p < list.length && appr.baseMs + list[p].after_ms <= next) {
        Object.assign(patch, applyOperatorEvent(list[p], { ...s, ...patch } as State, appr))
        p++
      }
      patch.postDispatched = p
    }

    if (cursor >= total - 1 && (patch.phase ?? s.phase) === 'playing') {
      patch.phase = 'ended'
    }
    set(patch as State)
  },

  play: () => { if (get().phase === 'paused') set({ phase: 'playing' }) },
  pause: () => { if (get().phase === 'playing') set({ phase: 'paused' }) },
  toggle: () => {
    const p = get().phase
    if (p === 'playing') set({ phase: 'paused' })
    else if (p === 'paused') set({ phase: 'playing' })
  },
  rewind: () => set({ ...freshScenario(get().scenarioId) }),
  setSpeed: (speed) => set({ speed }),
  selectScenario: (id) => {
    if (!scenarios[id]) return
    set({ ...freshScenario(id) })
  },
  selectChannel: (c) => set({ selectedChannel: c }),
  stepChannel: (d) => {
    const s = get()
    const list = manifest.channels
    const i = list.indexOf(s.selectedChannel)
    set({ selectedChannel: list[(i + d + list.length) % list.length] })
  },

  approve: () => {
    const s = get()
    if (s.phase !== 'awaiting_operator' || s.approval.decision !== 'pending') return
    set({
      phase: 'playing',
      approval: { ...s.approval, decision: 'approved', operator: 'OP-01', baseMs: s.clockMs },
    })
  },
  reject: (reason) => {
    const s = get()
    if (s.phase !== 'awaiting_operator' || s.approval.decision !== 'pending') return
    // Kayit satirini post_reject akisi yazar (tek kaynak) - burada yazilmaz.
    set({
      phase: 'playing',
      approval: { ...s.approval, decision: 'rejected', reason, baseMs: s.clockMs },
    })
  },
  setReportOpen: (reportOpen) => set({ reportOpen }),
  setOpenReference: (openReference) => set({ openReference }),
  setWhatIsReal: (whatIsRealOpen) => set({ whatIsRealOpen }),
  setExternalRequests: (externalRequests) => set({ externalRequests }),
}))

// ---------------------------------------------------------------------------
// Olay uygulayicilar - saf: state parcasi dondururler
// ---------------------------------------------------------------------------
function applyEvent(ev: TimelineEvent, s: State): Partial<State> {
  switch (ev.type) {
    case 'stream_start':
      return { layers: { ...s.layers, layer1: { status: 'running', latencyMs: null } } }

    case 'layer1_event': {
      const p = ev.payload
      // Olay uretilmeyen durum (sinyal olu) da bir SATIRDIR: "hicbir sey
      // olmadi" ile "baktim, olay uretmedim" ayni gorunmemeli.
      const line = p.event_id === '—'
        ? `${p.channel_id} · ${p.detector}`
        : `${p.event_id} · ${p.channel_id} · |d| ${Math.abs(p.features.peak_d).toFixed(2)}`
          + ` · eşik ${p.threshold_d.toFixed(2)}`
      return {
        activeEvent: p,
        eventHistory: [...s.eventHistory, p],
        layers: { ...s.layers, layer1: { status: 'done', latencyMs: null } },
        log: [mkLog(line, 'event', ev.at_ms), ...s.log].slice(0, 12),
      }
    }

    case 'e2e_timer_start':
      return { e2e: { running: true, startedMs: ev.at_ms, totalMs: null } }

    case 'layer2_start':
      return { layers: { ...s.layers, layer2: { status: 'running', latencyMs: null } } }

    case 'layer2_result': {
      const blocked = ev.payload.method === 'not_implemented'
      // Katman 2 siniflandirma uretmediyse 3 ve 4 HIC CAGRILMAZ. Onlari `idle`
      // birakmak "hala bekliyor" izlenimi verir ve duran hat, takilmis demo
      // gibi okunur; `skipped` bunu bir SONUC olarak yazar.
      const downstream: LayerStatus = blocked ? 'skipped' : 'idle'
      return {
        layer2: ev.payload,
        layers: {
          ...s.layers,
          layer2: { status: blocked ? 'blocked' : 'done', latencyMs: ev.payload.latency_ms },
          layer3: { status: downstream, latencyMs: null },
          layer4: { status: downstream, latencyMs: null },
        },
      }
    }

    case 'layer3_start':
      return { layers: { ...s.layers, layer3: { status: 'running', latencyMs: null } } }

    case 'layer3_result':
      return {
        layer3: ev.payload,
        layers: { ...s.layers, layer3: { status: 'done', latencyMs: ev.payload.latency_ms } },
      }

    case 'layer4_start':
      return { layers: { ...s.layers, layer4: { status: 'running', latencyMs: null } } }

    case 'layer4_result':
      return {
        report: ev.payload.report,
        reportOpen: true,
        layers: { ...s.layers, layer4: { status: 'done', latencyMs: ev.payload.latency_ms } },
      }

    case 'e2e_timer_stop':
      return { e2e: { running: false, startedMs: s.e2e.startedMs, totalMs: ev.payload.total_ms } }

    case 'await_operator':
      return { phase: 'awaiting_operator', rejectReasons: ev.payload.reject_reasons }

    default:
      return {}
  }
}

function applyOperatorEvent(
  ev: Scenario['post_approval'][number], s: State, appr: ApprovalState,
): Partial<State> {
  switch (ev.type) {
    case 'approval_recorded':
      return { approval: { ...appr, operator: ev.payload.operator } }
    case 'command_sent':
      return { approval: { ...appr, sentSteps: [...appr.sentSteps, ev.payload.step] } }
    case 'log_entry': {
      const line = ev.payload.line.replace('{reason}', appr.reason ?? '—')
      return {
        log: [mkLog(line, appr.decision === 'approved' ? 'approval' : 'reject',
          s.clockMs), ...s.log].slice(0, 12),
      }
    }
    case 'report_collapse':
      return { reportOpen: false }
    default:
      return {}
  }
}

export { manifest }

// Gelistirme kolayligi: konsoldan zaman ilerletip akisi tek tek dogrulamak
// icin. Uretim build'inde (import.meta.env.PROD) tanimlanmaz.
if (import.meta.env.DEV) {
  ;(window as unknown as Record<string, unknown>).__store = useStore
}
