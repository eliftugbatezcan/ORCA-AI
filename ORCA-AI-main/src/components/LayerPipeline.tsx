import { useState } from 'react'
import { manifest, useStore } from '../engine/store'
import type { LayerKey, LayerStatus } from '../engine/store'

const ORDER: LayerKey[] = ['layer1', 'layer2', 'layer3', 'layer4']

const STATUS_TR: Record<LayerStatus, string> = {
  idle: 'bekliyor',
  running: 'işliyor',
  done: 'tamamlandı',
  blocked: 'üretimde değil',
  skipped: 'tetiklenmedi',
}

/**
 * Dort kutu, aralarinda ok. Rozet manifest'ten okunur - kod icinde
 * "gercek/senaryo" karari YOKTUR. Katman 2 hazir oldugunda manifest'te tek
 * satir degisir ve bu serit kendiliginden dogruyu soyler.
 */
export function LayerPipeline() {
  const { layers, scenario } = useStore()
  const [open, setOpen] = useState<LayerKey | null>(null)

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-1 items-stretch gap-0">
        {ORDER.map((key, i) => (
          <div key={key} className="flex min-w-0 flex-1 items-stretch">
            <LayerBox
              k={key}
              status={layers[key].status}
              latency={layers[key].latencyMs}
              open={open === key}
              caveat={scenario.layer_caveats?.[key] ?? manifest.layer_status[key].caveat}
              scenarioSource={key === 'layer1' ? scenario.layer1_source : null}
              onToggle={() => setOpen(open === key ? null : key)}
            />
            {i < 3 && <Arrow active={['running', 'done'].includes(layers[ORDER[i + 1]].status)} />}
          </div>
        ))}
      </div>
    </div>
  )
}

function LayerBox({
  k, status, latency, open, onToggle, scenarioSource, caveat,
}: {
  k: LayerKey; status: LayerStatus; latency: number | null; open: boolean
  onToggle: () => void; scenarioSource: string | null; caveat?: string
}) {
  const meta = manifest.layer_status[k]
  const real = meta.mode === 'replay_real'
  const active = status === 'running'
  const injected = scenarioSource === 'real_filter_synthetic_input'

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="relative flex min-w-0 flex-1 flex-col rounded border px-3 py-2 text-left"
      style={{
        borderColor: active ? 'var(--accent)' : 'var(--line)',
        background: status === 'idle' ? 'var(--bg-panel)' : 'var(--bg-raised)',
        opacity: status === 'idle' ? 0.62 : 1,
        borderStyle: status === 'skipped' ? 'dashed' : 'solid',
        transition: 'opacity var(--dur-fast) linear, border-color var(--dur-fast) linear',
      }}
    >
      <div className="flex items-baseline justify-between">
        <span className="num text-[11px] tracking-wide text-[var(--text-dim)]">{meta.title}</span>
        {status === 'done' && (
          <span className="num text-[11px] text-[var(--accent)]">✓</span>
        )}
      </div>
      <div className="mt-0.5 truncate text-[13px] text-[var(--text)]">{meta.name}</div>

      <div className="mt-1 flex items-center gap-1.5 text-[10px]">
        <span
          className="inline-block h-1.5 w-1.5 rounded-full"
          style={{ background: real ? 'var(--accent)' : 'transparent',
                   border: real ? 'none' : '1px solid var(--text-dim)' }}
        />
        <span className="truncate text-[var(--text-dim)]">
          {injected ? 'Enjekte segment · gerçek filtre' : real ? 'Gerçek veri' : 'Senaryo'}
        </span>
      </div>

      {caveat && (
        <div className="mt-1 text-[9.5px] leading-tight text-[var(--warn)]">{caveat}</div>
      )}

      <div className="mt-auto flex items-baseline justify-between border-t border-[var(--line)] pt-1.5">
        <span className="text-[11px] text-[var(--text-dim)]">{STATUS_TR[status]}</span>
        <span className="num text-[11px]"
              style={{ color: status === 'blocked' || status === 'skipped'
                ? 'var(--warn)' : 'var(--text)' }}>
          {latency === null ? '—' : `${latency} ms`}
        </span>
      </div>

      {active && (
        <span
          className="absolute bottom-0 left-0 h-[2px] bg-[var(--accent)]"
          style={{ width: '100%', transformOrigin: 'left',
                   animation: 'none', opacity: 0.8 }}
        />
      )}

      {open && (
        <div className="absolute left-0 top-full z-30 mt-1 w-full rounded border
                        border-[var(--line)] bg-[var(--bg-raised)] p-2.5 text-[11.5px]
                        leading-snug text-[var(--text-dim)]">
          {meta.description}
          <div className="num mt-1.5 text-[10px] text-[var(--text-dim)]">{meta.label}</div>
        </div>
      )}
    </button>
  )
}

function Arrow({ active }: { active: boolean }) {
  return (
    <div className="flex w-6 shrink-0 items-center justify-center">
      <svg width="24" height="12" viewBox="0 0 24 12" aria-hidden>
        <path
          d="M2 6 H18 M14 2 L18 6 L14 10"
          fill="none"
          stroke={active ? 'var(--accent)' : 'var(--line)'}
          strokeWidth="1.4"
        />
      </svg>
    </div>
  )
}
