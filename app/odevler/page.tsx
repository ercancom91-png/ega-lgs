"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import OgrenciSoru from "@/components/OgrenciSoru";
import SoruOnizleme from "@/components/SoruOnizleme";
import { modalAc } from "@/lib/modal";
import { goreceliZaman, ogrenciIstek, tarihSaat } from "@/lib/ogretmenApi";
import {
  ODEV_TURLERI,
  cevapBosMu,
  type OdevIncelemeSatiri,
  type OdevSoru,
  type OdevTuru,
  type OgrenciOdevKaydi,
} from "@/lib/ogretmenTipleri";
import {
  OTURUM_OLAY,
  aktifOturumAl,
  type KullaniciOturumu,
} from "@/lib/supabase";

interface SonucVerisi {
  atamaId: string;
  baslik: string;
  toplam: number;
  dogru: number;
  yanlis: number;
  bos: number;
  puan: number;
  gonderimTarihi: string;
  inceleme: OdevIncelemeSatiri[];
  otomatik?: boolean;
  tur?: OdevTuru;
}

type Gorunum = "liste" | "coz" | "sonuc";
type Sekme = "bekleyen" | "tamamlanan";

function sureMetni(sn: number): string {
  const dk = Math.floor(Math.max(0, sn) / 60);
  const sn2 = Math.max(0, sn) % 60;
  return `${String(dk).padStart(2, "0")}:${String(sn2).padStart(2, "0")}`;
}

function turPillSinifi(tur: OdevTuru): string {
  if (tur === "deneme") return "pill acc";
  if (tur === "etkinlik") return "pill blue";
  if (tur === "calisma") return "pill green";
  return "pill";
}

export default function OdevlerSayfasi() {
  const [oturum, setOturum] = useState<KullaniciOturumu | null>(null);
  const [oturumHazir, setOturumHazir] = useState(false);

  const [atamalar, setAtamalar] = useState<OgrenciOdevKaydi[]>([]);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [sekme, setSekme] = useState<Sekme>("bekleyen");

  const [katilimKodu, setKatilimKodu] = useState("");
  const [katiliyor, setKatiliyor] = useState(false);
  const [katilimMesaj, setKatilimMesaj] = useState<{
    tur: "ok" | "hata";
    yazi: string;
  } | null>(null);

  const [gorunum, setGorunum] = useState<Gorunum>("liste");
  const [aktifAtama, setAktifAtama] = useState<OgrenciOdevKaydi | null>(null);
  const [cevaplar, setCevaplar] = useState<Record<string, unknown>>({});
  const [soruIndex, setSoruIndex] = useState(0);
  const [onayAcik, setOnayAcik] = useState(false);
  const [cikisOnay, setCikisOnay] = useState(false);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [gonderHata, setGonderHata] = useState<string | null>(null);
  const [sonuc, setSonuc] = useState<SonucVerisi | null>(null);
  const [kalanSaniye, setKalanSaniye] = useState<number | null>(null);

  const bitisRef = useRef<number | null>(null);
  const gonderiliyorRef = useRef(false);
  const gonderRef = useRef<(otomatik?: boolean) => void>(() => {});

  /* ---------------- oturum takibi ---------------- */
  useEffect(() => {
    const oku = () => setOturum(aktifOturumAl());
    oku();
    setOturumHazir(true);
    window.addEventListener(OTURUM_OLAY, oku);
    window.addEventListener("storage", oku);
    return () => {
      window.removeEventListener(OTURUM_OLAY, oku);
      window.removeEventListener("storage", oku);
    };
  }, []);

  /* ---------------- ödevleri yükle ---------------- */
  const yukle = useCallback(async (sessiz = false) => {
    if (!sessiz) setYukleniyor(true);
    setHata(null);
    const yanit = await ogrenciIstek("/odevler");
    if (!yanit.ok) {
      setHata(yanit.mesaj || "Ödevler yüklenemedi.");
      if (!sessiz) setAtamalar([]);
    } else {
      setAtamalar((yanit.atamalar as OgrenciOdevKaydi[]) || []);
    }
    if (!sessiz) setYukleniyor(false);
  }, []);

  useEffect(() => {
    if (oturum) {
      void yukle();
    } else {
      setAtamalar([]);
      setHata(null);
      setYukleniyor(false);
      setGorunum("liste");
      setAktifAtama(null);
      setSonuc(null);
    }
  }, [oturum, yukle]);

  /* ---------------- sınıfa katıl ---------------- */
  const sinifaKatil = async (e: React.FormEvent) => {
    e.preventDefault();
    const kod = katilimKodu.trim().toUpperCase();
    if (!kod) {
      setKatilimMesaj({ tur: "hata", yazi: "Katılım kodunu yazın." });
      return;
    }
    setKatiliyor(true);
    setKatilimMesaj(null);
    const yanit = await ogrenciIstek("/sinif/katil", {
      method: "POST",
      body: { kod },
    });
    setKatiliyor(false);
    if (!yanit.ok) {
      setKatilimMesaj({
        tur: "hata",
        yazi: yanit.mesaj || "Sınıfa katılınamadı.",
      });
      return;
    }
    setKatilimMesaj({
      tur: "ok",
      yazi: yanit.mesaj || "Sınıfa katıldınız.",
    });
    setKatilimKodu("");
    void yukle(true);
  };

  /* ---------------- çözme akışı ---------------- */
  const cozmeyeBasla = (a: OgrenciOdevKaydi) => {
    setAktifAtama(a);
    setCevaplar({});
    setSoruIndex(0);
    setSonuc(null);
    setGonderHata(null);
    setOnayAcik(false);
    setCikisOnay(false);
    setGorunum("coz");
    setSekme("bekleyen");
    if (a.sureDk > 0) {
      const bitis = Date.now() + a.sureDk * 60000;
      bitisRef.current = bitis;
      setKalanSaniye(a.sureDk * 60);
    } else {
      bitisRef.current = null;
      setKalanSaniye(null);
    }
    window.scrollTo({ top: 0 });
  };

  const odeviGonder = useCallback(
    async (otomatik: boolean) => {
      if (!aktifAtama || gonderiliyorRef.current) return;
      const sorular = aktifAtama.sorular || [];
      if (sorular.length === 0) {
        setGonderHata("Bu ödevde soru bulunmuyor.");
        return;
      }
      gonderiliyorRef.current = true;
      setGonderiliyor(true);
      setGonderHata(null);
      setOnayAcik(false);
      const yanit = await ogrenciIstek("/odevler/gonder", {
        method: "POST",
        body: { atamaId: aktifAtama.atamaId, cevaplar },
      });
      gonderiliyorRef.current = false;
      setGonderiliyor(false);
      if (!yanit.ok || !yanit.sonuc) {
        setGonderHata(yanit.mesaj || "Ödev gönderilemedi. Lütfen tekrar dene.");
        return;
      }
      const s = yanit.sonuc as SonucVerisi;
      bitisRef.current = null;
      setKalanSaniye(null);
      setSonuc({ ...s, otomatik, tur: aktifAtama.tur });
      setGorunum("sonuc");
      setAktifAtama(null);
      setCevaplar({});
      window.scrollTo({ top: 0 });
      void yukle(true);
    },
    [aktifAtama, cevaplar, yukle]
  );

  gonderRef.current = (otomatik = false) => {
    if (otomatik) void odeviGonder(true);
    else setOnayAcik(true);
  };

  // Süreli ödevlerde geri sayım; süre bitince otomatik gönder
  useEffect(() => {
    if (gorunum !== "coz" || !bitisRef.current) return;
    const zamanlayici = window.setInterval(() => {
      const bitis = bitisRef.current;
      if (!bitis) return;
      const kalan = Math.max(0, Math.ceil((bitis - Date.now()) / 1000));
      setKalanSaniye(kalan);
      if (kalan <= 0) {
        window.clearInterval(zamanlayici);
        gonderRef.current(true);
      }
    }, 500);
    return () => window.clearInterval(zamanlayici);
  }, [gorunum]);

  const listeyeDon = () => {
    bitisRef.current = null;
    setKalanSaniye(null);
    setGorunum("liste");
    setAktifAtama(null);
    setSonuc(null);
    setCevaplar({});
    setOnayAcik(false);
    setCikisOnay(false);
    setGonderHata(null);
    window.scrollTo({ top: 0 });
  };

  const incele = (a: OgrenciOdevKaydi) => {
    setSonuc({
      atamaId: a.atamaId,
      baslik: a.baslik,
      toplam: a.soruSayisi,
      dogru: a.dogru ?? 0,
      yanlis: a.yanlis ?? 0,
      bos: a.bos ?? 0,
      puan: a.puan ?? 0,
      gonderimTarihi: a.gonderimTarihi || "",
      inceleme: a.inceleme || [],
      tur: a.tur,
    });
    setGorunum("sonuc");
    window.scrollTo({ top: 0 });
  };

  const bekleyenler = useMemo(
    () => atamalar.filter((a) => a.durum === "atanmis"),
    [atamalar]
  );
  const tamamlananlar = useMemo(
    () => atamalar.filter((a) => a.durum === "tamamlandi"),
    [atamalar]
  );
  const gosterilen = sekme === "bekleyen" ? bekleyenler : tamamlananlar;

  /* ============================ GİRİŞ YAPILMAMIŞ ============================ */
  if (!oturumHazir) {
    return (
      <div className="odev-sayfa">
        <div className="panel panel-pad">
          <p className="muted">Yükleniyor…</p>
        </div>
      </div>
    );
  }

  if (!oturum) {
    return (
      <div className="odev-sayfa">
        <section className="ogt-baslik-alan">
          <div>
            <span className="eyebrow">ÖĞRENCİ · ÖDEV & SINAVLARIM</span>
            <h1 className="h-sec ogt-h1">Ödevlerim</h1>
            <p className="lead">
              Öğretmeninin sana atadığı ödev, etkinlik, çalışma kağıdı ve deneme
              sınavlarını buradan çöz; puanını ve çözümlerini hemen gör.
            </p>
          </div>
        </section>
        <div className="panel panel-pad odev-giris-uyari">
          <b>Ödevlerini görmek için öğrenci hesabınla giriş yapmalısın.</b>
          <p>
            EGA öğrenci hesabınla giriş yaptığında öğretmenlerinin atadığı tüm
            ödevler bu sayfada listelenir. Öğretmen hesabıyla öğrenci girişi
            yapılamaz; öğretmenler{" "}
            <Link href="/ogretmen/giris/" className="ogt-metin-link">
              Öğretmen Paneli
            </Link>{" "}
            girişini kullanır.
          </p>
          <div className="row wrap">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => modalAc("giris")}
            >
              🔐 Giriş Yap
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => modalAc("kayit")}
            >
              Ücretsiz Kayıt Ol →
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ================================ ÇÖZME EKRANI ================================ */
  if (gorunum === "coz" && aktifAtama) {
    const sorular = aktifAtama.sorular || [];
    const toplam = sorular.length;
    const guvenliIndex = Math.min(Math.max(0, soruIndex), Math.max(0, toplam - 1));
    const aktifSoru = sorular[guvenliIndex];

    if (!aktifSoru) {
      return (
        <div className="odev-sayfa">
          <div className="auth-mesaj hata">
            Bu ödevde soru bulunmuyor. Lütfen öğretmenine bildir.
          </div>
          <button type="button" className="btn btn-primary" onClick={listeyeDon}>
            ← Ödevlerime dön
          </button>
        </div>
      );
    }

    const cevaplanan = sorular.filter(
      (s) => !cevapBosMu(s as unknown as OdevSoru, cevaplar[s.id])
    ).length;
    const bosKalan = toplam - cevaplanan;
    const yuzde = toplam > 0 ? Math.round((cevaplanan / toplam) * 100) : 0;
    const cevapliMi = (id: string) =>
      !cevapBosMu(aktifSoru, cevaplar[id]);

    return (
      <div className="odev-sayfa odev-runner">
        <div className="panel panel-pad odev-runner-ust">
          <div className="between wrap" style={{ alignItems: "flex-start" }}>
            <div style={{ flex: "1 1 320px" }}>
              <button
                type="button"
                className="odev-geri-btn"
                onClick={() => {
                  if (cevaplanan > 0) setCikisOnay(true);
                  else listeyeDon();
                }}
              >
                ← Listeye dön
              </button>
              <h1 className="odev-runner-baslik">{aktifAtama.baslik}</h1>
              <div className="row wrap" style={{ gap: 8, marginTop: 8 }}>
                <span className="pill acc">
                  {ODEV_TURLERI[aktifAtama.tur] || "Ödev"}
                </span>
                {aktifAtama.ders && (
                  <span className="pill ink">{aktifAtama.ders}</span>
                )}
                <span className="pill">👩‍🏫 {aktifAtama.ogretmenAd}</span>
                {aktifAtama.sinifAd && (
                  <span className="pill blue">{aktifAtama.sinifAd}</span>
                )}
              </div>
            </div>
            {kalanSaniye !== null && (
              <div
                className={`odev-zaman ${kalanSaniye <= 60 ? "warn" : ""}`}
                title="Kalan süre"
                role="timer"
                aria-live="off"
              >
                <span>⏱ Kalan süre</span>
                <b>{sureMetni(kalanSaniye)}</b>
              </div>
            )}
          </div>

          {aktifAtama.aciklama && (
            <p className="small muted" style={{ marginTop: 12 }}>
              {aktifAtama.aciklama}
            </p>
          )}

          <div className="odev-ilerleme">
            <div className="between small">
              <span>
                Cevaplanan: <b>{cevaplanan}</b> / {toplam}
              </span>
              <span>%{yuzde}</span>
            </div>
            <div className="bar">
              <i style={{ width: `${yuzde}%` }} />
            </div>
          </div>
        </div>

        {gonderHata && (
          <div className="auth-mesaj hata" role="alert">
            {gonderHata}
          </div>
        )}

        <div className="odev-runner-grid">
          <div className="odev-runner-soru">
            <OgrenciSoru
              key={aktifSoru.id}
              soru={aktifSoru}
              sira={guvenliIndex + 1}
              cevap={cevaplar[aktifSoru.id]}
              onCevap={(c) =>
                setCevaplar((onceki) => ({ ...onceki, [aktifSoru.id]: c }))
              }
            />

            <div className="odev-runner-nav">
              <button
                type="button"
                className="btn"
                onClick={() => setSoruIndex((i) => Math.max(0, i - 1))}
                disabled={guvenliIndex === 0}
              >
                ← Önceki Soru
              </button>
              {guvenliIndex < toplam - 1 ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    setSoruIndex((i) => Math.min(toplam - 1, i + 1))
                  }
                >
                  Sonraki Soru →
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setOnayAcik(true)}
                  disabled={gonderiliyor}
                >
                  {gonderiliyor ? "Gönderiliyor…" : "✓ Ödevi Bitir ve Gönder"}
                </button>
              )}
            </div>
          </div>

          <aside className="panel panel-pad odev-runner-yan">
            <h3 className="ogt-alt-baslik">Soru Haritası</h3>
            <div className="odev-soru-no-grid" role="group" aria-label="Sorular arasında geç">
              {sorular.map((s, i) => {
                const cevapli = cevapliMi(s.id);
                const aktif = i === guvenliIndex;
                return (
                  <button
                    key={s.id}
                    type="button"
                    className={`odev-soru-no ${aktif ? "aktif" : ""} ${
                      cevapli ? "cevapli" : ""
                    }`}
                    onClick={() => setSoruIndex(i)}
                    aria-current={aktif ? "step" : undefined}
                    aria-label={`Soru ${i + 1}${cevapli ? " (cevaplandı)" : " (boş)"}`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <div className="odev-harita-aciklama small muted">
              <span>
                <i className="nokta cevapli" /> Cevaplanan
              </span>
              <span>
                <i className="nokta" /> Boş
              </span>
              <span>
                <i className="nokta aktif" /> Şu anki soru
              </span>
            </div>
            <button
              type="button"
              className="btn btn-primary odev-bitir-btn"
              onClick={() => setOnayAcik(true)}
              disabled={gonderiliyor}
            >
              {gonderiliyor ? "Gönderiliyor…" : "✓ Ödevi Bitir ve Gönder"}
            </button>
            <p className="small muted" style={{ marginTop: 10 }}>
              Gönderdikten sonra cevaplarını değiştiremezsin. Puanın ve çözümler
              hemen görünür.
            </p>
          </aside>
        </div>

        {/* Gönderim onayı */}
        {onayAcik && (
          <div
            className="modal-bg"
            role="dialog"
            aria-modal="true"
            aria-label="Ödevi gönder"
            onClick={(e) => {
              if (e.target === e.currentTarget && !gonderiliyor) setOnayAcik(false);
            }}
          >
            <div className="modal">
              <p className="eyebrow ink">ÖDEVİ GÖNDER</p>
              <h3 style={{ marginTop: 10 }}>Ödevi göndermek istediğine emin misin?</h3>
              <p>
                {toplam} sorudan <b>{cevaplanan}</b> tanesini cevapladın.
                {bosKalan > 0 ? (
                  <>
                    {" "}
                    <b style={{ color: "var(--amber)" }}>
                      {bosKalan} soru boş kalacak.
                    </b>
                  </>
                ) : (
                  " Tüm soruları cevapladın. 🎉"
                )}{" "}
                Gönderdikten sonra cevaplarını değiştiremezsin.
              </p>
              <div className="row wrap" style={{ justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => setOnayAcik(false)}
                  disabled={gonderiliyor}
                >
                  Vazgeç
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void odeviGonder(false)}
                  disabled={gonderiliyor}
                >
                  {gonderiliyor ? "Gönderiliyor…" : "Evet, Gönder ✓"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Çıkış onayı */}
        {cikisOnay && (
          <div
            className="modal-bg"
            role="dialog"
            aria-modal="true"
            aria-label="Çözümden çık"
            onClick={(e) => {
              if (e.target === e.currentTarget) setCikisOnay(false);
            }}
          >
            <div className="modal">
              <p className="eyebrow ink">ÇÖZÜMDEN ÇIK</p>
              <h3 style={{ marginTop: 10 }}>Çıkmak istediğine emin misin?</h3>
              <p>
                İşaretlediğin cevaplar kaydedilmeyecek. Ödevi daha sonra baştan
                çözebilirsin.
              </p>
              <div className="row wrap" style={{ justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => setCikisOnay(false)}
                >
                  Vazgeç
                </button>
                <button type="button" className="btn btn-red" onClick={listeyeDon}>
                  Çık
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ============================== SONUÇ / İNCELEME ============================== */
  if (gorunum === "sonuc" && sonuc) {
    const basariMesaji =
      sonuc.puan >= 85
        ? "Harika! Konuya hâkim olduğunu gösterdin."
        : sonuc.puan >= 60
          ? "İyi iş! Yanlışlarını inceleyerek eksiklerini kapatabilirsin."
          : "Sorun değil; aşağıdaki çözümleri inceleyip konuyu tekrar etmeyi dene.";
    return (
      <div className="odev-sayfa odev-sonuc-sayfa">
        <div style={{ marginBottom: 16 }}>
          <button type="button" className="btn btn-sm ghost" onClick={listeyeDon}>
            ← Ödevlerime dön
          </button>
        </div>

        <section
          className={`panel panel-pad odev-sonuc-kart ${
            sonuc.puan >= 85 ? "cok-iyi" : sonuc.puan >= 60 ? "iyi" : "gelistir"
          }`}
        >
          <div className="odev-sonuc-ust">
            <div style={{ flex: "1 1 320px" }}>
              <span className="eyebrow">
                {sonuc.otomatik
                  ? "SÜRE DOLDU · OTOMATİK GÖNDERİLDİ"
                  : "ÖDEV SONUCU"}
              </span>
              <h1 className="h-sec ogt-h1" style={{ marginTop: 12 }}>
                {sonuc.baslik}
              </h1>
              <p className="lead">{basariMesaji}</p>
              <p className="small muted" style={{ marginTop: 8 }}>
                Gönderim: {tarihSaat(sonuc.gonderimTarihi)}
                {sonuc.tur ? ` · ${ODEV_TURLERI[sonuc.tur]}` : ""}
              </p>
            </div>
            <div className="odev-sonuc-puan" aria-label={`Puan: 100 üzerinden ${sonuc.puan}`}>
              <b>{sonuc.puan}</b>
              <span>/ 100 puan</span>
            </div>
          </div>

          <div className="odev-sonuc-sayilar">
            <div>
              <b>{sonuc.toplam}</b>
              <span>Soru</span>
            </div>
            <div className="dogru">
              <b>{sonuc.dogru}</b>
              <span>Doğru</span>
            </div>
            <div className="yanlis">
              <b>{sonuc.yanlis}</b>
              <span>Yanlış</span>
            </div>
            <div>
              <b>{sonuc.bos}</b>
              <span>Boş</span>
            </div>
          </div>
        </section>

        <div className="between wrap" style={{ margin: "26px 0 14px" }}>
          <div>
            <p className="eyebrow ink">CEVAPLARIN VE ÇÖZÜMLER</p>
            <h2 className="ogt-panel-baslik" style={{ marginTop: 8 }}>
              Soru soru inceleme
            </h2>
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            <span className="pill green">{sonuc.dogru} doğru</span>
            <span className="pill red">{sonuc.yanlis} yanlış</span>
            <span className="pill">{sonuc.bos} boş</span>
          </div>
        </div>

        {sonuc.inceleme.length === 0 ? (
          <div className="panel panel-pad">
            <p className="small muted">Bu ödev için inceleme verisi bulunamadı.</p>
          </div>
        ) : (
          <div className="odev-inceleme-liste">
            {sonuc.inceleme.map((satir, i) => (
              <SoruOnizleme
                key={`${satir.soru.id}-${i}`}
                soru={satir.soru}
                sira={i + 1}
                dogruGoster
                ogrenciCevabi={satir.cevap}
                durum={satir.bosMu ? "bos" : satir.dogruMu ? "dogru" : "yanlis"}
              />
            ))}
          </div>
        )}

        <div className="row wrap" style={{ marginTop: 22 }}>
          <button type="button" className="btn btn-primary" onClick={listeyeDon}>
            ← Ödevlerime dön
          </button>
          <Link href="/banka/" className="btn">
            Test Çözmeye Devam Et →
          </Link>
        </div>
      </div>
    );
  }

  /* =================================== LİSTE =================================== */
  return (
    <div className="odev-sayfa">
      <section className="ogt-baslik-alan">
        <div>
          <span className="eyebrow">ÖĞRENCİ · ÖDEV & SINAVLARIM</span>
          <h1 className="h-sec ogt-h1">Ödevlerim</h1>
          <p className="lead">
            Öğretmenlerinin sana atadığı ödev, etkinlik, çalışma kağıdı ve deneme
            sınavları burada. Çöz, gönder; puanını ve çözümleri hemen gör.
          </p>
        </div>
        <div className="row wrap">
          <button
            type="button"
            className="btn ghost btn-sm"
            onClick={() => void yukle()}
            disabled={yukleniyor}
          >
            {yukleniyor ? "Yenileniyor…" : "↻ Yenile"}
          </button>
        </div>
      </section>

      <section className="panel panel-pad" style={{ marginBottom: 22 }}>
        <div className="odev-katilim">
          <div>
            <p className="eyebrow ink">SINIFINA KATIL</p>
            <h2 className="ogt-panel-baslik">Katılım kodun var mı?</h2>
            <p className="small muted" style={{ marginTop: 4 }}>
              Öğretmeninin verdiği 6 haneli kodu gir; sınıfa katıl, sana atanan
              yeni ödevler otomatik listelensin.
            </p>
          </div>
          <form onSubmit={sinifaKatil} className="odev-katilim-form" noValidate>
            <div className="form-alan">
              <label htmlFor="katilim-kodu">Katılım kodu</label>
              <input
                id="katilim-kodu"
                type="text"
                value={katilimKodu}
                onChange={(e) => setKatilimKodu(e.target.value.toUpperCase())}
                placeholder="Örn. ABC123"
                maxLength={12}
                autoComplete="off"
                className="odev-kod-input"
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={katiliyor}
            >
              {katiliyor ? "Katılınıyor…" : "Sınıfa katıl →"}
            </button>
          </form>
        </div>
        {katilimMesaj && (
          <div
            className={`auth-mesaj ${katilimMesaj.tur}`}
            style={{ marginBottom: 0, marginTop: 14 }}
            role="status"
          >
            {katilimMesaj.yazi}
          </div>
        )}
      </section>

      {hata && (
        <div className="auth-mesaj hata" role="alert">
          {hata}
          {!aktifOturumAl()?.accessToken && (
            <>
              {" "}
              <button
                type="button"
                className="ogt-link-btn"
                onClick={() => modalAc("giris")}
              >
                Yeniden giriş yap
              </button>
            </>
          )}
        </div>
      )}

      <div className="chips" role="tablist" aria-label="Ödev durumu" style={{ marginBottom: 18 }}>
        <button
          type="button"
          role="tab"
          aria-selected={sekme === "bekleyen"}
          className={`chip ${sekme === "bekleyen" ? "on" : ""}`}
          onClick={() => setSekme("bekleyen")}
        >
          📝 Bekleyenler ({bekleyenler.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={sekme === "tamamlanan"}
          className={`chip ${sekme === "tamamlanan" ? "on" : ""}`}
          onClick={() => setSekme("tamamlanan")}
        >
          ✅ Tamamlananlar ({tamamlananlar.length})
        </button>
      </div>

      {yukleniyor && atamalar.length === 0 ? (
        <div className="panel panel-pad">
          <p className="muted">Ödevler yükleniyor…</p>
        </div>
      ) : gosterilen.length === 0 ? (
        <div className="panel panel-pad ogt-bos buyuk">
          {sekme === "bekleyen" ? (
            <>
              <b>Şu an bekleyen ödevin yok. 🎉</b>
              <p>
                Öğretmenin yeni bir ödev, etkinlik veya deneme sınavı atadığında
                burada görünecek. Katılım kodun varsa yukarıdaki alandan sınıfına
                katılabilirsin.
              </p>
              <Link href="/banka/" className="btn btn-primary">
                Bu arada test çöz →
              </Link>
            </>
          ) : (
            <>
              <b>Henüz tamamlanan ödevin yok.</b>
              <p>
                Bekleyen bir ödevi çözüp gönderdiğinde puanın, doğru–yanlış
                sayıların ve soru çözümleri burada saklanır.
              </p>
              {bekleyenler.length > 0 && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setSekme("bekleyen")}
                >
                  Bekleyen ödevlere git →
                </button>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="odev-kart-grid">
          {gosterilen.map((a) => (
            <article key={a.atamaId} className="panel panel-pad odev-kart">
              <div className="odev-kart-ust">
                <div className="row wrap" style={{ gap: 8 }}>
                  <span className={turPillSinifi(a.tur)}>
                    {ODEV_TURLERI[a.tur] || "Ödev"}
                  </span>
                  {a.ders && <span className="pill ink">{a.ders}</span>}
                </div>
                {a.durum === "tamamlandi" ? (
                  <span className="pill green">{a.puan ?? 0} P</span>
                ) : (
                  <span className="pill acc">Yeni</span>
                )}
              </div>

              <h2 className="odev-kart-baslik">{a.baslik}</h2>
              {a.aciklama && <p className="odev-kart-aciklama">{a.aciklama}</p>}

              <p className="odev-kart-ogretmen">
                👩‍🏫 {a.ogretmenAd}
                {a.sinifAd ? ` · ${a.sinifAd}` : ""}
              </p>

              <div className="odev-kart-meta">
                <span>
                  <b>{a.soruSayisi}</b> soru
                </span>
                <span>
                  <b>{a.sureDk > 0 ? `${a.sureDk} dk` : "Süresiz"}</b>
                </span>
                <span>
                  {a.durum === "tamamlandi"
                    ? `Gönderim: ${tarihSaat(a.gonderimTarihi)}`
                    : `Atandı: ${goreceliZaman(a.atamaTarihi)}`}
                </span>
              </div>

              {a.durum === "tamamlandi" && (
                <div className="odev-kart-sonuc">
                  <span>
                    <b className="dogru">{a.dogru ?? 0}</b> Doğru
                  </span>
                  <span>
                    <b className="yanlis">{a.yanlis ?? 0}</b> Yanlış
                  </span>
                  <span>
                    <b>{a.bos ?? 0}</b> Boş
                  </span>
                  <div className="bar" aria-hidden>
                    <i style={{ width: `${Math.min(100, Math.max(0, a.puan ?? 0))}%` }} />
                  </div>
                </div>
              )}

              <div className="odev-kart-alt">
                {a.durum === "atanmis" ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => cozmeyeBasla(a)}
                    disabled={(a.sorular?.length ?? 0) === 0}
                  >
                    ▶ Çözmeye Başla
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => incele(a)}
                    disabled={!a.inceleme || a.inceleme.length === 0}
                  >
                    🔍 Cevapları İncele
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
