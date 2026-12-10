import { useStore } from './store'

/**
 * TEK bir requestAnimationFrame dongusu.
 *
 * `setTimeout` zinciri kurulmaz: sekme arka plana alindiginda zamanlayicilar
 * kisilir ve olay dagitimi grafikten kayar. rAF ile ilerleyen tek bir saat,
 * duraklat/devam/basa sar ve hiz carpani icin de tek dogruluk kaynagidir.
 *
 * Kare atlamasi: sekme arka plandayken rAF hic kosmaz. Geri donuldugunde
 * biriken devasa dt'yi oldugu gibi uygulamak demoyu ileri firlatir; bu yuzden
 * dt ust sinirla kirpilir (MAX_STEP). Kirpma senkronu bozmaz, cunku olaylar
 * saat degerine gore dagitilir - kare sayisina gore degil.
 */
const MAX_STEP_MS = 100

let raf = 0
let last = 0

function frame(now: number) {
  raf = requestAnimationFrame(frame)
  if (!last) { last = now; return }
  const dt = Math.min(now - last, MAX_STEP_MS)
  last = now
  useStore.getState().tick(dt)
}

export function startEngine() {
  if (raf) return
  last = 0
  raf = requestAnimationFrame(frame)
}

export function stopEngine() {
  if (raf) cancelAnimationFrame(raf)
  raf = 0
  last = 0
}

/**
 * K-1 kaniti: sayfa acildiktan sonra yapilan TUM kaynak isteklerini sayar ve
 * kendi kaynagi disindaki origin'leri ayirir. Ekranda gosterilen sayi budur -
 * iddia degil, olcum.
 */
export function countExternalRequests(): number {
  if (typeof performance === 'undefined' || !performance.getEntriesByType) return 0
  const here = location.origin
  return performance.getEntriesByType('resource').filter((e) => {
    const url = (e as PerformanceResourceTiming).name
    if (url.startsWith('data:') || url.startsWith('blob:')) return false
    if (url.startsWith('file:')) return false
    try { return new URL(url, location.href).origin !== here } catch { return false }
  }).length
}
