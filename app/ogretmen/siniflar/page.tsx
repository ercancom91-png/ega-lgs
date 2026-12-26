"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ogretmenIstek } from "@/lib/ogretmenApi";
import type { SinifOzet } from "@/lib/ogretmenTipleri";

const SEVIYELER = [
  { deger: "5", ad: "5. sınıf" },
  { deger: "6", ad: "6. sınıf" },
  { deger: "7", ad: "7. sınıf" },
  { deger: "8", ad: "8. sınıf (LGS)" },
  { deger: "Mezun", ad: "Mezun / Diğer" },
];

export default function OgretmenSiniflarSayfasi() {
  const [siniflar, setSiniflar] = useState<SinifOzet[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState<string | null>(null);
  const [mesaj, setMesaj] = useState<{ tur: "ok" | "hata"; yazi: string } | null>(
    null
  );

  // Yeni sınıf formu
  const [ad, setAd] = useState("");
  const [seviye, setSeviye] = useState("8");
  const [aciklama, setAciklama] = useState("");
  const [olusturuluyor, setOlusturuluyor] = useState(false);

  // Sınıf başına işlem durumları
  const [epostaGirdi, setEpostaIcerik] = useState<Record<string, string>>({});
  const [uyari, setUyari] = useState<Record<string, string>>({});
  const [islemde, setIslemde] = useState<string | null>(null);
  const [silOnay, setSilOnay] = useState<string | null>(null);
  const [kopyalandi, setKopyalandi] = useState<string | null>(null);

  const yukle = useCallback(async () => {
    setYukleniyor(true);
    setHata(null);
    const yanit = await ogretmenIstek("/siniflar");
    if (!yanit.ok) setHata(yanit.mesaj || "Sınıflar yüklenemedi.");
    else setSiniflar((yanit.siniflar as SinifOzet[]) || []);
    setYukleniyor(false);
  }, []);

  useEffect(() => {
    void yukle();
  }, [yukle]);

  const sinifOlustur = async (e: React.FormEvent) => {
    e.preventDefault();
    setMesaj(null);
    if (ad.trim().length < 2) {
      setMesaj({ tur: "hata", yazi: "Sınıf / grup adı en az 2 karakter olmalıdır." });
      return;
    }
    setOlusturuluyor(true);
    const yanit = await ogretmenIstek("/siniflar", {
      method: "POST",
      body: { ad: ad.trim(), seviye, aciklama: aciklama.trim() },
    });
    setOlusturuluyor(false);
    if (!yanit.ok) {
      setMesaj({ tur: "hata", yazi: yanit.mesaj || "Sınıf oluşturulamadı." });
      return;
    }
    setMesaj({ tur: "ok", yazi: yanit.mesaj || "Sınıf oluşturuldu." });
    setAd("");
    setAciklama("");
    await yukle();
  };

  const uyeEkle = async (sinifId: string) => {
    const eposta = (epostaGirdi[sinifId] || "").trim();
    if (!eposta) {
      setUyari((u) => ({ ...u, [sinifId]: "Öğrencinin e-posta adresini yazın." }));
      return;
    }
    setIslemde(sinifId);
    const yanit = await ogretmenIstek("/siniflar/uyeler", {
      method: "POST",
      body: { sinifId, eposta },
    });
    setIslemde(null);
    setUyari((u) => ({ ...u, [sinifId]: yanit.mesaj || "" }));
    if (yanit.ok) {
      setEpostaIcerik((e) => ({ ...e, [sinifId]: "" }));
      await yukle();
    }
  };

  const uyeCikar = async (sinifId: string, ogrenciId: string) => {
    setIslemde(sinifId);
    const yanit = await ogretmenIstek("/siniflar/uyeler", {
      method: "DELETE",
      body: { sinifId, ogrenciId },
    });
    setIslemde(null);
    setUyari((u) => ({ ...u, [sinifId]: yanit.mesaj || "" }));
    if (yanit.ok) await yukle();
  };

  const sinifSil = async (sinifId: string) => {
    setIslemde(sinifId);
    const yanit = await ogretmenIstek(`/siniflar?id=${encodeURIComponent(sinifId)}`, {
      method: "DELETE",
    });
    setIslemde(null);
    setSilOnay(null);
    if (!yanit.ok) {
      setMesaj({ tur: "hata", yazi: yanit.mesaj || "Sınıf silinemedi." });
      return;
    }
    setMesaj({ tur: "ok", yazi: yanit.mesaj || "Sınıf silindi." });
    await yukle();
  };

  const koduKopyala = async (sinifId: string, kod: string) => {
    try {
      await navigator.clipboard.writeText(kod);
      setKopyalandi(sinifId);
      setTimeout(() => setKopyalandi((k) => (k === sinifId ? null : k)), 1600);
    } catch {
      setUyari((u) => ({
        ...u,
        [sinifId]: `Kod kopyalanamadı; kodu elle paylaşabilirsin: ${kod}`,
      }));
    }
  };

  const toplamOgrenci = siniflar.reduce((t, s) => t + s.ogrenciSayisi, 0);

  return (
    <div className="ogt-sayfa">
      <section className="ogt-baslik-alan">
        <div>
          <span className="eyebrow">ÖĞRETMEN PANELİ · SINIFLAR & GRUPLAR</span>
          <h1 className="h-sec ogt-h1">Sınıflar & Gruplar</h1>
          <p className="lead">
            Sınıf veya çalışma grubu oluştur; her sınıfın kendine özel katılım
            kodu vardır. Öğrenciler bu kodu{" "}
            <b>Ödevlerim → Sınıfıma katıl</b> alanına girerek sınıfa katılır.
            Dilersen kayıtlı öğrencileri e-posta adresiyle de ekleyebilirsin.
          </p>
        </div>
        <div className="row wrap">
          <span className="pill ink">
            {siniflar.length} sınıf · {toplamOgrenci} üye
          </span>
        </div>
      </section>

      {mesaj && (
        <div className={`auth-mesaj ${mesaj.tur}`} role="alert">
          {mesaj.yazi}
        </div>
      )}
      {hata && (
        <div className="auth-mesaj hata" role="alert">
          {hata}
        </div>
      )}

      <div className="panel panel-pad" style={{ marginBottom: 22 }}>
        <p className="eyebrow ink">YENİ SINIF / GRUP OLUŞTUR</p>
        <form onSubmit={sinifOlustur} className="ogt-sinif-form" noValidate>
          <div className="form-alan">
            <label htmlFor="sinif-ad">Sınıf / grup adı</label>
            <input
              id="sinif-ad"
              type="text"
              placeholder="Örn. 8-A LGS Grubu"
              value={ad}
              onChange={(e) => setAd(e.target.value)}
              maxLength={80}
            />
          </div>
          <div className="form-alan">
            <label htmlFor="sinif-seviye">Seviye</label>
            <select
              id="sinif-seviye"
              value={seviye}
              onChange={(e) => setSeviye(e.target.value)}
            >
              {SEVIYELER.map((s) => (
                <option key={s.deger} value={s.deger}>
                  {s.ad}
                </option>
              ))}
            </select>
          </div>
          <div className="form-alan" style={{ flex: "2 1 260px" }}>
            <label htmlFor="sinif-aciklama">Açıklama (isteğe bağlı)</label>
            <input
              id="sinif-aciklama"
              type="text"
              placeholder="Örn. Cumartesi deneme grubu"
              value={aciklama}
              onChange={(e) => setAciklama(e.target.value)}
              maxLength={240}
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={olusturuluyor}
          >
            {olusturuluyor ? "Oluşturuluyor…" : "✚ Sınıf Oluştur"}
          </button>
        </form>
      </div>

      {yukleniyor && siniflar.length === 0 ? (
        <div className="panel panel-pad">
          <p className="muted">Sınıflar yükleniyor…</p>
        </div>
      ) : siniflar.length === 0 ? (
        <div className="panel panel-pad ogt-bos buyuk">
          <b>Henüz sınıf veya grup yok.</b>
          <p>
            Yukarıdaki formdan ilk sınıfını oluştur. Oluşturduğun anda 6 haneli
            katılım kodu ve öğrenci ekleme alanı sınıf kartında görünecek.
          </p>
        </div>
      ) : (
        <div className="grid ogt-sinif-grid">
          {siniflar.map((s) => (
            <div key={s.id} className="panel panel-pad ogt-sinif-kart">
              <div className="between wrap" style={{ alignItems: "flex-start" }}>
                <div>
                  <div className="row wrap" style={{ gap: 8, marginBottom: 8 }}>
                    <span className="pill acc">
                      {s.seviye === "Mezun" ? "Mezun / Diğer" : `${s.seviye}. sınıf`}
                    </span>
                    <span className="pill blue">{s.ogrenciSayisi} öğrenci</span>
                  </div>
                  <h2 className="ogt-sinif-ad">{s.ad}</h2>
                  {s.aciklama && <p className="small muted">{s.aciklama}</p>}
                </div>
                <div className="row" style={{ gap: 8 }}>
                  {silOnay === s.id ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-red btn-sm"
                        onClick={() => void sinifSil(s.id)}
                        disabled={islemde === s.id}
                      >
                        {islemde === s.id ? "Siliniyor…" : "Eminim, sil"}
                      </button>
                      <button
                        type="button"
                        className="btn ghost btn-sm"
                        onClick={() => setSilOnay(null)}
                      >
                        Vazgeç
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn ghost btn-sm"
                      onClick={() => setSilOnay(s.id)}
                      title="Sınıfı sil (üyelikler de silinir)"
                    >
                      🗑 Sil
                    </button>
                  )}
                </div>
              </div>

              <div className="ogt-katilim-kutu">
                <div>
                  <span className="small muted">KATILIM KODU</span>
                  <code className="ogt-katilim-kod">{s.katilimKodu}</code>
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void koduKopyala(s.id, s.katilimKodu)}
                  >
                    {kopyalandi === s.id ? "Kopyalandı ✓" : "Kodu kopyala"}
                  </button>
                </div>
              </div>
              <p className="small muted" style={{ marginTop: 8 }}>
                Öğrenciler <b>/odevler</b> sayfasındaki “Sınıfıma katıl” alanına
                bu kodu yazarak sınıfa katılır.
              </p>

              <div className="ogt-uyeler">
                <h3 className="ogt-alt-baslik">
                  Sınıf üyeleri ({s.ogrenciSayisi})
                </h3>
                {s.uyeler.length === 0 ? (
                  <p className="small muted">
                    Henüz üye yok. Katılım kodunu paylaş ya da aşağıdan e-posta
                    ile öğrenci ekle.
                  </p>
                ) : (
                  <div className="ogt-liste">
                    {s.uyeler.map((u) => (
                      <div key={u.id} className="ogt-uye-satir">
                        <span className="ogt-avatar kucuk">
                          {u.foto ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={u.foto} alt={u.ad} className="avatar-img" />
                          ) : (
                            `${u.ad.slice(0, 1)}${u.soyad.slice(0, 1)}`.toUpperCase()
                          )}
                        </span>
                        <div className="ogt-uye-orta">
                          <b>
                            {u.ad} {u.soyad}
                          </b>
                          <span>{u.eposta}</span>
                        </div>
                        <button
                          type="button"
                          className="ogt-mini-btn sil"
                          onClick={() => void uyeCikar(s.id, u.id)}
                          disabled={islemde === s.id}
                          title="Öğrenciyi sınıftan çıkar"
                        >
                          Çıkar
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="ogt-ekle-satir">
                <div className="form-alan" style={{ flex: 1 }}>
                  <label htmlFor={`eposta-${s.id}`}>E-posta ile öğrenci ekle</label>
                  <input
                    id={`eposta-${s.id}`}
                    type="email"
                    placeholder="ogrenci@ornek.com"
                    value={epostaGirdi[s.id] || ""}
                    onChange={(e) =>
                      setEpostaIcerik((x) => ({ ...x, [s.id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void uyeEkle(s.id);
                      }
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => void uyeEkle(s.id)}
                  disabled={islemde === s.id}
                >
                  {islemde === s.id ? "…" : "Ekle"}
                </button>
              </div>
              {uyari[s.id] && (
                <p className="small ogt-sinif-uyari" role="status">
                  {uyari[s.id]}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <p className="small muted" style={{ marginTop: 22 }}>
        Sınıf oluşturduktan sonra{" "}
        <Link href="/ogretmen/odevler/olustur/" className="ogt-metin-link">
          Yeni Ödev / Sınav Oluştur
        </Link>{" "}
        sayfasından ödev hazırlayıp bu sınıflara atayabilirsin.
      </p>
    </div>
  );
}
