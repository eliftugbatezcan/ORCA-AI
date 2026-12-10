import { useState } from 'react'
import { useStore } from '../engine/store'

/**
 * Demonun doruk noktasi.
 *
 * K-2: onay verilmeden HICBIR adim "gonderildi" durumuna gecmez. Gonderim
 * animasyonu (400 ms araliklarla sirayla) uygulamadaki TEK hareket efektidir;
 * prefers-reduced-motion acikken hareket kalkar ama SIRA korunur - adimlar yine
 * teker teker isaretlenir, cunku anlam sirada.
 */
export function ApprovalBlock() {
  const { phase, approval, rejectReasons, approve, reject, report } = useStore()
  const [reasonOpen, setReasonOpen] = useState(false)

  if (!report) return null
  const waiting = phase === 'awaiting_operator' && approval.decision === 'pending'

  return (
    <div className="rounded border border-[var(--line)] bg-[var(--bg-raised)] p-2.5">
      {approval.decision === 'pending' && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={!waiting}
            onClick={approve}
            className="rounded border px-3 py-1.5 text-[12.5px] disabled:opacity-40"
            style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}
          >
            Eylem dizisini onayla <span className="num text-[10.5px]">[A]</span>
          </button>
          <button
            type="button"
            disabled={!waiting}
            onClick={() => setReasonOpen((v) => !v)}
            className="rounded border px-3 py-1.5 text-[12.5px] disabled:opacity-40"
            style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
          >
            Reddet <span className="num text-[10.5px]">[X]</span>
          </button>
          <span className="text-[11.5px] text-[var(--text-dim)]">
            Onaylanana kadar hiçbir komut gönderilmez.
          </span>
        </div>
      )}

      {reasonOpen && approval.decision === 'pending' && (
        <div className="mt-2 flex flex-wrap gap-2 border-t border-[var(--line)] pt-2">
          <span className="text-[11px] text-[var(--text-dim)]">ret gerekçesi:</span>
          {rejectReasons.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => { setReasonOpen(false); reject(r) }}
              className="rounded border border-[var(--line)] px-2 py-1 text-[11.5px]
                         text-[var(--text)] hover:border-[var(--danger)]"
            >
              {r}
            </button>
          ))}
        </div>
      )}

      {approval.decision === 'approved' && (
        <div className="flex items-baseline gap-3">
          <span className="num text-[12.5px] text-[var(--accent)]">ONAYLANDI</span>
          <span className="num text-[11.5px] text-[var(--text-dim)]">
            operatör {approval.operator ?? 'OP-01'} · {approval.sentSteps.length}/
            {report.actions.length} komut gönderildi
          </span>
        </div>
      )}

      {approval.decision === 'rejected' && (
        <div className="flex items-baseline gap-3">
          <span className="num text-[12.5px] text-[var(--danger)]">REDDEDİLDİ</span>
          <span className="text-[11.5px] text-[var(--text-dim)]">
            gerekçe: {approval.reason} · gönderilen komut: <span className="num">0</span>
          </span>
        </div>
      )}
    </div>
  )
}
