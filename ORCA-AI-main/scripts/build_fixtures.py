# -*- coding: utf-8 -*-
"""
RAD-SHIELD konsolu - fixture uretici.

GIRDI  : rad-shield-mvp'nin Katman 1 teslim paketi
         exports/k2/k1_events_test.jsonl
         exports/k2/k1_series_test_channel_4X.npz
CIKTI  : public/data/**                          (gelistirme kaynagi)
         src/data/bundle.json + src/data/index.ts (build'e gomulen tek dosya)

NEDEN IKI CIKTI: `dist/index.html` cift tiklanarak (file://) acilabilmeli.
file:// altinda fetch() ve modul yuklemesi CORS'a takilir; bu yuzden veri
JSON dosyasi olarak DEGIL, bundle icine gomulu olarak gider. public/data
yalnizca gelistirme sirasinda goze bakmak icin durur.

DURUSTLUK KURALI (K-3): her seri bir `source` etiketi tasir.
  real_layer1_export          : gercek ESA-ADB telemetrisi + gercek K1 ciktisi
  real_filter_synthetic_input : sinyale kasitli enjeksiyon yapildi; filtre
                                GERCEK K1 filtresidir (radshield.layer1)
  synthetic_fixture           : hem sinyal hem filtre sentetik (yedek mod)

Kosum:
    python scripts/build_fixtures.py --mvp-root ../rad-shield-mvp
    python scripts/build_fixtures.py --synthetic       # gercek veri olmadan
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
CHANNELS = ["channel_41", "channel_42", "channel_43", "channel_44",
            "channel_45", "channel_46"]
ANCHOR_CHANNEL = "channel_43"
RESTART_GAP_SEC = 45.0
PLAYBACK_SPS = 20
VIEW_WINDOW = 600

# ---------------------------------------------------------------------------
# CAPALAR
#
# Bu indeksler `k1_series_test_channel_43.npz` dizisi icindeki KONUMLARDIR ve
# el ile secilmistir (secim gerekcesi her birinin `why` alaninda). Export
# yeniden uretilip konumlar kayarsa `expect_iso` dogrulamasi script'i DURDURUR;
# sessizce yanlis segment yazilmaz.
# ---------------------------------------------------------------------------
ANCHORS = {
    "nominal": {
        "kind": "real", "start": 16505, "end": 17205,
        "expect_iso": "2009-03-12T23:06:54.936Z",
        "why": "900 orneklik kesintisiz span; hic olay yok, restart yok. "
               "Filtrenin sessiz calistigi durum.",
    },
    "seu_eps": {
        "kind": "real", "start": 38354, "end": 39091, "event_pos": 38578,
        "expect_iso": "2009-06-21T16:40:39.921Z",
        "expect_event_iso": "2009-06-22T01:17:02.421Z",
        "expect_event_abs": 453856,
        "event_id": "K1-EVT-000136",
        "event_at_ms": 11200,
        "why": "channel_43'te +-5 dk icinde TEK BASINA duran olay. Veri "
               "setindeki olaylarin cogu alti kanalda eszamanli; 'yayilim yok' "
               "gerekcesi ancak izole bir olayda durustur.",
    },
    "stuck_at": {
        # Pencere KASITLI olarak kisa: dususten sonra 300 ornek (15 s) yeterince
        # ikna edici. Daha uzunu, boru hattinin zaten durdugu bir ekranda olu
        # zaman yaratir ve senaryo "takilmis demo" gibi okunur.
        "kind": "real", "start": 21577, "end": 22077, "drop_pos": 21777,
        "expect_iso": "2009-05-25T11:38:54.924Z",
        "drop_at_ms": 10000,
        "why": "Sinyal 0.0'a dusup 2933 ornek boyunca orada kaliyor. Rezidüel "
               "tam sifir, K1 hicbir olay uretmiyor. Esik tabanli yontemin "
               "kor noktasi - gercek telemetriden.",
    },
    "sel_progressive": {
        "kind": "injected", "start": 48791, "end": 49691,
        "expect_iso": "2009-09-20T10:29:09.906Z",
        "transients": [(300, -0.052), (420, -0.081), (540, -0.124)],
        "level_shift_from": 545,
        "level_shift": -0.043,
        "why": "ESA-ADB Group 8 test bolumunde tek kanalda ilerleyen, kalici "
               "kaymayla biten bir imza YOK - arandi, bulunamadi. Bu senaryoda "
               "GERCEK gurultu tabani uzerine enjeksiyon yapilir ve GERCEK K1 "
               "filtresi kosturulur. Arayuz bunu 'enjekte edilmis segment' "
               "olarak yazar.",
    },
}


# ---------------------------------------------------------------------------
# Senaryo metinleri - Katman 2/3/4 KURGUDUR.
# Her kanit satiri `basis` tasir: k1_feature | offline_check | scenario_assumption
# ---------------------------------------------------------------------------
def scripted_seu(ev):
    f = ev["features"]
    ratio = abs(f["peak_d"]) / ev["threshold_d"]
    return {
        "layer2": {
            "class": "SEU", "confidence": 0.942,
            "runner_up": {"class": "SEL", "confidence": 0.041},
            "evidence": [
                {"text": "Sapma tek örnekte; bir sonraki örnekte nominale dönüyor "
                         "(duration_samples = %d)." % f["duration_samples"],
                 "basis": "k1_feature", "ref": "F3 duration_samples"},
                {"text": "|d_norm| = %.2f, ampirik eşik %.2f — eşiğin %.2f katı, dar aşım."
                         % (abs(f["peak_d"]), ev["threshold_d"], ratio),
                 "basis": "k1_feature", "ref": "F1 peak_d"},
                {"text": "±5 dakika içinde diğer beş kanalda olay yok; yayılım gözlenmedi.",
                 "basis": "offline_check",
                 "ref": "k1_events_test.jsonl üzerinde çevrimdışı tarama — "
                        "K1'de F11 (n_cochannels) HESAPLANMIYOR"},
                {"text": "Kalıcı seviye kayması yok; filtre kestirimi olay boyunca "
                         "yerinde kaldı (SEL elenir).",
                 "basis": "scenario_assumption",
                 "ref": "F6 level_shift K1'de hesaplanmıyor — bu satır senaryo varsayımıdır"},
            ],
            "method": "rule_based_deterministic",
            "latency_ms": 108,
        },
        "layer3": {
            "latency_ms": 331,
            "query": "single event upset transient sınıflandırma ve kurtarma",
            "chunks": [
                {"doc": "ECSS-E-ST-10-04C", "section": "7.3.2", "page": 84, "score": 0.89,
                 "excerpt_kind": "paraphrase_tr",
                 "excerpt": "Tek olay etkileri arasında geçici bit bozulması (SEU) ile kalıcı "
                            "aşırı akım kilitlenmesi (SEL) ayrı değerlendirilir; ayırt edici "
                            "ölçüt, olayın ardından çekilen akımın nominale dönüp dönmediğidir."},
                {"doc": "NASA SP-8111", "section": "Tablo 4-A", "page": 112, "score": 0.81,
                 "excerpt_kind": "paraphrase_tr",
                 "excerpt": "Bellek kaynaklı tek olay upset'lerinde önerilen ilk müdahale, güç "
                            "çevrimi yerine bellek tarama (scrubbing) ve parity doğrulamasıdır."},
            ],
        },
        "layer4": {
            "latency_ms": 1250,
            "report_id": "RS-SEU-000136",
            "class": "SEU", "confidence": 0.942,
            "reasoning": [
                "Tek örnek genliğinde negatif sıçrama, hemen ardından nominale dönüş — "
                "geçici bozulma imzası.",
                "Huber ağırlığı örneği bastırdı; filtre kestirimi yerinde kaldı, ham değer "
                "tek örnekte düştü. Kalıcı seviye kayması yok.",
                "Eş zamanlı kanal yayılımı yok — ortak mod / veri kesintisi kaynaklı olay elendi.",
                "SEL için beklenen kalıcı sapma gözlenmedi; ikinci sıradaki sınıf 0.041 güvende kaldı.",
            ],
            "actions": [
                {"step": 1, "text": "Bellek scrubbing komutunu gönder",
                 "command": "CMD-0x4A1F", "reversible": True},
                {"step": 2, "text": "Parity kontrolünü başlat",
                 "command": "CMD-0x4A22", "reversible": True},
                {"step": 3, "text": "120 saniye telemetri izlemesi yap",
                 "command": None, "reversible": True},
                {"step": 4, "text": "İlerleme yoksa nominal moda dön",
                 "command": "CMD-0x4A05", "reversible": True},
            ],
            "risk_note": "İlerleme gözlenirse adım 4 uygulanmaz; izolasyon prosedürüne geçilir.",
        },
        "reject_reasons": ["Sınıflandırmaya katılmıyorum",
                           "Komut penceresi uygun değil",
                           "Önce yer ekibi doğrulaması istiyorum"],
    }


def scripted_sel(ev, amps, tail_n, shift):
    """amps  : uc gecici sapmanin GERCEK filtre ciktisindaki |d_norm| degerleri
    tail_n : kalici kaymanin ardindan sonumlenerek devam eden asim sayisi
    shift  : olaydan sonraki kalici seviye farki (olculdu)"""
    return {
        "layer2": {
            "class": "SEL", "confidence": 0.887,
            "runner_up": {"class": "SEU", "confidence": 0.074},
            "evidence": [
                {"text": "Aynı kanalda üç ardışık olay; genlik her seferinde büyüdü: "
                         "|d_norm| %s." % " → ".join("%.1f" % x for x in amps),
                 "basis": "k1_feature", "ref": "F1 peak_d — ardışık olaylar"},
                {"text": "Son olaydan sonra sinyal nominale DÖNMEDİ: seviye %.3f (normalize) "
                         "kaydı ve filtre yeniden yakınsarken %d örnek daha eşiği aştı."
                         % (shift, tail_n),
                 "basis": "offline_check",
                 "ref": "segment üzerinde çevrimdışı ölçüm — K1'de F6 (level_shift) HESAPLANMIYOR"},
                {"text": "Kalıcı sapma ve artan genlik birlikte SEU ile bağdaşmaz; SEU tek "
                         "örnekte döner.",
                 "basis": "scenario_assumption", "ref": "sınıflandırma kuralı — Katman 2 senaryosu"},
                {"text": "Diğer beş kanalda eşzamanlı olay yok; ortak mod elendi.",
                 "basis": "offline_check", "ref": "çevrimdışı kanal taraması"},
            ],
            "method": "rule_based_deterministic",
            "latency_ms": 142,
        },
        "layer3": {
            "latency_ms": 408,
            "query": "single event latch-up tespit ve izolasyon prosedürü",
            "chunks": [
                {"doc": "ECSS-E-ST-10-04C", "section": "7.4.1", "page": 91, "score": 0.93,
                 "excerpt_kind": "paraphrase_tr",
                 "excerpt": "Kilitlenme şüphesinde birim, kalıcı hasarı önlemek için tanımlı süre "
                            "içinde güç çevrimine alınır; gecikme, aşırı akımın süresiyle doğrudan "
                            "ilişkilidir."},
                {"doc": "NASA SP-8111", "section": "Bölüm 5.2", "page": 130, "score": 0.86,
                 "excerpt_kind": "paraphrase_tr",
                 "excerpt": "Latch-up sonrası yeniden devreye alma, yalnızca akım nominale döndüğü "
                            "doğrulandıktan sonra yapılır; aksi halde olay tekrarlar."},
            ],
        },
        "layer4": {
            "latency_ms": 1490,
            "report_id": "RS-SEL-INJ-01",
            "class": "SEL", "confidence": 0.887,
            "reasoning": [
                "Genliği artan ardışık olaylar ve ardından kalıcı seviye kayması — kilitlenme imzası.",
                "Sinyal nominale dönmedi: geçici bozulma (SEU) hipotezi bu tek gözlemle elenir.",
                "Yayılım yok; olay kanal düzeyinde kalıyor, ortak mod kaynaklı değil.",
                "Risk profili SEU'dan farklı: beklemek değil, izole etmek gerekir.",
            ],
            "actions": [
                {"step": 1, "text": "Birimi izole et, yükü yedek hatta al",
                 "command": "CMD-0x5B02", "reversible": True},
                {"step": 2, "text": "Güç çevrimi uygula (30 s kapalı)",
                 "command": "CMD-0x5B11", "reversible": False},
                {"step": 3, "text": "Akım profilini 300 saniye izle",
                 "command": None, "reversible": True},
                {"step": 4, "text": "Nominale dönüş doğrulanırsa yükü geri al",
                 "command": "CMD-0x5B20", "reversible": True},
            ],
            "risk_note": "Adım 2 GERİ ALINAMAZ. Güç çevrimi sırasında birim telemetrisi kesilir; "
                         "yer ekibi onayı olmadan uygulanmaz.",
        },
        "reject_reasons": ["Güç çevrimi için uygun pencere değil",
                           "Önce yedek hat durumu doğrulansın",
                           "Sınıflandırmaya katılmıyorum"],
    }


def scripted_stuck(n_flat, dur_h):
    return {
        "layer2": {
            "class": "SİNYAL ÖLÜ", "confidence": 0.0,
            "runner_up": {"class": "—", "confidence": 0.0},
            "evidence": [
                {"text": "Sinyal 0.0 değerinde sabitlendi ve %d örnek (%.0f saat) boyunca "
                         "orada kaldı." % (n_flat, dur_h),
                 "basis": "offline_check", "ref": "çevrimdışı sabit-değer taraması"},
                {"text": "Rezidüel tam sıfır: eşik tabanlı dedektör bu aralıkta hiçbir olay "
                         "üretmiyor.",
                 "basis": "k1_feature", "ref": "d_norm = 0"},
                {"text": "K1 örnekleri `restart` bayrağıyla işaretliyor — kestirim geçersiz ilan "
                         "edildi, ama OLAY üretilmedi.",
                 "basis": "k1_feature", "ref": "npz `restart` dizisi"},
                {"text": "Donma dedektörü Katman 1'de KAPALI (AÇIK-10). Bu durumu olaya çevirecek "
                         "bileşen henüz üretimde değil.",
                 "basis": "scenario_assumption", "ref": "K1-SPEC-v1.7 — T_freeze = null"},
            ],
            "method": "not_implemented",
            "latency_ms": 0,
        },
        "layer3": None,
        "layer4": None,
        "reject_reasons": [],
    }


# ---------------------------------------------------------------------------
# Yardimcilar
# ---------------------------------------------------------------------------
class InputError(RuntimeError):
    pass


def iso_us(u) -> str:
    """K1 damga bicimi: milisaniye cozunurlugu (ornek: 2009-06-22T01:17:02.421Z)."""
    return (datetime.fromtimestamp(int(u) / 1e6, timezone.utc)
            .isoformat(timespec="milliseconds").replace("+00:00", "Z"))


def spans_of(abs_index):
    b = np.flatnonzero(np.diff(abs_index) != 1) + 1
    return np.concatenate([[0], b]), np.concatenate([b, [len(abs_index)]])


def default_flag_names(mask: int):
    bits = {9: "OUTLIER", 10: "DOWNWEIGHTED"}
    out = [n for b, n in bits.items() if mask & (1 << b)]
    return out or ["FLAG_%d" % mask]


def load_real(mvp_root: Path):
    ex = mvp_root / "exports" / "k2"
    ev_path = ex / "k1_events_test.jsonl"
    if not ev_path.exists():
        raise InputError(
            "Katman 1 teslim paketi bulunamadi:\n    %s\n"
            "--mvp-root dogru mu? Gercek veri olmadan calismak icin:\n"
            "    python scripts/build_fixtures.py --synthetic" % ev_path)
    series = {}
    for c in CHANNELS:
        p = ex / ("k1_series_test_%s.npz" % c)
        if not p.exists():
            raise InputError("Seri dosyasi eksik: %s" % p)
        series[c] = np.load(p)
    events = [json.loads(l) for l in ev_path.open(encoding="utf-8")]
    return events, series


def slice_by_time(z, t0_us, t1_us):
    """[t0,t1] araligini KESINTISIZ tek bir span icinden keser."""
    t = z["t_us"]
    i0 = int(np.searchsorted(t, t0_us))
    i1 = int(np.searchsorted(t, t1_us, side="right"))
    if i1 <= i0:
        return None
    s, e = spans_of(z["abs_index"])
    k = int(np.searchsorted(s, i0, side="right")) - 1
    i1 = min(i1, int(e[k]))
    if i1 - i0 < 16:
        return None
    return i0, i1


def pack_series(channel, t_us, v_raw, x_level, d_norm, residual, restart, flags,
                threshold_d, source, flag_names, coverage, note=""):
    fl = []
    for j in np.flatnonzero(np.asarray(flags) != 0):
        fl.append({"i": int(j), "type": "|".join(flag_names(int(flags[j])))})
    return {
        "channel": channel,
        "unit": "normalize (birimsiz)",
        "subsystem": "subsystem_5",
        "t_ms": (np.asarray(t_us, dtype=np.int64) // 1000).tolist(),
        "v_raw": np.round(np.asarray(v_raw, dtype=np.float64), 6).tolist(),
        "x_level": np.round(np.asarray(x_level, dtype=np.float64), 6).tolist(),
        "d_norm": np.round(np.asarray(d_norm, dtype=np.float64), 4).tolist(),
        "residual": np.round(np.asarray(residual, dtype=np.float64), 6).tolist(),
        "restart": [int(j) for j in np.flatnonzero(np.asarray(restart))],
        "flags": fl,
        "threshold_d": float(threshold_d),
        "threshold_mode": "empirical_quantile",
        "coverage": coverage,
        "note": note,
        "source": source,
    }


def k1_event_payload(event_id, channel, pos_in_slice, abs_index, t_iso,
                     d_norm_win, resid_win, threshold_d, source,
                     duration_samples=1, v_raw_at=None, x_level_at=None):
    peak_i = int(np.argmax(np.abs(d_norm_win)))
    peak_d = float(d_norm_win[peak_i])
    return {
        "event_id": event_id,
        "channel_id": channel,
        "channel_kind": "CONTINUOUS",
        "subsystem": "subsystem_5",
        "group_id": 8,
        "sample_index": int(pos_in_slice),
        "abs_index": int(abs_index),
        "t_start": t_iso,
        "t_end": t_iso,
        "features": {
            "peak_d": peak_d,
            "peak_residual": float(resid_win[peak_i]),
            "duration_samples": int(duration_samples),
            "duration_sec": 0.0,
            "polarity": int(np.sign(peak_d)),
            "freeze_run_length": 1,
            "delta_load": float(resid_win[peak_i]),
        },
        "threshold_d": float(threshold_d),
        "threshold_mode": "empirical_quantile",
        "detector": "huber_robust_kalman",
        "flags_union": ["OUTLIER", "DOWNWEIGHTED"],
        "features_not_implemented": [
            "recovered", "recovery_samples", "level_shift", "variance_collapse",
            "quant_multiple", "recurrence_count", "n_cochannels", "cochannel_list",
        ],
        "chart_hint": None if v_raw_at is None else {
            "v_raw_at_event": float(v_raw_at),
            "x_level_at_event": float(x_level_at),
            "d_norm_at_event": peak_d,
            "zoom_inset": {"from": max(0, int(pos_in_slice) - 20),
                           "to": int(pos_in_slice) + 20},
        },
        "source": source,
    }


# ---------------------------------------------------------------------------
# Zaman cizelgesi kurucu
# ---------------------------------------------------------------------------
def at_ms_of(rel, sps):
    """Bir ornek konumunu replay saatine cevirir. Grafikteki isaret ile
    zaman cizelgesindeki olay AYNI ANDA olsun diye tek kaynak budur."""
    return int(round(rel / sps * 1000))


def build_timeline(ev_payload, scripted, stream, event_at_ms, precursors=()):
    """Katman gecikmeleri UST USTE BINMEZ: her katman bir oncekinin bitisinde
    baslar. Uctan uca sayac = latency toplami, motor gecikmesi eklenmez (R7)."""
    tl = [{"at_ms": 0, "type": "stream_start", "payload": {
        "channel": stream["focus_channel"], "index": stream["start_index"],
        "t_iso": stream["t_start_iso"],
        "note": "%d örnek ön akış — olaydan önce nominal davranış görünür"
                % (stream.get("lead_in", 0))}}]

    for at, p in precursors:
        tl.append({"at_ms": at, "type": "layer1_event", "payload": p})

    if ev_payload is None:
        return tl, []

    t0 = event_at_ms
    l2 = scripted["layer2"]
    tl.append({"at_ms": t0, "type": "layer1_event", "payload": ev_payload})
    # Uctan uca sayac YALNIZCA rapora varan bir hatta baslar. Rapor uretmeyen
    # senaryoda calisan bir sayac, hic bitmeyecek bir olcum izlenimi verir.
    if scripted["layer3"] is not None:
        tl.append({"at_ms": t0, "type": "e2e_timer_start"})
    tl.append({"at_ms": t0, "type": "layer2_start"})
    t = t0 + l2["latency_ms"]
    tl.append({"at_ms": t, "type": "layer2_result", "payload": dict(
        l2, latency_kind="scenario_target", source="scenario_fixture")})

    if scripted["layer3"] is None:
        return tl, []

    l3, l4 = scripted["layer3"], scripted["layer4"]
    tl.append({"at_ms": t, "type": "layer3_start"})
    t += l3["latency_ms"]
    tl.append({"at_ms": t, "type": "layer3_result", "payload": dict(
        l3, latency_kind="scenario_target", source="scenario_fixture")})
    tl.append({"at_ms": t, "type": "layer4_start"})
    t += l4["latency_ms"]

    report = {
        "report_id": l4["report_id"],
        "generated_at": "replay_local",
        "anomaly": {
            "class": l4["class"], "confidence": l4["confidence"],
            "subsystem": "subsystem_5",
            "subsystem_scenario_note": "senaryo yorumu: Güç Yönetim Birimi (EPS)",
            "channel": ev_payload["channel_id"],
            "unit": "normalize (birimsiz)",
            "onset": ev_payload["t_start"],
        },
        "reasoning": l4["reasoning"],
        "references": [{"doc": c["doc"], "section": c["section"], "page": c["page"]}
                       for c in l3["chunks"]],
        "actions": l4["actions"],
        "risk_note": l4["risk_note"],
        "approval_required": True,
    }
    tl.append({"at_ms": t, "type": "layer4_result", "payload": {
        "latency_ms": l4["latency_ms"], "latency_kind": "scenario_target",
        "report": report, "source": "scenario_fixture"}})
    total = l2["latency_ms"] + l3["latency_ms"] + l4["latency_ms"]
    tl.append({"at_ms": t, "type": "e2e_timer_stop", "payload": {
        "total_ms": total,
        "breakdown": {"layer2": l2["latency_ms"], "layer3": l3["latency_ms"],
                      "layer4": l4["latency_ms"]},
        "kind": "scenario_target",
        "note": "%d+%d+%d = %d ms; motor gecikmesi eklenmez"
                % (l2["latency_ms"], l3["latency_ms"], l4["latency_ms"], total)}})
    tl.append({"at_ms": t + 11, "type": "await_operator", "payload": {
        "reject_reasons": scripted["reject_reasons"]}})

    log_line = ("%s · %s · %d komut · operatör onayı: OP-01 · uçtan uca %.3f s"
                % (report["report_id"], l4["class"], len(l4["actions"]), total / 1000))
    post = [{"after_ms": 0, "type": "approval_recorded", "payload": {"operator": "OP-01"}}]
    for i, a in enumerate(l4["actions"]):
        post.append({"after_ms": 400 * (i + 1), "type": "command_sent",
                     "payload": {"step": a["step"], "command": a["command"],
                                 "text": a["text"]}})
    post.append({"after_ms": 400 * len(l4["actions"]) + 500, "type": "log_entry",
                 "payload": {"line": log_line}})
    post.append({"after_ms": 400 * len(l4["actions"]) + 1000, "type": "report_collapse"})
    return tl, post


def report_id_of(timeline):
    for e in timeline:
        if e["type"] == "layer4_result":
            return e["payload"]["report"]["report_id"]
    return "—"


def post_reject_events(report_id):
    return [
        {"after_ms": 0, "type": "rejection_recorded"},
        {"after_ms": 500, "type": "log_entry", "payload": {
            "line": "%s · REDDEDİLDİ · gerekçe: {reason} · gönderilen komut: 0" % report_id}},
        {"after_ms": 900, "type": "report_collapse"},
    ]


# ---------------------------------------------------------------------------
# GERCEK VERIDEN URETIM
# ---------------------------------------------------------------------------
def build_real(mvp_root: Path, verbose=True):
    events, Z = load_real(mvp_root)
    za = Z[ANCHOR_CHANNEL]
    prov0 = events[0]["provenance"]
    # Esik KANAL BASINA ampirik kuantilden turetilir; tek bir global esik yoktur.
    # events[0]'in esigini herkese uygulamak, channel_41'in esigini channel_43'e
    # yazmak olurdu (olculmemis bir sayiyi olculmus gibi gostermek).
    thresholds = {}
    for e in events:
        thresholds.setdefault(e["channel_id"], float(e["provenance"]["threshold_d"]))
    missing = [c for c in CHANNELS if c not in thresholds]
    if missing:
        raise InputError("Su kanallar icin esik bulunamadi: %s" % ", ".join(missing))
    threshold_d = thresholds[ANCHOR_CHANNEL]

    try:
        sys.path.insert(0, str(mvp_root))
        from radshield.layer1 import contracts as C  # noqa
        flag_names = C.flag_names
        have_pkg = True
    except Exception:
        flag_names = default_flag_names
        have_pkg = False

    out_series, out_scenarios = {}, {}

    for scn_id, a in ANCHORS.items():
        t = za["t_us"]
        i0, i1 = a["start"], a["end"]
        got = iso_us(t[i0])
        if got != a["expect_iso"]:
            raise InputError(
                "CAPA KAYDI: %s senaryosu icin beklenen baslangic %s, bulunan %s.\n"
                "Katman 1 export'u yeniden uretilmis olabilir. ANCHORS['%s'] "
                "guncellenmeden fixture URETILMEZ." % (scn_id, a["expect_iso"], got, scn_id))

        T0, T1 = int(t[i0]), int(t[i1 - 1])
        series = {}
        for c in CHANNELS:
            sl = slice_by_time(Z[c], T0, T1)
            if sl is None:
                series[c] = None
                continue
            j0, j1 = sl
            z = Z[c]
            cov = "tam" if (j1 - j0) >= (i1 - i0) * 0.95 else "kısmi"
            series[c] = pack_series(
                c, z["t_us"][j0:j1], z["v_raw"][j0:j1], z["x_level"][j0:j1],
                z["d_norm"][j0:j1], z["residual"][j0:j1], z["restart"][j0:j1],
                z["flags"][j0:j1], thresholds[c], "real_layer1_export", flag_names,
                cov, note=a["why"])

        stream = {
            "focus_channel": ANCHOR_CHANNEL,
            "start_index": i0, "end_index": i1,
            "playback_sps": PLAYBACK_SPS,
            "view_window_samples": VIEW_WINDOW,
            "mission_dt_note": "örnekleme düzensiz; nominal 30 s (7.5 / 22.5 / 30 / 37.5 s görüldü)",
            "t_start_iso": iso_us(T0), "t_end_iso": iso_us(T1),
            "on_exhaust": "hold_last_frame",
        }

        if scn_id == "sel_progressive":
            s, scripted, ev_payload, rel, pre_events = inject_sel(
                mvp_root, za, i0, i1, threshold_d, flag_names, a, have_pkg)
            series[ANCHOR_CHANNEL] = s
            stream["lead_in"] = a["transients"][0][0]
            stream["event_index"] = i0 + rel
            tl, post = build_timeline(ev_payload, scripted, stream,
                                      at_ms_of(rel, PLAYBACK_SPS),
                                      [(at_ms_of(p["sample_index"], PLAYBACK_SPS), p)
                                       for p in pre_events])
        elif scn_id == "seu_eps":
            pos = a["event_pos"]
            if iso_us(t[pos]) != a["expect_event_iso"]:
                raise InputError("CAPA KAYDI: seu_eps olay damgasi %s bekleniyordu, %s bulundu."
                                 % (a["expect_event_iso"], iso_us(t[pos])))
            rel = pos - i0
            ev_payload = k1_event_payload(
                a["event_id"], ANCHOR_CHANNEL, rel, za["abs_index"][pos],
                iso_us(t[pos]), za["d_norm"][pos:pos + 1], za["residual"][pos:pos + 1],
                threshold_d, "real_layer1_export", 1,
                za["v_raw"][pos], za["x_level"][pos])
            scripted = scripted_seu(ev_payload)
            stream["lead_in"] = rel
            stream["event_index"] = pos
            tl, post = build_timeline(ev_payload, scripted, stream,
                                      at_ms_of(rel, PLAYBACK_SPS))
        elif scn_id == "stuck_at":
            rel = a["drop_pos"] - i0
            v = za["v_raw"][a["drop_pos"]:i1]
            n_flat = int(np.argmax(v != 0.0)) if (v != 0.0).any() else len(v)
            dur_h = (int(t[min(i1 - 1, a["drop_pos"] + n_flat)]) - int(t[a["drop_pos"]])) / 1e6 / 3600
            scripted = scripted_stuck(n_flat, dur_h)
            ev_payload = {
                "event_id": "—", "channel_id": ANCHOR_CHANNEL, "channel_kind": "CONTINUOUS",
                "subsystem": "subsystem_5", "group_id": 8, "sample_index": rel,
                "abs_index": int(za["abs_index"][a["drop_pos"]]),
                "t_start": iso_us(t[a["drop_pos"]]), "t_end": iso_us(t[a["drop_pos"]]),
                "features": {"peak_d": 0.0, "peak_residual": 0.0, "duration_samples": n_flat,
                             "duration_sec": dur_h * 3600, "polarity": 0,
                             "freeze_run_length": n_flat, "delta_load": 0.0},
                "threshold_d": threshold_d, "threshold_mode": "empirical_quantile",
                "detector": "K1 OLAY ÜRETMEDİ — donma dedektörü kapalı (AÇIK-10)",
                "flags_union": ["RESTART"],
                "features_not_implemented": ["freeze_detector"],
                "chart_hint": {"v_raw_at_event": 0.0,
                               "x_level_at_event": float(za["x_level"][a["drop_pos"] - 1]),
                               "d_norm_at_event": 0.0,
                               "zoom_inset": {"from": max(0, rel - 20), "to": rel + 40}},
                "source": "real_layer1_export",
            }
            stream["lead_in"] = rel
            stream["event_index"] = a["drop_pos"]
            tl, post = build_timeline(ev_payload, scripted, stream,
                                      at_ms_of(rel, PLAYBACK_SPS))
        else:  # nominal
            scripted = {"reject_reasons": []}
            stream["lead_in"] = 0
            stream["event_index"] = None
            tl, post = build_timeline(None, scripted, stream, 0)

        n = i1 - i0
        out_series[scn_id] = series
        out_scenarios[scn_id] = {
            "id": scn_id,
            "title": SCENARIO_META[scn_id]["title"],
            "blurb": SCENARIO_META[scn_id]["blurb"],
            "duration_ms": int(round(n / PLAYBACK_SPS * 1000)),
            "layer1_source": ("real_filter_synthetic_input" if scn_id == "sel_progressive"
                              else "real_layer1_export"),
            # Senaryoya ozgu kalici rozet. stuck_at'te Katman 1 OLAY URETMEZ;
            # bunu senaryo metni degil, katman kutusunun kendisi soyler.
            "layer_caveats": ({"layer1": "donma dedektörü kapalı — hedef yetenek (AÇIK-10)",
                               "layer2": "bu senaryoda üretimde değil"}
                              if scn_id == "stuck_at" else
                              {"layer1": "sinyale enjeksiyon yapıldı — filtre gerçek"}
                              if scn_id == "sel_progressive" else {}),
            "provenance": {
                "layer1": "real", "layer2_4": "scripted",
                "source_events": "exports/k2/k1_events_test.jsonl",
                "source_series": "exports/k2/k1_series_test_%s.npz" % ANCHOR_CHANNEL,
                "config_hash": prov0["config_hash"], "run_id": prov0["run_id"],
                "spec_version": prov0["spec_version"], "pipeline_arm": prov0["pipeline_arm"],
                "anchor_reason": a["why"],
            },
            "stream": stream,
            "timeline": tl,
            "post_approval": post,
            "post_reject": post_reject_events(report_id_of(tl)) if post else [],
        }
        if verbose:
            print("  %-16s %4d ornek  %6.1f s  olay=%s  kaynak=%s"
                  % (scn_id, n, n / PLAYBACK_SPS,
                     "yok" if stream["event_index"] is None else str(stream["event_index"]),
                     out_scenarios[scn_id]["layer1_source"]))
    return out_series, out_scenarios, threshold_d, prov0, have_pkg


def inject_sel(mvp_root, za, i0, i1, threshold_d, flag_names, a, have_pkg):
    """Gercek gurultu tabani + kasitli enjeksiyon + GERCEK K1 filtresi."""
    v = za["v_raw"][i0:i1].astype(np.float64).copy()
    t_us = za["t_us"][i0:i1].astype(np.int64)
    for rel, amp in a["transients"]:
        v[rel] += amp
    v[a["level_shift_from"]:] += a["level_shift"]

    if have_pkg:
        from radshield import config as cfgmod
        from radshield.layer1 import kalman_robust as KR
        cfg = cfgmod.load(str(mvp_root / "config"))
        params = KR.load_filter_params(cfg, ANCHOR_CHANNEL)
        res = KR.run_local_level(v, t_us, params, RESTART_GAP_SEC,
                                 huber=True, mode="full_covariance", cfg=cfg)
        x_level = res.arrays["x_level"]
        d_norm = res.arrays["d_norm"]
        residual = res.arrays["residual"]
        flags = res.arrays["flags"]
        source = "real_filter_synthetic_input"
    else:
        x_level, d_norm, residual, flags = simple_filter(v)
        source = "synthetic_fixture"

    restart = np.zeros(len(v), dtype=bool)
    fired = np.flatnonzero(np.abs(d_norm) > threshold_d)
    if len(fired) == 0:
        raise InputError("Enjekte edilen segmentte K1 hicbir olay uretmedi; "
                         "ANCHORS['sel_progressive'] genlikleri buyutulmeli.")
    # Enjekte edilen gecici sapmalar ile kalici kaymanin ardindaki SONUMLENEN
    # asim dizisi AYRI seylerdir. Boru hattini tetikleyen olay ucuncu gecici
    # sapmadir; sonrasindaki dizi "sinyal nominale donmedi" kanitidir.
    tr_idx = [r for r, _ in a["transients"]]
    main = tr_idx[-1]
    if main not in set(fired.tolist()):
        raise InputError("Enjekte edilen ucuncu sapma esigi asmadi; genlikler "
                         "ANCHORS['sel_progressive'] icinde buyutulmeli.")
    tail = [int(i) for i in fired if i > main]
    pre = float(np.median(x_level[max(0, tr_idx[0] - 120):tr_idx[0] - 3]))
    post = float(np.median(x_level[main + 60:main + 160]))
    amps = [abs(float(d_norm[i])) for i in tr_idx]

    pre_events = [
        k1_event_payload("K1-INJ-%06d" % (n + 1), ANCHOR_CHANNEL, r,
                         int(za["abs_index"][i0 + r]), iso_us(t_us[r]),
                         d_norm[r:r + 1], residual[r:r + 1], threshold_d, source,
                         1, v[r], x_level[r])
        for n, r in enumerate(tr_idx[:-1])
    ]
    ev_payload = k1_event_payload(
        "K1-INJ-%06d" % len(tr_idx), ANCHOR_CHANNEL, main,
        int(za["abs_index"][i0 + main]), iso_us(t_us[main]),
        d_norm[main:main + 1], residual[main:main + 1],
        threshold_d, source, 1, v[main], x_level[main])
    scripted = scripted_sel(ev_payload, amps, len(tail), post - pre)
    series = pack_series(ANCHOR_CHANNEL, t_us, v, x_level, d_norm, residual,
                         restart, flags, threshold_d, source, flag_names, "tam",
                         note="Gerçek gürültü tabanı; %d geçici sapma ve %.3f kalıcı kayma "
                              "ENJEKTE EDİLDİ. Filtre gerçek K1 filtresidir."
                              % (len(a["transients"]), a["level_shift"]))
    series["injection"] = {
        "transients": [{"i": r, "amp": amp} for r, amp in a["transients"]],
        "level_shift_from": a["level_shift_from"], "level_shift": a["level_shift"],
    }
    return series, scripted, ev_payload, main, pre_events


def simple_filter(v):
    """Yedek mod filtresi. GERCEK K1 DEGILDIR - source alani bunu soyler."""
    n = len(v)
    x = np.zeros(n); r = np.zeros(n); d = np.zeros(n)
    fl = np.zeros(n, dtype=np.uint16)
    x[0] = v[0]
    win = 64
    for i in range(1, n):
        pred = x[i - 1]
        res = v[i] - pred
        lo = max(0, i - win)
        s = np.median(np.abs(np.diff(v[lo:i + 1]))) * 1.4826 if i > 4 else 1e-6
        s = max(float(s), 1e-9)
        dn = res / s
        w = 1.0 if abs(dn) <= 1.345 else 1.345 / abs(dn)
        if abs(dn) > 6.4:
            fl[i] = (1 << 9) | (1 << 10)
        x[i] = pred + w * res
        r[i] = res
        d[i] = dn
    return x, r * 0 + r, d, fl


# ---------------------------------------------------------------------------
# SENTETIK YEDEK MOD
# ---------------------------------------------------------------------------
def build_synthetic(verbose=True):
    rng = np.random.default_rng(20260901)
    t0 = int(datetime(2009, 6, 21, 16, 40, 39, tzinfo=timezone.utc).timestamp() * 1e6)
    n = 700
    threshold_d = 6.4052
    out_series, out_scenarios = {}, {}
    plan = {
        "nominal": None,
        "seu_eps": ("spike", 224),
        "sel_progressive": ("sel", 300),
        "stuck_at": ("stuck", 200),
    }
    for scn_id, spec in plan.items():
        t_us = t0 + np.arange(n, dtype=np.int64) * 30_000_000
        series = {}
        for ci, c in enumerate(CHANNELS):
            base = 0.75 + 0.01 * ci
            v = base + rng.normal(0, 0.0025, n)
            if c == ANCHOR_CHANNEL and spec:
                kind, pos = spec
                if kind == "spike":
                    v[pos] -= 0.019
                elif kind == "sel":
                    v[pos] -= 0.052; v[pos + 120] -= 0.081; v[pos + 240] -= 0.124
                    v[pos + 245:] -= 0.043
                elif kind == "stuck":
                    v[pos:] = 0.0
            x, r, d, fl = simple_filter(v)
            series[c] = pack_series(c, t_us, v, x, d, r, np.zeros(n, bool), fl,
                                    threshold_d, "synthetic_fixture", default_flag_names,
                                    "tam", note="SENTETIK - gercek telemetri degil")
        # olay yuku
        if scn_id == "nominal":
            ev_payload, scripted = None, {"reject_reasons": []}
        else:
            zc = series[ANCHOR_CHANNEL]
            d = np.asarray(zc["d_norm"]); rr = np.asarray(zc["residual"])
            fired = np.flatnonzero(np.abs(d) > threshold_d)
            pos = int(fired[-1]) if len(fired) else spec[1]
            ev_payload = k1_event_payload(
                "K1-SYN-%06d" % pos, ANCHOR_CHANNEL, pos, pos, iso_us(t_us[pos]),
                d[pos:pos + 1], rr[pos:pos + 1], threshold_d, "synthetic_fixture",
                1, zc["v_raw"][pos], zc["x_level"][pos])
            if scn_id == "seu_eps":
                scripted = scripted_seu(ev_payload)
            elif scn_id == "sel_progressive":
                scripted = scripted_sel(ev_payload, [19.7, 30.3, 45.5], 11, -0.043)
            else:
                scripted = scripted_stuck(n - spec[1], 4.0)
        stream = {"focus_channel": ANCHOR_CHANNEL, "start_index": 0, "end_index": n,
                  "playback_sps": PLAYBACK_SPS, "view_window_samples": VIEW_WINDOW,
                  "mission_dt_note": "sentetik: sabit 30 s",
                  "t_start_iso": iso_us(t_us[0]), "t_end_iso": iso_us(t_us[-1]),
                  "on_exhaust": "hold_last_frame", "lead_in": spec[1] if spec else 0,
                  "event_index": spec[1] if spec else None}
        rel = spec[1] if spec else 0
        tl, post = build_timeline(ev_payload, scripted, stream,
                                  at_ms_of(rel, PLAYBACK_SPS))
        out_series[scn_id] = series
        out_scenarios[scn_id] = {
            "id": scn_id, "title": SCENARIO_META[scn_id]["title"],
            "blurb": SCENARIO_META[scn_id]["blurb"],
            "duration_ms": int(n / PLAYBACK_SPS * 1000),
            "layer1_source": "synthetic_fixture",
            "layer_caveats": {"layer1": "sentetik veri"},
            "provenance": {"layer1": "synthetic", "layer2_4": "scripted",
                           "anchor_reason": "gercek veri yok - sentetik yedek mod"},
            "stream": stream, "timeline": tl, "post_approval": post,
            "post_reject": post_reject_events(report_id_of(tl)) if post else [],
        }
        if verbose:
            print("  %-16s SENTETIK %4d ornek" % (scn_id, n))
    return out_series, out_scenarios, threshold_d, {}, False


# ---------------------------------------------------------------------------
SCENARIO_META = {
    "nominal": {"title": "Nominal — filtre sessiz",
                "blurb": "Anomali yok. Yanlış alarm üretilmediği durum."},
    "seu_eps": {"title": "Tek örneklik sapma — izole olay",
                "blurb": "Ana senaryo. Tek olay, temiz sınıflandırma, dört adımlı kurtarma."},
    "sel_progressive": {"title": "İlerleyen olay — kalıcı kayma",
                        "blurb": "Genliği artan ardışık olaylar; enjekte edilmiş segment."},
    "stuck_at": {"title": "Sinyal ölü — rezidüel sıfır",
                 "blurb": "Eşik tabanlı yöntemin kör noktası. K1 olay üretmiyor."},
}


def build_manifest(threshold_d, prov0, mode, n_tests):
    real = mode == "real"
    return {
        "mission": "ESA-Mission1",
        "channel_group": "Group 8",
        "channels": CHANNELS,
        "scenarios": ["nominal", "seu_eps", "sel_progressive", "stuck_at"],
        "default_scenario": "seu_eps",
        "unit_label": "normalize (birimsiz)",
        "subsystem_label": "subsystem_5",
        "threshold_d": threshold_d,
        "data_mode": mode,
        "layer_status": {
            "layer1": {
                "mode": "replay_real" if real else "scripted",
                "label": "Gerçek telemetri — Katman 1 çıktısı" if real else "Sentetik yedek veri",
                "title": "KATMAN 1", "name": "Sinyal Filtreleme",
                "description": "Ham telemetriyi dt-uyarlamalı robust Kalman (Huber) ile "
                               "süzer ve normalize innovation eşiği aşıldığında olay üretir. "
                               "Filtre kestirimi gecikmesizdir: aykırı örnek bastırılır, "
                               "seviye kaymaz.",
            },
            "layer2": {
                "mode": "scripted", "label": "Senaryo",
                "title": "KATMAN 2", "name": "Anomali Sınıflandırma",
                "description": "Katman 1 olayının özniteliklerinden anomali sınıfını ve "
                               "gerekçesini üretir. Henüz üretimde değil; bu demoda senaryodan "
                               "okunur.",
            },
            "layer3": {
                "mode": "scripted", "label": "Senaryo",
                "title": "KATMAN 3", "name": "Kaynaklı Erişim (RAG)",
                "description": "Sınıflandırmayı standart dokümanlarındaki ilgili bölümlerle "
                               "eşler ve sayfa düzeyinde kaynak verir. Alıntılar parafrazdır.",
            },
            "layer4": {
                "mode": "scripted", "label": "Senaryo",
                "title": "KATMAN 4", "name": "Eylem Raporu",
                "description": "Tanı, gerekçe, kaynak ve numaralı kurtarma adımlarını tek bir "
                               "imzalanabilir rapora çevirir. Hiçbir komut operatör onayı "
                               "olmadan gönderilmez.",
            },
        },
        "honesty": [
            {"key": "layer1", "kind": "measured",
             "claim": "Katman 1 gerçek: ESA-ADB Mission1 Group 8 telemetrisi, çalışan Huber-"
                      "Kalman implementasyonu." if real else
                      "Katman 1 bu kurulumda SENTETİK: gerçek export dosyaları bulunamadı.",
             "source": ("k1_events_test.jsonl · run_id %s · %s"
                        % (prov0.get("run_id", "—"), prov0.get("spec_version", "—")))
                       if real else "scripts/build_fixtures.py --synthetic"},
            {"key": "tests", "kind": "measured",
             "claim": "Katman 1 test paketi: %d test, tamamı geçiyor." % n_tests,
             "source": "rad-shield-mvp · pytest -q · 01.09.2026"} if n_tests else None,
            {"key": "layer234", "kind": "scenario",
             "claim": "Katman 2, 3 ve 4 tanımlı senaryodan oynatılır; hedef mimarinin "
                      "davranışını gösterir, çalışan implementasyon değildir.",
             "source": "public/data/scenarios/*.json"},
            {"key": "latency", "kind": "target",
             "claim": "Uçtan uca süre senaryo gecikmelerinin toplamıdır — hedef değer, "
                      "ölçüm değil.",
             "source": "senaryo latency_ms alanları"},
            {"key": "sel", "kind": "scenario",
             "claim": "İlerleyen olay (SEL) imzası gerçek test bölümünde aranmış ve "
                      "bulunamamıştır; o senaryoda sinyale kasıtlı enjeksiyon yapılır, "
                      "filtre gerçek filtredir.",
             "source": "ANCHORS['sel_progressive']"},
            {"key": "freeze", "kind": "target",
             "claim": "Donma dedektörü Katman 1'de kapalı (AÇIK-10). Sinyal ölü senaryosunda "
                      "K1 olay üretmez; bu hedef yetenektir.",
             "source": "K1-SPEC-v1.7 — T_freeze = null"},
            {"key": "network", "kind": "measured",
             "claim": "Uygulama hiçbir dış ağ isteği yapmaz; tüm veri, font ve kütüphane "
                      "sayfanın içine gömülüdür.",
             "source": "performance.getEntriesByType('resource') — üst şeritte canlı sayılır"},
            {"key": "next", "kind": "target",
             "claim": "Bir sonraki kilometre taşı: Katman 2 entegrasyonu. Bağlantı noktası "
                      "tek dosyada (src/engine/store.ts) ve manifest'te tek satır.",
             "source": "manifest.layer_status.layer2.mode"},
        ],
        "keymap": [
            {"key": "Space", "action": "duraklat / devam"},
            {"key": "R", "action": "başa sar"},
            {"key": "1–4", "action": "senaryo seç (yalnızca duraklatılmışken)"},
            {"key": "← →", "action": "kanal değiştir"},
            {"key": "A", "action": "eylem dizisini onayla (rapor açıkken)"},
            {"key": "X", "action": "reddet (rapor açıkken)"},
            {"key": "?", "action": "bu demoda ne gerçek?"},
            {"key": "F", "action": "tam ekran"},
        ],
    }


def write_all(out_dir: Path, bundle_dir: Path, manifest, series, scenarios):
    (out_dir / "series").mkdir(parents=True, exist_ok=True)
    (out_dir / "scenarios").mkdir(parents=True, exist_ok=True)
    dump = lambda p, o: p.write_text(json.dumps(o, ensure_ascii=False), encoding="utf-8")
    dump(out_dir / "manifest.json", manifest)
    for scn, chans in series.items():
        d = out_dir / "series" / scn
        d.mkdir(parents=True, exist_ok=True)
        for c, s in chans.items():
            if s is not None:
                dump(d / ("%s.json" % c), s)
    for scn, s in scenarios.items():
        dump(out_dir / "scenarios" / ("%s.json" % scn), s)

    bundle_dir.mkdir(parents=True, exist_ok=True)
    bundle = {"manifest": manifest, "series": series, "scenarios": scenarios}
    dump(bundle_dir / "bundle.json", bundle)
    (bundle_dir / "index.ts").write_text(
        "// URETILMIS DOSYA - elle duzenleme. Kaynak: scripts/build_fixtures.py\n"
        "// Veri build'e gomulur; file:// altinda fetch gerekmez (K-1 / K-4).\n"
        "import bundle from './bundle.json'\n"
        "import type { Manifest, Scenario, SeriesFile } from '../types/schema'\n\n"
        "export const manifest = bundle.manifest as unknown as Manifest\n"
        "export const scenarios = bundle.scenarios as unknown as Record<string, Scenario>\n"
        "export const series = bundle.series as unknown as "
        "Record<string, Record<string, SeriesFile | null>>\n",
        encoding="utf-8")
    return bundle_dir / "bundle.json"


def main():
    ap = argparse.ArgumentParser(description="RAD-SHIELD konsol fixture ureticisi")
    ap.add_argument("--mvp-root", default="../rad-shield-mvp",
                    help="Katman 1 deposunun koku (exports/k2 burada aranir)")
    ap.add_argument("--out", default=str(ROOT / "public" / "data"))
    ap.add_argument("--bundle-out", default=str(ROOT / "src" / "data"))
    ap.add_argument("--synthetic", action="store_true",
                    help="Gercek veriyi hic arama; sentetik fixture uret")
    ap.add_argument("--n-tests", type=int, default=0,
                    help="Dogrulanmis Katman 1 test sayisi. VERILMEZSE durustluk "
                         "panelinde test satiri HIC GORUNMEZ (dogrulanmamis sayi yazilmaz).")
    a = ap.parse_args()

    mode = "synthetic"
    if a.synthetic:
        print("SENTETIK MOD - gercek telemetri kullanilmiyor.")
        series, scenarios, thr, prov0, _ = build_synthetic()
    else:
        try:
            print("Gercek Katman 1 paketi okunuyor: %s" % a.mvp_root)
            series, scenarios, thr, prov0, have = build_real(Path(a.mvp_root).resolve())
            mode = "real"
            if not have:
                print("  UYARI: radshield paketi import edilemedi; enjekte senaryoda "
                      "yedek filtre kullanildi.")
        except InputError as exc:
            print("\nHATA: %s\n" % exc, file=sys.stderr)
            print("Sentetik moda dusuluyor.\n", file=sys.stderr)
            series, scenarios, thr, prov0, _ = build_synthetic()

    manifest = build_manifest(thr, prov0, mode, a.n_tests)
    manifest["honesty"] = [h for h in manifest["honesty"] if h]
    p = write_all(Path(a.out), Path(a.bundle_out), manifest, series, scenarios)
    size = p.stat().st_size / 1024
    print("\nYazildi: %s (%.0f KB) + %s" % (p, size, a.out))
    print("Mod: %s · esik d = %.4f" % (mode, thr))


if __name__ == "__main__":
    main()
