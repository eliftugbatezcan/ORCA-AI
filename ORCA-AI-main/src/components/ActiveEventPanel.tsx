import { useStore } from '../engine/store'

/**
 * [C] Aktif olay paneli. Rapor gelmeden once burasi katman katman dolar:
 * once K1 olayinin ozniteligi, sonra K2 sinifi ve kaniti, sonra K3 kaynaklari.
 * Rapor geldiginde uzerine kayan panel gelir; bu panel arkada durmaya devam
 * eder (sistem calisiyor izlenimi bozulmasin).
 */
export function ActiveEventPanel() {
  const { activeEvent, layer2, layer3, scenario, phase, layers } = useStore()

  if (!activeEvent) {
    return (
      <div className="flex h-full items-center justify-center rounded border border-[var(--line)]
                      bg-[var(--bg-panel)]">
        <div className="text-center">
          <div className="text-[13px] text-[var(--text-dim)]">
            {phase === 'ended' ? 'Kayıt sonu — bu pencerede başka olay yok'
              : 'Akış nominal — Katman 1 olay üretmedi'}
          </div>
          <div className="num mt-1 text-[10.5px] text-[var(--text-dim)]">
            {scenario.stream.mission_dt_note}
          </div>
        </div>
      </div>
    )
  }

  const f = activeEvent.features
  return (
    <div className="grid h-full grid-cols-[300px_1fr_320px] gap-3 overflow-hidden">
      <Card title="katman 1 · olay">
        <Row k="event_id" v={activeEvent.event_id} />
        <Row k="kanal" v={activeEvent.channel_id} />
        <Row k="t_start" v={activeEvent.t_start} />
        <Row k="peak_d" v={f.peak_d.toFixed(3)} warn />
        <Row k="eşik" v={activeEvent.threshold_d.toFixed(3)} />
        <Row k="süre" v={`${f.duration_samples} örnek`} />
        <Row k="polarite" v={String(f.polarity)} />
        <div className="num mt-1 text-[9.5px] leading-tight text-[var(--text-dim)]">
          hesaplanmayan öznitelik: {activeEvent.features_not_implemented.length}
        </div>
      </Card>

      <Card title="katman 2 · sınıflandırma">
        {!layer2 ? <Pending skipped={layers.layer2.status === 'skipped'} /> : (
          <>
            <div className="flex items-baseline gap-2">
              <span className="num text-[15px]"
                    style={{ color: layer2.method === 'not_implemented'
                      ? 'var(--warn)' : 'var(--text)' }}>
                {layer2.class}
              </span>
              {layer2.confidence > 0 && (
                <span className="num text-[11px] text-[var(--text-dim)]">
                  {(layer2.confidence * 100).toFixed(1)}%
                </span>
              )}
            </div>
            <ul className="mt-1 space-y-0.5">
              {layer2.evidence.slice(0, 4).map((e, i) => (
                <li key={i} className="truncate text-[11.5px] text-[var(--text-dim)]" title={e.text}>
                  · {e.text}
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Card title="katman 3 · kaynaklar">
        {!layer3 ? <Pending skipped={layers.layer3.status === 'skipped'} /> : (
          <ul className="space-y-1">
            {layer3.chunks.map((c, i) => (
              <li key={i} className="num text-[11px] text-[var(--text)]">
                {c.doc} <span className="text-[var(--text-dim)]">{c.section} · s.{c.page}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded border border-[var(--line)]
                    bg-[var(--bg-panel)] px-3 py-2">
      <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--text-dim)]">{title}</div>
      <div className="mt-1.5 min-h-0 flex-1 overflow-y-auto">{children}</div>
    </div>
  )
}

function Row({ k, v, warn }: { k: string; v: string; warn?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <span className="text-[11px] text-[var(--text-dim)]">{k}</span>
      <span className="num truncate text-[11.5px]"
            style={{ color: warn ? 'var(--warn)' : 'var(--text)' }} title={v}>{v}</span>
    </div>
  )
}

/**
 * "bekliyor" ile "hic calismayacak" ayrimi. Duran bir boru hattinda sonsuza
 * kadar "bekliyor..." yazmak, sonucu takilma gibi gosterir.
 */
function Pending({ skipped }: { skipped?: boolean }) {
  if (!skipped) return <div className="text-[11.5px] text-[var(--text-dim)]">bekliyor…</div>
  return (
    <div>
      <div className="num text-[12px] text-[var(--warn)]">TETİKLENMEDİ</div>
      <div className="mt-1 text-[11.5px] leading-snug text-[var(--text-dim)]">
        Katman 2 bir sınıflandırma üretmediği için bu katman hiç çağrılmadı.
        Boru hattı burada duruyor — beklemede değil.
      </div>
    </div>
  )
}
