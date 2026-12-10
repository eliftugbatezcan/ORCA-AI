# ORCA-AI— Operatör Konsolu (stant demosu)

Dört katmanlı pipeline'ın ne yaptığını, hangi sırayla yaptığını ve operatöre ne
teslim ettiğini açıklama gerektirmeden gösteren, **kayıttan oynatmalı** konsol.

## Stant sabahı (npm install YOK)

1. `dist/index.html` dosyasına çift tıkla. Tarayıcı açılır, demo çalışır.
2. `F` ile tam ekran. `Space` duraklat/devam, `R` başa sar.
3. Wi-Fi kapalı olsun — hiçbir şey değişmez, kanıtı üst şeritteki `Dış ağ isteği: 0`
   sayacıdır (`performance.getEntriesByType('resource')` üzerinden gerçek ölçüm).

`dist/index.html` tek dosyadır (~2 MB): JS, CSS, IBM Plex fontları ve tüm telemetri
verisi içine gömülüdür. `dist/data/` klasörü yalnızca göze bakmak içindir,
uygulama onu okumaz — silinse de demo çalışır.

## Klavye (fare olmadan tam demo)

| Tuş | İşlev |
|---|---|
| `Space` | duraklat / devam |
| `R` | başa sar |
| `1`–`4` | senaryo seç — **yalnızca duraklatılmışken** (yanlış tuşla demo başa dönmesin) |
| `←` `→` | kanal değiştir |
| `A` | eylem dizisini onayla (rapor açıkken) |
| `X` | reddet (rapor açıkken) |
| `?` | "Bu demoda ne gerçek?" paneli |
| `F` | tam ekran |

## Geliştirme

```bash
npm install
npm run dev            # http://localhost:5173
npm run build          # tsc + vite -> dist/index.html (tek dosya)
```

`npm run build` sonunda **K-1 denetimi** koşar: çıktıda dışarıya bakan tek bir
referans kalırsa build hata verip durur.

## Fixture üretimi

```bash
python scripts/build_fixtures.py --mvp-root ../rad-shield-mvp --n-tests 217
```

Katman 1 teslim paketini (`exports/k2/k1_events_test.jsonl`,
`k1_series_test_channel_4X.npz`) okur, `public/data/` altına insan gözüyle
bakılabilir JSON'ları, `src/data/bundle.json` altına build'e gömülen tek dosyayı
yazar. Gerçek veri yoksa `--synthetic` ile çalışır ve **her seri kendi `source`
etiketini taşır**, arayüz de bunu yazar.

`--n-tests` verilmezse dürüstlük panelindeki test satırı hiç görünmez:
doğrulanmamış bir sayı ekrana yazılmaz.

Senaryo çapaları (`ANCHORS`) örnek konumlarıyla sabittir ve her koşuda zaman
damgasına karşı doğrulanır. Katman 1 export'u yeniden üretilip konumlar kayarsa
script sessizce yanlış segment yazmaz — **durur**.

## Bu demoda ne gerçek?

| | |
|---|---|
| Katman 1 | Gerçek ESA-ADB Mission1 Group 8 telemetrisi, gerçek Huber-Kalman çıktısı. Test paketi: 217 test, tamamı geçiyor (01.09.2026). |
| Katman 2–4 | Senaryodan oynatılır. Hedef mimarinin davranışını gösterir; çalışan implementasyon değildir. |
| Uçtan uca süre | Senaryo gecikmelerinin toplamı — **hedef**, ölçüm değil. Arayüz bunu kendi üzerinde yazar. |
| `sel_progressive` | Gerçek test bölümünde tek kanalda ilerleyen imza **arandı, bulunamadı**. O senaryoda gerçek gürültü tabanına kasıtlı enjeksiyon yapılır ve **gerçek K1 filtresi** koşturulur. |
| `stuck_at` | Gerçek telemetri (2009-05-25, sinyal 113 saat boyunca 0.0). Katman 1 burada **olay üretmez**: donma dedektörü kapalı (AÇIK-10). Katman kutusu bunu kalıcı rozetle söyler. |
| Birim / alt sistem | ESA-ADB kanalları anonimdir: `normalize (birimsiz)`, `subsystem_5`. "EPS" yalnızca senaryo yorumu etiketiyle geçer. |

`?` tuşu bu tablonun canlı halini açar; içeriği `manifest.json`'dan okunur,
kodda sabit iddia yoktur.

## Katman 2 entegre olduğunda

İki yer değişir:

1. `src/engine/store.ts` → `applyEvent` içindeki `layer2_result` dalı senaryo
   yükü yerine canlı servisi çağırır.
2. `manifest.json` → `layer_status.layer2.mode: "replay_real"`.

Rozetler, gecikme etiketleri ve dürüstlük paneli kendiliğinden güncellenir.
