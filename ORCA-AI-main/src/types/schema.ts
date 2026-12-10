// RAD-SHIELD konsolu - tum JSON sozlesmeleri.
// Alan adlari Katman 1'in GERCEK ciktisiyla (K1-SPEC-v1.7) birebir tutulur;
// Katman 2 hazir oldugunda burada bir sey degismemesi icin (R1).

// ---------------------------------------------------------------- manifest

/** Bir katmanin verisi nereden geliyor. Rozetler bunu okur, kod sabit yazmaz. */
export type LayerMode = 'replay_real' | 'scripted'

export interface LayerStatus {
  mode: LayerMode
  label: string
  /** Serit kutusunun ikinci satiri: "Sinyal Filtreleme" gibi. */
  name: string
  /** Katman kutusunda kalici olarak duran ek uyari (ornek: ACIK-10). */
  caveat?: string
  title: string
  /** Katman kutusuna tiklayinca acilan iki cumlelik aciklama. */
  description: string
}

export interface HonestyLine {
  key: string
  claim: string
  /** 'measured' = olculdu ve kaynagi var, 'target' = hedef, 'scenario' = kurgu. */
  kind: 'measured' | 'target' | 'scenario'
  source: string
}

export interface Manifest {
  mission: string
  channel_group: string
  channels: string[]
  scenarios: string[]
  default_scenario: string
  /** Veri anonim: birim yok, degerler normalize (R4). */
  unit_label: string
  subsystem_label: string
  layer_status: Record<'layer1' | 'layer2' | 'layer3' | 'layer4', LayerStatus>
  honesty: HonestyLine[]
  keymap: { key: string; action: string }[]
}

// ------------------------------------------------------------------ series

export interface SeriesFlag {
  i: number
  type: string
}

/**
 * Bir kanalin replay penceresi. Ornekleme DUZENSIZ oldugu icin sabit `dt_ms`
 * yoktur; her ornegin kendi damgasi `t_us` icinde tasinir (R3).
 */
export interface SeriesFile {
  channel: string
  unit: string
  subsystem: string
  /** Milisaniye epoch - JS Number icinde tam; uPlot'a saniyeye bolunerek verilir. */
  t_ms: number[]
  /** Ham olcum. */
  v_raw: number[]
  /** Filtre kestirimi (K1 `x_level`). */
  x_level: number[]
  /** Normalize innovation. Esik disinda cogunlukla tam sifirdir (R6). */
  d_norm: number[]
  residual: number[]
  flags: SeriesFlag[]
  threshold_d: number
  threshold_mode: string
  /** Filtrenin kestirimi gecersiz ilan ettigi ornekler (K1 `restart`). */
  restart: number[]
  /** "tam" | "kismi" - kanalin bu zaman araligindaki export kapsamasi. */
  coverage: string
  /** Capa secim gerekcesi / enjeksiyon beyani - arayuzde gosterilir. */
  note: string
  /** Yalnizca enjekte edilmis segmentte bulunur. */
  injection?: {
    transients: { i: number; amp: number }[]
    level_shift_from: number
    level_shift: number
  }
  source: SeriesSource
}

export type SeriesSource =
  | 'real_layer1_export'
  | 'real_filter_synthetic_input'
  | 'synthetic_fixture' 

// --------------------------------------------------------------- scenario

export type EvidenceBasis = 'k1_feature' | 'offline_check' | 'scenario_assumption'

export interface Evidence {
  text: string
  basis: EvidenceBasis
  ref: string
}

export interface Layer1EventPayload {
  event_id: string
  channel_id: string
  channel_kind: string
  subsystem: string
  group_id: number
  sample_index: number
  abs_index: number
  t_start: string
  t_end: string
  features: {
    peak_d: number
    peak_residual: number
    duration_samples: number
    duration_sec: number
    polarity: number
    freeze_run_length: number
    delta_load: number
  }
  threshold_d: number
  threshold_mode: string
  detector: string
  flags_union: string[]
  features_not_implemented: string[]
  chart_hint?: {
    v_raw_at_event: number
    x_level_at_event: number
    d_norm_at_event: number
    zoom_inset: { from: number; to: number }
  }
  source: 'real_layer1_export' | 'synthetic_fixture'
}

export interface Layer2Payload {
  class: string
  confidence: number
  runner_up: { class: string; confidence: number }
  evidence: Evidence[]
  method: string
  latency_ms: number
  latency_kind: 'scenario_target' | 'measured'
  source: string
}

export interface RagChunk {
  doc: string
  section: string
  page: number
  score: number
  excerpt_kind: 'paraphrase_tr'
  excerpt: string
}

export interface Layer3Payload {
  latency_ms: number
  latency_kind: 'scenario_target' | 'measured'
  query: string
  chunks: RagChunk[]
  source: string
}

export interface ReportAction {
  step: number
  text: string
  command: string | null
  reversible: boolean
}

export interface ActionReportDoc {
  report_id: string
  generated_at: string
  anomaly: {
    class: string
    confidence: number
    subsystem: string
    subsystem_scenario_note: string
    channel: string
    unit: string
    onset: string
  }
  reasoning: string[]
  references: { doc: string; section: string; page: number }[]
  actions: ReportAction[]
  risk_note: string
  approval_required: boolean
}

export interface Layer4Payload {
  latency_ms: number
  latency_kind: 'scenario_target' | 'measured'
  report: ActionReportDoc
  source: string
}

export interface E2EStopPayload {
  total_ms: number
  breakdown: Record<string, number>
  kind: 'scenario_target' | 'measured'
  note: string
}

export type TimelineEvent =
  | { at_ms: number; type: 'stream_start'; payload: { channel: string; index: number; t_iso: string; note: string } }
  | { at_ms: number; type: 'layer1_event'; payload: Layer1EventPayload }
  | { at_ms: number; type: 'e2e_timer_start'; payload?: undefined }
  | { at_ms: number; type: 'layer2_start'; payload?: undefined }
  | { at_ms: number; type: 'layer2_result'; payload: Layer2Payload }
  | { at_ms: number; type: 'layer3_start'; payload?: undefined }
  | { at_ms: number; type: 'layer3_result'; payload: Layer3Payload }
  | { at_ms: number; type: 'layer4_start'; payload?: undefined }
  | { at_ms: number; type: 'layer4_result'; payload: Layer4Payload }
  | { at_ms: number; type: 'e2e_timer_stop'; payload: E2EStopPayload }
  | { at_ms: number; type: 'await_operator'; payload: { reject_reasons: string[] } }
  | { at_ms: number; type: 'quiet_note'; payload: { text: string } }

export type OperatorEvent =
  | { after_ms: number; type: 'approval_recorded'; payload: { operator: string } }
  | { after_ms: number; type: 'command_sent'; payload: { step: number; command: string | null; text?: string } }
  | { after_ms: number; type: 'log_entry'; payload: { line: string } }
  | { after_ms: number; type: 'report_collapse'; payload?: undefined }
  | { after_ms: number; type: 'rejection_recorded'; payload?: undefined }

export interface Scenario {
  id: string
  title: string
  /** Odak kanalin bu senaryodaki veri kaynagi - katman rozetini besler. */
  layer1_source: SeriesSource
  /** Senaryoya ozgu kalici uyari (ornek: stuck_at icin ACIK-10). */
  layer_caveats?: Partial<Record<'layer1' | 'layer2' | 'layer3' | 'layer4', string>>
  /** Senaryo secicide gorunen tek satirlik "ne gosterir". */
  blurb: string
  duration_ms: number
  provenance: Record<string, string>
  stream: {
    focus_channel: string
    start_index: number
    event_index: number | null
    end_index: number
    playback_sps: number
    view_window_samples: number
    lead_in: number
    mission_dt_note: string
    t_start_iso: string
    t_end_iso: string
    on_exhaust: 'hold_last_frame'
  }
  timeline: TimelineEvent[]
  post_approval: OperatorEvent[]
  post_reject: OperatorEvent[]
}

/** Kanal + olay birlikte anahtarlanir: event_id global tekil DEGIL (R9). */
export const eventKey = (channelId: string, eventId: string) => `${channelId}::${eventId}`
