import { useStore } from '../engine/store'
import type { EvidenceBasis } from '../types/schema'
import { ApprovalBlock } from './ApprovalBlock'

const BASIS: Record<EvidenceBasis, { label: string; color: string }> = {
  k1_feature: { label: 'K1 çıktısı', color: 'var(--accent)' },
  offline_check: { label: 'çevrimdışı kontrol', color: 'var(--warn)' },
  scenario_assumption: { label: 'senaryo varsayımı', color: 'var(--text-dim)' },
}

/**
 * Eylem raporu - Katman 4 ciktisi.
 *
 * Rakamdan cok GEREKCE one cikar: guven yuzdesi kucuk, gerekce blogu buyuk.
 * Her kanit satirinin yaninda dayanak rozeti durur; "olculdu" ile "varsaydik"
 * ayrimini arayuz kendi uzerinde yapar (K-3).
 */
export function ActionReport() {
  const { report, layer2, layer3, reportOpen, openReference, setOpenReference,
    approval, layers } = useStore()

  if (!report) return null

  const ref = openReference !== null ? layer3?.chunks[openReference] : null

  return (
    <div
      className="absolute z-20 flex flex-col rounded border border-[var(--line)]
                 bg-[var(--bg-panel)]"
      style={{
        // Panel TAM OLARAK katman seridi + aktif olay alanini kaplar; grafik ve
        // reziduel seridi acikta kalir - "sistem calismaya devam ediyor"
        // izlenimi kaybolmasin diye (Bolum 4).
        left: 'var(--pad-center)',
        right: 'var(--pad-center)',
        bottom: 'var(--pad-center)',
        top: `calc(var(--pad-center) + var(--h-chart) + var(--gap-a)
              + var(--h-residual) + var(--gap-b))`,
        transform: reportOpen ? 'translateY(0)' : 'translateY(105%)',
        transition: 'transform var(--dur-panel) cubic-bezier(.22,.61,.36,1)',
        pointerEvents: reportOpen ? 'auto' : 'none',
      }}
      aria-hidden={!reportOpen}
    >
      {/* katman ozeti - serit panelin altinda kalirken bilgi kaybolmasin */}
      <div className="flex items-center justify-between border-b border-[var(--line)] px-3 py-1.5">
        <div className="flex items-center gap-3 text-[10.5px] text-[var(--text-dim)]">
          {(['layer1', 'layer2', 'layer3', 'layer4'] as const).map((k, i) => (
            <span key={k} className="num">
              K{i + 1} {layers[k].status === 'done' ? '✓' : '·'}
              {layers[k].latencyMs !== null ? ` ${layers[k].latencyMs} ms` : ''}
            </span>
          ))}
        </div>
        <span className="num text-[10.5px] text-[var(--text-dim)]">{report.report_id}</span>
      </div>

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col px-4 py-2.5">
          {/* tani satiri */}
          <div className="flex items-baseline gap-3">
            <span className="num text-[19px] leading-none"
                  style={{ color: report.anomaly.class === 'SEL' ? 'var(--danger)' : 'var(--warn)' }}>
              {report.anomaly.class}
            </span>
            <span className="num text-[12px] text-[var(--text-dim)]">
              güven {(report.anomaly.confidence * 100).toFixed(1)}%
            </span>
            {layer2?.runner_up && (
              <span className="num text-[11px] text-[var(--text-dim)]">
                ikinci: {layer2.runner_up.class} {(layer2.runner_up.confidence * 100).toFixed(1)}%
              </span>
            )}
            <span className="num text-[11px] text-[var(--text-dim)]">
              {report.anomaly.channel} · {report.anomaly.subsystem}
            </span>
            <span className="num text-[11px] text-[var(--text-dim)]">{report.anomaly.onset}</span>
          </div>
          <div className="num mt-0.5 text-[10px] text-[var(--text-dim)]">
            {report.anomaly.subsystem_scenario_note} · birim: {report.anomaly.unit}
          </div>

          <div className="mt-2 grid min-h-0 flex-1 grid-cols-[1.3fr_1fr] gap-3">
          {/* gerekce - panelin agirlik merkezi */}
          <div className="overflow-y-auto rounded border border-[var(--line)] bg-[var(--bg-raised)] p-2.5">
            <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--text-dim)]">
              neden bu sınıf, neden diğeri değil
            </div>
            <ul className="mt-1.5 space-y-1">
              {report.reasoning.map((r, i) => (
                <li key={i} className="flex gap-2 text-[12.5px] leading-snug text-[var(--text)]">
                  <span className="num text-[var(--text-dim)]">{i + 1}</span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
            {layer2 && (
              <div className="mt-2 space-y-1 border-t border-[var(--line)] pt-2">
                {layer2.evidence.map((e, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <span
                      className="num mt-[1px] shrink-0 rounded-sm border px-1 text-[9px] leading-[14px]"
                      style={{ color: BASIS[e.basis].color, borderColor: BASIS[e.basis].color }}
                      title={e.ref}
                    >
                      {BASIS[e.basis].label}
                    </span>
                    <span className="text-[11.5px] leading-snug text-[var(--text-dim)]">{e.text}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* kaynaklar + eylemler */}
          <div className="flex min-h-0 flex-col gap-2 overflow-y-auto">
            <div>
              <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--text-dim)]">
                kaynaklar
              </div>
              <div className="mt-1 flex flex-col gap-1">
                {report.references.map((r, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setOpenReference(openReference === i ? null : i)}
                    className="flex items-baseline justify-between rounded border border-[var(--line)]
                               px-2 py-1 text-left hover:border-[var(--accent)]"
                    style={{ background: openReference === i ? 'var(--bg-raised)' : 'transparent' }}
                  >
                    <span className="num text-[11.5px] text-[var(--text)]">{r.doc}</span>
                    <span className="num text-[10.5px] text-[var(--text-dim)]">
                      {r.section} · s.{r.page}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--text-dim)]">
                eylem dizisi
              </div>
              <ol className="mt-1 space-y-0.5">
                {report.actions.map((a) => {
                  const sent = approval.sentSteps.includes(a.step)
                  return (
                    <li key={a.step} className="flex items-baseline gap-2 text-[12px]">
                      <span className="num w-3 text-[var(--text-dim)]">{a.step}</span>
                      <span className="flex-1 text-[var(--text)]">{a.text}</span>
                      {a.command && (
                        <span className="num text-[11px] text-[var(--text-dim)]">{a.command}</span>
                      )}
                      {!a.reversible && (
                        <span className="num text-[9.5px] text-[var(--danger)]">geri alınamaz</span>
                      )}
                      <span
                        className="num w-[68px] text-right text-[10.5px]"
                        style={{ color: sent ? 'var(--accent)' : 'var(--text-dim)' }}
                      >
                        {sent ? 'gönderildi' : 'bekliyor'}
                      </span>
                    </li>
                  )
                })}
              </ol>
              <div className="mt-1.5 text-[10.5px] leading-snug text-[var(--warn)]">
                {report.risk_note}
              </div>
            </div>
          </div>
          </div>
        </div>

        {/* kaynak karti */}
        {ref && (
          <aside className="w-[420px] shrink-0 border-l border-[var(--line)] bg-[var(--bg-raised)]
                            px-3 py-2.5">
            <div className="flex items-baseline justify-between">
              <span className="num text-[12px] text-[var(--text)]">{ref.doc}</span>
              <button
                type="button"
                className="num text-[11px] text-[var(--text-dim)] hover:text-[var(--text)]"
                onClick={() => setOpenReference(null)}
              >
                kapat
              </button>
            </div>
            <div className="num mt-0.5 text-[10.5px] text-[var(--text-dim)]">
              bölüm {ref.section} · sayfa {ref.page} · benzerlik {ref.score.toFixed(2)}
            </div>
            <p className="mt-2 border-l-2 border-[var(--accent)] pl-2 text-[12px] leading-relaxed
                          text-[var(--text)]">
              {ref.excerpt}
            </p>
            <div className="mt-2 text-[10px] leading-snug text-[var(--text-dim)]">
              Alıntı PARAFRAZDIR — belge metni birebir taşınmaz. Konum bilgisi (bölüm/sayfa)
              doğrulanabilir olsun diye taşınır.
            </div>
          </aside>
        )}
      </div>

      {/* Onay blogu kaydirma alaninin DISINDA: rapor uzasa da butonlar
          her zaman gorunur kalir (K-2). */}
      <div className="border-t border-[var(--line)] px-4 py-2">
        <ApprovalBlock />
      </div>
    </div>
  )
}
