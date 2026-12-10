import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * Build sonrasi K-1 DENETIMI.
 *
 * Iddia degil, kontrol: ciktida disariya bakan tek bir referans kalmadigini
 * dogrular. Bir gun biri CDN'den font cekmeye kalkarsa build BURADA durur.
 */
const offlineAudit = () => ({
  name: 'radshield-offline-audit',
  closeBundle() {
    const file = resolve(import.meta.dirname, 'dist/index.html')
    const html = readFileSync(file, 'utf8')
    const refs = [...html.matchAll(/(?:src|href)\s*=\s*"([^"]+)"/g)].map((m) => m[1])
    const external = refs.filter((r) => !r.startsWith('data:') && !r.startsWith('#'))
    const remoteUrls = [...html.matchAll(/url\(\s*["']?(?!data:)(https?:)?\/\//g)]
    if (external.length || remoteUrls.length) {
      throw new Error(
        `K-1 IHLALI: ciktida dis referans var -> ${[...external, ...remoteUrls.map(String)].join(', ')}`,
      )
    }
    const kb = (html.length / 1024).toFixed(0)
    console.log(`
  K-1 denetimi gecti: dis referans 0 · tek dosya ${kb} KB
`)
  },
})

// K-1 / K-4: cikti TEK bir index.html'dir. Fontlar, JS, CSS ve fixture JSON'lari
// dosyanin icine gomulur; boylece `dist/index.html` cift tiklanarak (file://)
// acilabilir ve hicbir dis istek yapmaz. Ayri dosya kalirsa file:// altinda
// modul/asset yuklemesi CORS'a takilir - singlefile bir tercih degil, zorunluluk.
//
// Betik etiketi `type="module"` olarak KALIR: satir ici modul betikleri file://
// altinda da kosar (getirilecek bir sey yoktur) ve ERTELENDIGI icin DOM hazir
// olmadan calismaz. Etiketi klasige cevirmek calisma sirasini bozar.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), viteSingleFile({ removeViteModuleLoader: true }), offlineAudit()],
  build: {
    target: 'es2020',
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 8000,
    reportCompressedSize: false,
  },
})
