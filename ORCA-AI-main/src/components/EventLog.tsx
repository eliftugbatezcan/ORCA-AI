import { useStore } from '../engine/store'

/**
 * Alt serit: son olaylar (yatay) + uctan uca sure sayaci.
 *
 * Sayac senaryo gecikmelerinin TOPLAMIDIR ve bunu gizlemez. Altindaki satir
 * bunu yazar; ayrica replay saatinin konumu AYRI gosterilir - iki sayi bir
 * araya gelip "olculdu" izlenimi vermesin diye (R7).
 */
export function EventLog() {
  const { log, e2e, clockMs, scenario, phase, layers } = useStore()

  const total = e2e.totalMs
  const running = e2e.running && e2e.startedMs !== null
  const live = running ? Math.max(0, clockMs - (e2e.startedMs ?? 0)) : null

  return (
    <footer
      className="flex items-stretch justify-between border-t border-[var(--line)]
                 bg-[var(--bg-panel)] px-4"
      style={{ height: 'var(--h-bottombar)' }}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden py-2">
        {log.length === 0 && (
          <span className="text-[11.5px] text-[var(--text-dim)]">
            olay günlüğü boş — akış nominal
          </span>
        )}
        {log.slice(0, 6).map((l) => (
          <div
            key={l.id}
            className="w-[246px] shrink-0 rounded border px-2 py-1.5"
            style={{
              borderColor: l.kind === 'reject' ? 'var(--danger)'
                : l.kind === 'approval' ? 'var(--accent)' : 'var(--line)',
              background: 'var(--bg-raised)',
            }}
          >
            <div className="num text-[9.5px] text-[var(--text-dim)]">
              t+{(l.atMs / 1000).toFixed(1)} s
            </div>
            <div className="num truncate text-[11px] text-[var(--text)]" title={l.line}>
              {l.line}
            </div>
          </div>
        ))}
      </div>

      <div className="flex w-[344px] shrink-0 flex-col items-end justify-center pl-4">
        <div className="flex items-baseline gap-2">
          <span className="text-[10px] uppercase tracking-[0.12em] text-[var(--text-dim)]">
            uçtan uca
          </span>
          <span
            className="num text-[34px] leading-none"
            style={{ color: total !== null ? 'var(--accent)' : 'var(--text)' }}
          >
            {total !== null ? (total / 1000).toFixed(3)
              : live !== null ? (live / 1000).toFixed(3) : '—.———'}
            <span className="text-[16px] text-[var(--text-dim)]"> s</span>
          </span>
        </div>
        <div className="num mt-0.5 text-[10px] text-[var(--text-dim)]">
          {layers.layer2.status === 'blocked'
            ? 'boru hattı tamamlanmadı — Katman 1 olay üretmedi'
            : 'senaryo süreleri — ölçülmüş değer değil'}
        </div>
        <div className="num text-[10px] text-[var(--text-dim)]">
          replay t = {(clockMs / 1000).toFixed(1)} s / {(scenario.duration_ms / 1000).toFixed(0)} s
          {phase === 'awaiting_operator' && (
            <span className="text-[var(--warn)]"> · operatör bekleniyor</span>
          )}
          {phase === 'paused' && <span className="text-[var(--warn)]"> · duraklatıldı</span>}
          {phase === 'ended' && <span> · kayıt sonu</span>}
        </div>
      </div>
    </footer>
  )
}
