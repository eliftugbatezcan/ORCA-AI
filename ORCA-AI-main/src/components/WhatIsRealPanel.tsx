import { manifest, useStore } from '../engine/store'

const KIND: Record<string, { label: string; color: string }> = {
  measured: { label: 'ÖLÇÜLDÜ', color: 'var(--accent)' },
  target: { label: 'HEDEF', color: 'var(--warn)' },
  scenario: { label: 'SENARYO', color: 'var(--text-dim)' },
}

/**
 * "Bu demoda ne gercek?" paneli.
 *
 * Icerigi manifest'ten okunur; kod icinde iddia YOKTUR. Panel demoyu
 * zayiflatmaz: juri bir demonun ne kadarinin hazir oldugunu zaten tahmin eder,
 * ayrimi kendin yapinca soru senin lehine doner.
 */
export function WhatIsRealPanel() {
  const { whatIsRealOpen, setWhatIsReal, scenario } = useStore()
  if (!whatIsRealOpen) return null

  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center bg-[rgba(7,11,20,0.82)]"
      onClick={() => setWhatIsReal(false)}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="max-h-[86%] w-[860px] overflow-y-auto rounded border border-[var(--line)]
                   bg-[var(--bg-panel)] p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-baseline justify-between">
          <h2 className="text-[16px] text-[var(--text)]">Bu demoda ne gerçek?</h2>
          <button
            type="button"
            className="num text-[11.5px] text-[var(--text-dim)] hover:text-[var(--text)]"
            onClick={() => setWhatIsReal(false)}
          >
            kapat [Esc]
          </button>
        </div>

        <div className="mt-3 space-y-2">
          {manifest.honesty.map((h) => (
            <div key={h.key} className="flex gap-3 border-b border-[var(--line)] pb-2">
              <span
                className="num mt-[2px] h-fit shrink-0 rounded-sm border px-1.5 text-[9.5px]"
                style={{ color: KIND[h.kind].color, borderColor: KIND[h.kind].color }}
              >
                {KIND[h.kind].label}
              </span>
              <div className="min-w-0">
                <div className="text-[12.5px] leading-snug text-[var(--text)]">{h.claim}</div>
                <div className="num mt-0.5 truncate text-[10px] text-[var(--text-dim)]"
                     title={h.source}>
                  kaynak: {h.source}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4">
          <div>
            <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--text-dim)]">
              açık senaryo
            </div>
            <div className="num mt-1 text-[11.5px] text-[var(--text)]">{scenario.id}</div>
            <div className="mt-1 text-[11.5px] leading-snug text-[var(--text-dim)]">
              {scenario.provenance.anchor_reason}
            </div>
            <div className="num mt-1.5 space-y-0.5 text-[10px] text-[var(--text-dim)]">
              {Object.entries(scenario.provenance)
                .filter(([k]) => k !== 'anchor_reason')
                .map(([k, v]) => <div key={k} className="truncate" title={`${k}: ${v}`}>{k}: {v}</div>)}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--text-dim)]">
              klavye
            </div>
            <table className="mt-1 w-full">
              <tbody>
                {manifest.keymap.map((k) => (
                  <tr key={k.key}>
                    <td className="num w-16 py-[1px] align-top text-[11px] text-[var(--text)]">
                      {k.key}
                    </td>
                    <td className="py-[1px] text-[11.5px] text-[var(--text-dim)]">{k.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
