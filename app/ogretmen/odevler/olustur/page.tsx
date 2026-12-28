"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import SoruDuzenleyici from "@/components/SoruDuzenleyici";
import HavuzSecimModal from "@/components/HavuzSecimModal";
import { ogretmenIstek } from "@/lib/ogretmenApi";
import { HAVUZ } from "@/lib/soruHavuzu";
import { rastgeleHavuzSorum, secHavuzSorum, havuzSorumlarOdevSoru } from "@/lib/havuzIsleme";
import {
  DERS_LISTESI,
  HARF_DIZISI,
  ODEV_TURLERI,
  SORU_TIPI_ETIKETLERI,
  bosSoru,
  soruDogrula,
  yeniKimlik,
  type OdevDurumu,
  type OdevSoru,
  type OdevSoruTipi,
  type OdevTuru,
} from "@/lib/ogretmenTipleri";

const TASLAK_ANAHTAR = "ega.lgs.odevTaslak.v1";

const TUR_SECENEKLERI: { tur: OdevTuru; ikon: string; aciklama: string }[] = [
  { tur: "odev", ikon: "📝", aciklama: "Öğrencilerin belirli bir süre içinde çözeceği ev ödevi" },
  { tur: "deneme", ikon: "🎯", aciklama: "Süreli/süresiz deneme sınavı; sonuçlar puanlanır" },
  { tur: "etkinlik", ikon: "🧩", aciklama: "Sınıf içi alıştırma, bulmaca, pekiştirme etkinliği" },
  { tur: "calisma", ikon: "📄", aciklama: "Konu tekrarı için çalışma kağıdı / yaprak test" },
];

const TIP_KARTLARI: { tip: OdevSoruTipi; ikon: string; ornek: string }[] = [
  { tip: "coktan_secmeli", ikon: "🔤", ornek: "A–E seçenekli klasik test sorusu" },
  { tip: "dogru_yanlis", ikon: "✅", ornek: "İfade doğru mu, yanlış mı?" },
  { tip: "bosluk_doldurma", ikon: "✏️", ornek: "Cümledeki boşlukları doldur" },
  { tip: "eslestirme", ikon: "🔗", ornek: "Kavramları eşleriyle eşleştir" },
  { tip: "kisa_cevap", ikon: "💬", ornek: "Kısa yazılı cevap (kelime/sayı)" },
];

const SEVIYELER = [
  { deger: "", ad: "Tüm seviyeler" },
  { deger: "5", ad: "5. sınıf" },
  { deger: "6", ad: "6. sınıf" },
  { deger: "7", ad: "7. sınıf" },
  { deger: "8", ad: "8. sınıf (LGS)" },
  { deger: "Mezun", ad: "Mezun / Diğer" },
];

interface Taslak {
  baslik: string;
  aciklama: string;
  tur: OdevTuru;
  ders: string;
  sureDk: number;
  sinifSeviyesi: string;
  sorular: OdevSoru[];
  kaydedilme: string;
}

function TaslakOku(): Taslak | null {
  try {
    const ham = window.localStorage.getItem(TASLAK_ANAHTAR);
    if (!ham) return null;
    const veri = JSON.parse(ham) as Taslak;
    if (!veri || !Array.isArray(veri.sorular)) return null;
    const sorular = veri.sorular.filter(
      (s) =>
        s &&
        typeof s === "object" &&
        typeof s.id === "string" &&
        Boolean(SORU_TIPI_ETIKETLERI[s.tip as OdevSoruTipi])
    );
    if (sorular.length === 0 && !(veri.baslik || "").trim()) return null;
    return {
      baslik: String(veri.baslik || ""),
      aciklama: String(veri.aciklama || ""),
      tur: (ODEV_TURLERI[veri.tur as OdevTuru] ? veri.tur : "odev") as OdevTuru,
      ders: String(veri.ders || ""),
      sureDk: Math.max(0, Number(veri.sureDk) || 0),
      sinifSeviyesi: String(veri.sinifSeviyesi || ""),
      sorular,
      kaydedilme: String(veri.kaydedilme || ""),
    };
  } catch {
    return null;
  }
}

export default function OdevOlusturSayfasi() {
  const router = useRouter();

  const [baslik, setBaslik] = useState("");
  const [aciklama, setAciklama] = useState("");
  const [tur, setTur] = useState<OdevTuru>("odev");
  const [ders, setDers] = useState<string>("Matematik");
  const [sureDk, setSureDk] = useState<number>(0);
  const [sinifSeviyesi, setSinifSeviyesi] = useState("");
  const [sorular, setSorular] = useState<OdevSoru[]>([]);
  const [acikId, setAcikId] = useState<string | null>(null);
  const [havuzSecimAcik, setHavuzSecimAcik] = useState(false);
  const [havuzSecild, setHavuzSecild] = useState<string[]>([]);
  const [havuzAdet, setHavuzAdet] = useState(5);

  const [duzenlenenId, setDuzenlenenId] = useState<string | null>(null);
  const [duzenlenenDurum, setDuzenlenenDurum] = useState<OdevDurumu | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [kaydediliyor, setKaydediliyor] = useState<"taslak" | "ata" | null>(null);
  const [genelHata, setGenelHata] = useState<string | null>(null);
  const [sorularHatalari, setSorularHatalari] = useState<Record<string, string>>({});
  const [tipSeciciAcik, setTipSeciciAcik] = useState(false);
  const [taslakBilgi, setTaslakBilgi] = useState<string | null>(null);
  const [otomatikZaman, setOtomatikZaman] = useState<string | null>(null);

  const basladiRef = useRef(false);
  const kaydedildiRef = useRef(false);
  const ilkSoruEklendiRef = useRef(false);

  /* ---------------- açılış: ?id= düzenleme veya yerel taslak ---------------- */
  useEffect(() => {
    let iptal = false;
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    if (!id) {
      const taslak = TaslakOku();
      if (taslak) {
        setBaslik(taslak.baslik);
        setAciklama(taslak.aciklama);
        setTur(taslak.tur);
        setDers(taslak.ders || "Matematik");
        setSureDk(taslak.sureDk);
        setSinifSeviyesi(taslak.sinifSeviyesi);
        setSorular(taslak.sorular);
        setAcikId(null);
        setTaslakBilgi(
          taslak.kaydedilme
            ? `Kaydedilmemiş taslağın geri yüklendi (${new Date(taslak.kaydedilme).toLocaleString("tr-TR")}).`
            : "Kaydedilmemiş taslağın geri yüklendi."
        );
      }
      basladiRef.current = true;
      setYukleniyor(false);
      return;
    }

    setDuzenlenenId(id);
    (async () => {
      const yanit = await ogretmenIstek(`/odevler?id=${encodeURIComponent(id)}`);
      if (iptal) return;
      if (!yanit.ok) {
        setGenelHata(
          (yanit.mesaj as string) ||
            "Düzenlenecek ödev bulunamadı veya yüklenemedi."
        );
        basladiRef.current = true;
        setYukleniyor(false);
        return;
      }
      const odev = yanit.odev as {
        id: string;
        baslik: string;
        aciklama: string;
        tur: OdevTuru;
        ders: string;
        sureDk: number;
        sinifSeviyesi: string;
        durum: OdevDurumu;
        sorular: OdevSoru[];
      };
      setBaslik(odev.baslik || "");
      setAciklama(odev.aciklama || "");
      setTur(odev.tur || "odev");
      setDers(odev.ders || "Matematik");
      setSureDk(odev.sureDk || 0);
      setSinifSeviyesi(odev.sinifSeviyesi || "");
      setDuzenlenenDurum(odev.durum || null);
      setSorular(Array.isArray(odev.sorular) ? odev.sorular : []);
      setAcikId(null);
      basladiRef.current = true;
      setYukleniyor(false);
    })();
    return () => {
      iptal = true;
    };
  }, []);

  /* ---------------- yeni ödev için yerel otomatik taslak ---------------- */
  useEffect(() => {
    if (!basladiRef.current || duzenlenenId || kaydedildiRef.current) return;
    if (sorular.length === 0 && !baslik.trim() && !aciklama.trim()) return;
    const zaman = new Date().toISOString();
    const zamanlayici = window.setTimeout(() => {
      try {
        const taslak: Taslak = {
          baslik,
          aciklama,
          tur,
          ders,
          sureDk,
          sinifSeviyesi,
          sorular,
          kaydedilme: zaman,
        };
        window.localStorage.setItem(TASLAK_ANAHTAR, JSON.stringify(taslak));
        setOtomatikZaman(zaman);
      } catch {
        /* depolama doluysa sessizce geç */
      }
    }, 500);
    return () => window.clearTimeout(zamanlayici);
  }, [baslik, aciklama, tur, ders, sureDk, sinifSeviyesi, sorular, duzenlenenId]);

  const taslagiAt = () => {
    try {
      window.localStorage.removeItem(TASLAK_ANAHTAR);
    } catch {
      /* yoksay */
    }
    setBaslik("");
    setAciklama("");
    setTur("odev");
    setDers("Matematik");
    setSureDk(0);
    setSinifSeviyesi("");
    setSorular([]);
    setAcikId(null);
    setSorularHatalari({});
    setGenelHata(null);
    setTaslakBilgi(null);
    setOtomatikZaman(null);
  };

  /* ---------------- soru işlemleri ---------------- */
  const soruEkle = (tip: OdevSoruTipi) => {
    const yeni = bosSoru(tip);
    setSorular((eski) => [...eski, yeni]);
    setAcikId(yeni.id);
    setTipSeciciAcik(false);
    setGenelHata(null);
    window.setTimeout(() => {
      const el = document.getElementById(`soru-${yeni.id}`);
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  };

  const soruDegistir = (yeni: OdevSoru) => {
    setSorular((eski) => eski.map((s) => (s.id === yeni.id ? yeni : s)));
    if (sorularHatalari[yeni.id]) {
      setSorularHatalari((h) => {
        const kopya = { ...h };
        delete kopya[yeni.id];
        return kopya;
      });
    }
  };

  const soruSil = (id: string) => {
    setSorular((eski) => {
      const sira = eski.findIndex((s) => s.id === id);
      const kalan = eski.filter((s) => s.id !== id);
      if (acikId === id) {
        const yeniAcik = kalan[Math.min(sira, kalan.length - 1)];
        setAcikId(yeniAcik ? yeniAcik.id : null);
      }
      return kalan;
    });
    setSorularHatalari((h) => {
      const kopya = { ...h };
      delete kopya[id];
      return kopya;
    });
  };

  const soruKopyala = (id: string) => {
    setSorular((eski) => {
      const sira = eski.findIndex((s) => s.id === id);
      if (sira < 0) return eski;
      const orijinal = eski[sira];
      const kopya: OdevSoru = {
        ...orijinal,
        id: yeniKimlik("s"),
        secenekler: orijinal.secenekler?.map((s) => ({
          ...s,
          id: yeniKimlik("o"),
        })),
        bosluklar: orijinal.bosluklar?.map((b) => ({
          ...b,
          id: yeniKimlik("b"),
        })),
        ciftler: orijinal.ciftler?.map((c) => ({
          ...c,
          id: yeniKimlik("e"),
        })),
      };
      const yeniListe = [...eski];
      yeniListe.splice(sira + 1, 0, kopya);
      return yeniListe;
    });
  };

  const soruTasi = (id: string, yon: -1 | 1) => {
    setSorular((eski) => {
      const i = eski.findIndex((s) => s.id === id);
      const j = i + yon;
      if (i < 0 || j < 0 || j >= eski.length) return eski;
      const kopya = [...eski];
      [kopya[i], kopya[j]] = [kopya[j], kopya[i]];
      return kopya;
    });
  };

  /* ---------------- soru havuzundan ekle ---------------- */
  const havuzSorumEkle = (secenekler: string[]) => {
    const sec = secHavuzSorum(HAVUZ, secenekler);
    const yeni = havuzSorumlarOdevSoru(sec);
    if (yeni.length === 0) {
      setGenelHata(
        "Seçilen havuz soruları çalışma (çoktan seçmeli) formatında değil."
      );
      return;
    }
    setSorular((eski) => [...eski, ...yeni]);
    setAcikId(yeni[yeni.length - 1].id);
    setHavuzSecild([]);
    window.setTimeout(() => {
      document
        .getElementById(`soru-${yeni[yeni.length - 1].id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  };

  const havuzRastgele = () => {
    const sec = rastgeleHavuzSorum(HAVUZ, havuzAdet);
    havuzSorumEkle(sec.map((h) => h.id));
  };

  const havuzSecToggle = (id: string) => {
    setHavuzSecild((eski) =>
      eski.includes(id) ? eski.filter((x) => x !== id) : [...eski, id]
    );
  };

  /* ---------------- kaydetme ---------------- */
  const kaydet = useCallback(
    async (hedef: "taslak" | "ata") => {
      setGenelHata(null);
      const hatalar: Record<string, string> = {};
      const genel: string[] = [];

      if (baslik.trim().length < 2) {
        genel.push("Ödev / sınav başlığı en az 2 karakter olmalıdır.");
      }
      if (sorular.length === 0) {
        genel.push("En az 1 soru eklemelisiniz.");
      }
      sorular.forEach((s, i) => {
        const hata = soruDogrula(s, i + 1);
        if (hata) hatalar[s.id] = hata;
      });
      setSorularHatalari(hatalar);
      const hataliIdler = Object.keys(hatalar);
      if (hataliIdler.length > 0 || genel.length > 0) {
        const parcalar = [
          ...genel,
          ...hataliIdler.slice(0, 3).map((id) => hatalar[id]),
          ...(hataliIdler.length > 3
            ? [`… ve ${hataliIdler.length - 3} soru daha eksik.`]
            : []),
        ];
        setGenelHata(parcalar.join(" "));
        if (hataliIdler.length > 0) {
          setAcikId(hataliIdler[0]);
          window.setTimeout(() => {
            document
              .getElementById(`soru-${hataliIdler[0]}`)
              ?.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 80);
        } else {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        return;
      }

      setKaydediliyor(hedef);
      const yanit = await ogretmenIstek("/odevler", {
        method: "POST",
        body: {
          id: duzenlenenId || undefined,
          baslik: baslik.trim(),
          aciklama: aciklama.trim(),
          tur,
          ders,
          sureDk,
          sinifSeviyesi,
          sorular,
        },
      });
      setKaydediliyor(null);
      if (!yanit.ok) {
        setGenelHata((yanit.mesaj as string) || "Ödev kaydedilemedi.");
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      kaydedildiRef.current = true;
      if (!duzenlenenId) {
        try {
          window.localStorage.removeItem(TASLAK_ANAHTAR);
        } catch {
          /* yoksay */
        }
      }
      const odev = yanit.odev as { id: string } | undefined;
      if (hedef === "ata" && odev?.id) {
        router.push(`/ogretmen/odevler/?ata=${encodeURIComponent(odev.id)}`);
      } else {
        router.push("/ogretmen/odevler/");
      }
    },
    [baslik, aciklama, tur, ders, sureDk, sinifSeviyesi, sorular, duzenlenenId, router]
  );

  // Ctrl/Cmd + S ile taslak kaydet
  useEffect(() => {
    const dinle = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!kaydediliyor) void kaydet("taslak");
      }
    };
    window.addEventListener("keydown", dinle);
    return () => window.removeEventListener("keydown", dinle);
  }, [kaydet, kaydediliyor]);

  const toplamPuan = sorular.reduce((t, s) => t + (Number(s.puan) || 10), 0);

  if (yukleniyor) {
    return (
      <div className="ogt-sayfa">
        <div className="panel panel-pad">
          <p className="muted">Ödev / sınav yükleniyor…</p>
        </div>
      </div>
    );
  }

  if (duzenlenenId && genelHata && sorular.length === 0 && baslik === "") {
    return (
      <div className="ogt-sayfa">
        <div className="auth-mesaj hata" role="alert">
          {genelHata}
        </div>
        <Link href="/ogretmen/odevler/" className="btn btn-primary">
          ← Ödev & Sınavlarıma dön
        </Link>
      </div>
    );
  }

  return (
    <div className="ogt-sayfa builder-sayfa">
      <section className="ogt-baslik-alan">
        <div>
          <h1 className="h-sec ogt-h1">{duzenlenenId ? "Ödevi Düzenle" : "Ödev Oluştur"}</h1>
          <p className="lead">Hazır şablon seç, sorularını ekle ve sınıfına ata.</p>
        </div>
        <div className="row wrap">
          {duzenlenenId && duzenlenenDurum && <span className="pill acc">Düzenleniyor · {ODEV_TURLERI[tur]}</span>}
          <Link href="/ogretmen/odevler/" className="btn btn-sm ghost">← Ödevlere dön</Link>
        </div>
      </section>

      {!duzenlenenId && (
        <section className="panel panel-pad">
          <h3 style={{ margin: 0, fontSize: 20, fontFamily: "var(--font-display)" }}>Hızlı Şablonlar</h3>
          <p className="small muted" style={{ marginTop: 8 }}>Bir şablon seçip hemen düzenlemeye başla.</p>
          <div className="builder-sablon-grid">
            <button type="button" className="builder-sablon-kart" onClick={() => { setTur("odev"); setSorular([bosSoru("coktan_secmeli")]); window.scrollTo({ top: 420, behavior: "smooth" }); }}>
              <span className="builder-sablon-ikon">◉</span>
              <b>Çoktan Seçmeli</b>
              <span className="small muted">Klasik test sorusu</span>
            </button>
            <button type="button" className="builder-sablon-kart" onClick={() => { setTur("odev"); setSorular([bosSoru("bosluk_doldurma")]); window.scrollTo({ top: 420, behavior: "smooth" }); }}>
              <span className="builder-sablon-ikon">⌨</span>
              <b>Boşluk Doldurma</b>
              <span className="small muted">Cümlede boşluğu tamamla</span>
            </button>
            <button type="button" className="builder-sablon-kart" onClick={() => { setTur("odev"); setSorular([bosSoru("eslestirme")]); window.scrollTo({ top: 420, behavior: "smooth" }); }}>
              <span className="builder-sablon-ikon">⇄</span>
              <b>Eşleştirme</b>
              <span className="small muted">Kavramları doğru eşleştir</span>
            </button>
            <button type="button" className="builder-sablon-kart" onClick={() => { setTur("deneme"); setSorular([bosSoru("coktan_secmeli"), bosSoru("bosluk_doldurma"), bosSoru("eslestirme")]); window.scrollTo({ top: 420, behavior: "smooth" }); }}>
              <span className="builder-sablon-ikon">⚡</span>
              <b>Karma Mini Sınav</b>
              <span className="small muted">3 farklı soru tipi</span>
            </button>
          </div>
        </section>
      )}

      {genelHata && (
        <div className="auth-mesaj hata" role="alert">
          {genelHata}
        </div>
      )}

      {taslakBilgi && !duzenlenenId && (
        <div className="auth-mesaj ok builder-taslak-bilgi" role="status">
          <span>💾 {taslakBilgi}</span>
          <button type="button" className="builder-taslak-at" onClick={taslagiAt}>
            Taslağı at ve boş başla
          </button>
        </div>
      )}

      {/* ---------------- Sınav / ödev bilgileri ---------------- */}
      <section className="panel panel-pad" style={{ marginBottom: 22 }}>
        <div className="between wrap" style={{ marginBottom: 16 }}>
          <div>
            <p className="eyebrow ink">1 · ÖDEV / SINAV BİLGİLERİ</p>
            <h2 className="ogt-panel-baslik">Temel bilgiler</h2>
          </div>
        </div>

        <div className="builder-form-grid">
          <div className="form-alan builder-alan-genis">
            <label htmlFor="odev-baslik">Başlık *</label>
            <input
              id="odev-baslik"
              type="text"
              maxLength={140}
              placeholder="Örn. 8. Sınıf Matematik – Üslü İfadeler Tarama Testi"
              value={baslik}
              onChange={(e) => setBaslik(e.target.value)}
            />
          </div>
          <div className="form-alan">
            <label htmlFor="odev-ders">Ders</label>
            <select
              id="odev-ders"
              value={ders}
              onChange={(e) => setDers(e.target.value)}
            >
              {DERS_LISTESI.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="form-alan">
            <label htmlFor="odev-seviye">Sınıf seviyesi</label>
            <select
              id="odev-seviye"
              value={sinifSeviyesi}
              onChange={(e) => setSinifSeviyesi(e.target.value)}
            >
              {SEVIYELER.map((s) => (
                <option key={s.deger || "tum"} value={s.deger}>
                  {s.ad}
                </option>
              ))}
            </select>
          </div>
          <div className="form-alan">
            <label htmlFor="odev-sure">Süre (dakika)</label>
            <input
              id="odev-sure"
              type="number"
              min={0}
              max={600}
              step={5}
              value={sureDk}
              onChange={(e) =>
                setSureDk(Math.min(600, Math.max(0, Math.round(Number(e.target.value) || 0))))
              }
            />
            <span className="small muted">0 = süresiz</span>
          </div>
          <div className="form-alan builder-alan-tam">
            <label htmlFor="odev-aciklama">Açıklama (isteğe bağlı)</label>
            <textarea
              id="odev-aciklama"
              rows={2}
              maxLength={1000}
              placeholder="Öğrencilere kısa bir yönerge yazabilirsin…"
              value={aciklama}
              onChange={(e) => setAciklama(e.target.value)}
            />
          </div>
          <div className="builder-alan-tam">
            <span className="builder-etiket">Ödev / sınav türü</span>
            <div className="builder-tur-grid" role="group" aria-label="Ödev türü">
              {TUR_SECENEKLERI.map((t) => (
                <button
                  key={t.tur}
                  type="button"
                  className={`builder-tur-kart ${tur === t.tur ? "on" : ""}`}
                  onClick={() => setTur(t.tur)}
                  aria-pressed={tur === t.tur}
                >
                  <span className="builder-tur-ikon" aria-hidden>
                    {t.ikon}
                  </span>
                  <span className="builder-tur-metin">
                    <b>{ODEV_TURLERI[t.tur]}</b>
                    <small>{t.aciklama}</small>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- Soru havuzundan ---------------- */}
      <div className="panel panel-pad builder-bos" style={{ marginBottom: 22 }}>
        <b>Soru havuzundan</b>
        <p>Havuzdaki sorular rastgele seçilip ya da listeden seçilir.</p>
        <div className="row wrap" style={{ gap: 10 }}>
          <label className="small muted" htmlFor="havuz-adet">
            Adet
          </label>
          <input
            id="havuz-adet"
            type="number"
            min={1}
            max={50}
            value={havuzAdet}
            onChange={(e) =>
              setHavuzAdet(
                Math.max(1, Math.min(50, Number(e.target.value) || 1))
              )
            }
            style={{ width: 64 }}
          />
          <button type="button" className="btn btn-primary btn-sm" onClick={havuzRastgele}>
            🎲 Rastgele {havuzAdet} soru
          </button>
          <button type="button" className="btn btn-sm" onClick={() => setHavuzSecimAcik(true)}>
            ☑ Seç
          </button>
        </div>
      </div>
      {havuzSecimAcik && (
        <HavuzSecimModal
          sec={havuzSecild}
          onToggle={havuzSecToggle}
          onEkle={() => havuzSorumEkle(havuzSecild)}
          onKapat={() => setHavuzSecimAcik(false)}
        />
      )}

      {/* ---------------- Sorular ---------------- */}
      <section style={{ marginBottom: 22 }}>
        <div className="between wrap" style={{ marginBottom: 14 }}>
          <div>
            <p className="eyebrow ink">2 · SORULAR</p>
            <h2 className="ogt-panel-baslik">
              Soru listesi{" "}
              <span className="muted" style={{ fontWeight: 500 }}>
                · {sorular.length} soru · toplam {toplamPuan} puan
              </span>
            </h2>
          </div>
          {sorular.length > 0 && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setTipSeciciAcik(true)}
            >
              ✚ Soru Ekle
            </button>
          )}
        </div>

        {sorular.length === 0 ? (
          <div className="panel panel-pad builder-bos">
            <b>Henüz soru eklemedin.</b>
            <p>
              Aşağıdaki hazır şablonlardan birine tıkla; ilgili soru tipi hazır kutularıyla
              birlikte eklenir ve hemen düzenlemeye başlarsın.
            </p>
            <div className="builder-tip-grid">
              {TIP_KARTLARI.map((k) => (
                <button
                  key={k.tip}
                  type="button"
                  className="builder-tip-kart"
                  onClick={() => soruEkle(k.tip)}
                >
                  <span className="builder-tip-ikon" aria-hidden>
                    {k.ikon}
                  </span>
                  <b>{SORU_TIPI_ETIKETLERI[k.tip]}</b>
                  <span>{k.ornek}</span>
                  <em>+ Bu şablonla soru ekle</em>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="builder-soru-listesi">
            {sorular.map((s, i) => (
              <SoruDuzenleyici
                key={s.id}
                soru={s}
                sira={i + 1}
                toplam={sorular.length}
                acik={acikId === s.id}
                hata={sorularHatalari[s.id]}
                onBaslikTikla={() => setAcikId((x) => (x === s.id ? null : s.id))}
                onDegis={soruDegistir}
                onSil={() => soruSil(s.id)}
                onKopyala={() => soruKopyala(s.id)}
                onTasi={(yon) => soruTasi(s.id, yon)}
              />
            ))}

            <button
              type="button"
              className="builder-ekle-bos"
              onClick={() => setTipSeciciAcik(true)}
            >
              <span aria-hidden>＋</span> Yeni soru ekle — şablon seç
            </button>
          </div>
        )}
      </section>

      {/* ---------------- Alt eylem çubuğu ---------------- */}
      <div className="builder-alt-bar" role="region" aria-label="Kaydetme işlemleri">
        <div className="builder-alt-bilgi">
          <b>
            {sorular.length} soru · {toplamPuan} puan
          </b>
          <span className="small muted">
            {duzenlenenId
              ? "Değişiklikleri kaydetmeyi unutma."
              : otomatikZaman
                ? `Taslak bu cihaza otomatik kaydedildi (${new Date(otomatikZaman).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}).`
                : "Yazdıkların bu cihaza otomatik taslak olarak kaydedilir."}
          </span>
        </div>
        <div className="row wrap" style={{ gap: 10 }}>
          <Link href="/ogretmen/odevler/" className="btn ghost btn-sm">
            Vazgeç
          </Link>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => void kaydet("taslak")}
            disabled={kaydediliyor !== null}
            title="Kaydet (Ctrl/Cmd + S)"
          >
            {kaydediliyor === "taslak" ? "Kaydediliyor…" : "💾 Taslak Kaydet"}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => void kaydet("ata")}
            disabled={kaydediliyor !== null}
            title="Kaydet ve sınıf/öğrenci seçerek yayınla"
          >
            {kaydediliyor === "ata" ? "Kaydediliyor…" : "🎯 Kaydet ve Ata →"}
          </button>
        </div>
      </div>

      {/* ---------------- Soru tipi seçici modal ---------------- */}
      {tipSeciciAcik && (
        <div
          className="modal-bg"
          role="dialog"
          aria-modal="true"
          aria-label="Soru tipi seç"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTipSeciciAcik(false);
          }}
        >
          <div className="modal genis kaydir">
            <div className="modal-ust">
              <div>
                <p className="eyebrow ink">HAZIR SORU ŞABLONLARI</p>
                <h3 style={{ margin: "8px 0 0" }}>Hangi tür soru eklemek istersin?</h3>
                <p className="small muted" style={{ marginTop: 4 }}>
                  Seçtiğin tipte soru, hazır cevap kutularıyla listeye eklenir ve
                  düzenlemeye açılır. Tipi sonradan da değiştirebilirsin.
                </p>
              </div>
              <button
                type="button"
                className="modal-kapat"
                onClick={() => setTipSeciciAcik(false)}
                aria-label="Kapat"
              >
                ✕
              </button>
            </div>
            <div className="builder-tip-grid buyuk">
              {TIP_KARTLARI.map((k) => (
                <button
                  key={k.tip}
                  type="button"
                  className="builder-tip-kart"
                  onClick={() => soruEkle(k.tip)}
                >
                  <span className="builder-tip-ikon" aria-hidden>
                    {k.ikon}
                  </span>
                  <b>{SORU_TIPI_ETIKETLERI[k.tip]}</b>
                  <em>+ Bu şablonla soru ekle</em>
                </button>
              ))}
            </div>
            <p className="small muted" style={{ marginTop: 14 }}>
              İpucu: Çoktan seçmeli sorularda seçenekler {HARF_DIZISI.join(", ")} harfleriyle
              otomatik etiketlenir; eşleştirmede sağ taraf öğrenciye karıştırılarak
              gösterilir.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
