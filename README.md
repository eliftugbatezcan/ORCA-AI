# ORCA-AI

**ORCA-AI** (arayüzde **RAD-SHIELD · Operatör Konsolu**), LEO/GEO yörüngedeki uyduların kozmik radyasyon kaynaklı telemetri anomalilerini tespit etmeyi, sınıflandırmayı ve operatör onaylı kurtarma raporu üretmeyi amaçlayan, **%100 çevrimdışı (air-gapped)** çalışacak şekilde tasarlanmış yapay zekâ destekli **FDIR (Hata Tespit, İzolasyon ve Kurtarma)** sisteminin etkileşimli operatör konsoludur.

> Uygulama kaynak kodları [`ORCA-AI-main/`](./ORCA-AI-main) dizininde yer alır.

---

## Ne Yapar?

Uydu telemetrisindeki ani radyasyon bozulmalarının yer istasyonunda hızlı ve güvenilir biçimde teşhis edilmesi için **4 katmanlı bir işleme hattı** sunar:

1. **Katman 1 — Sinyal Filtreleme:** Ham telemetrideki sürekli gürültü ile ani radyasyon sıçramalarını gecikme yaratmadan ayırır. *(Bu konsolda gerçek **ESA-ADB Mission1 Group 8** telemetrisi ve `dt`-uyarlamalı **Huber-Kalman** filtresi çıktıları oynatılır.)*
2. **Katman 2 — Anomali Sınıflandırma:** Tespit edilen olayı **SEU** (geçici bit bozulması), **SEL** (kalıcı kilitlenme) veya sensör arızası olarak sınıflandırır. *(Demoda senaryodan oynatılır.)*
3. **Katman 3 — Yerel RAG:** Teşhisi yerel doküman veri tabanındaki **NASA**, **TUA**, **ECSS** ve FDIR prosedürleriyle sayfa düzeyinde eşler. *(Demoda senaryodan oynatılır.)*
4. **Katman 4 — Operatör Eylem Raporu:** Tanı, gerekçe, belge referansları ve numaralı kurtarma komutlarını tek raporda toplar. **Operatör onayı olmadan hiçbir komut gönderilmez.**

Konsoldaki **`?` ("Bu demoda ne gerçek?")** paneli, hangi katmanın gerçek veri/model çıktısı olduğunu ve hangisinin hedef senaryo olduğunu şeffaf biçimde gösterir.

---

## Senaryolar

- **`nominal`:** Anomali ve yanlış alarm olmayan kesintisiz telemetri akışı.
- **`seu_eps`:** Varsayılan senaryo. İzole tek örnekli sapma (`K1-EVT-000136`), SEU sınıflandırması ve 4 adımlı kurtarma raporu.
- **`sel_progressive`:** Gerçek gürültü tabanına enjeksiyon yapılarak gerçek Katman 1 filtresinden geçirilen, kalıcı seviye kaymalı ilerleyen olay senaryosu.
- **`stuck_at`:** Gerçek telemetride sinyalin `0.0` değerinde sabitlendiği ve donma dedektörü kapalı (`AÇIK-10`) olduğu için K1'in olay üretmediği kör nokta senaryosu.

---

## Hızlı Başlangıç

Kurulum gerektirmeden demoyu açmak için [`ORCA-AI-main/dist/index.html`](./ORCA-AI-main/dist/index.html) dosyasını tarayıcıda çalıştırmanız yeterlidir. JS, CSS, fontlar ve veriler tek dosyanın içine gömülüdür; internet olmadan çalışır ve üst şeritteki `Dış ağ isteği: 0` sayacıyla bunu canlı doğrular.

### Klavye Kısayolları

| Tuş | İşlev |
|---|---|
| `Space` | Oynat / Duraklat |
| `R` | Başa sar |
| `1` – `4` | Senaryo seç *(duraklatılmışken)* |
| `←` / `→` | Kanal değiştir |
| `A` / `X` | Eylem raporunu onayla / reddet |
| `?` | "Bu demoda ne gerçek?" paneli |
| `F` | Tam ekran |

---

## Geliştirme

```bash
cd ORCA-AI-main
npm install
npm run dev      # http://localhost:5173
npm run build    # tsc + tek dosya build (dist/index.html) + K-1 çevrimdışı denetimi
```

Fixture verilerini yeniden üretmek için:

```bash
cd ORCA-AI-main
python scripts/build_fixtures.py --mvp-root ../rad-shield-mvp --n-tests 217
# Gerçek K1 verisi olmadan:
python scripts/build_fixtures.py --synthetic
```

---

## Teknolojiler ve Yapı

- **Önyüz:** React 18, TypeScript, Tailwind CSS v4, Zustand, uPlot, Vite 6 (`vite-plugin-singlefile`)
- **Fixture Üretimi:** Python (`numpy`)

```text
ORCA-AI-main/
├── README.md
└── ORCA-AI-main/
    ├── dist/index.html              # Tek dosya çevrimdışı çıktı
    ├── public/data/                 # manifest.json, scenarios/, series/
    ├── scripts/build_fixtures.py    # Fixture ve bundle üretici
    ├── src/
    │   ├── components/              # Konsol bileşenleri
    │   ├── data/                    # Build'e gömülen bundle.json
    │   ├── engine/                  # replayEngine.ts ve store.ts
    │   ├── types/schema.ts          # JSON veri sözleşmeleri
    │   └── App.tsx
    ├── package.json
    └── vite.config.ts
```
