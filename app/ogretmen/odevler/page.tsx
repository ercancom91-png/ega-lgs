"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ogretmenIstek, tarihKisa, tarihSaat } from "@/lib/ogretmenApi";
import {
  ODEV_DURUMLARI,
  ODEV_TURLERI,
  type OdevDurumu,
  type OdevOzet,
  type OdevSonucSatiri,
  type OdevTuru,
  type OgrenciTakip,
  type SinifOzet,
} from "@/lib/ogretmenTipleri";

const TUR_FILTRELERI: { deger: "" | OdevTuru; ad: string }[] = [
  { deger: "", ad: "Tümü" },
  { deger: "odev", ad: "Ödev" },
  { deger: "deneme", ad: "Deneme Sınavı" },
  { deger: "etkinlik", ad: "Etkinlik" },
  { deger: "calisma", ad: "Çalışma Kağıdı" },
];

const DURUM_FILTRELERI: { deger: "" | OdevDurumu; ad: string }[] = [
  { deger: "", ad: "Tüm durumlar" },
  { deger: "taslak", ad: "Taslak" },
  { deger: "yayinda", ad: "Yayında" },
  { deger: "arsiv", ad: "Arşiv" },
];

function turPillSinifi(tur: OdevTuru): string {
  if (tur === "deneme") return "pill acc";
  if (tur === "etkinlik") return "pill blue";
  if (tur === "calisma") return "pill green";
  return "pill";
}

function durumPillSinifi(durum: OdevDurumu): string {
  if (durum === "yayinda") return "pill green";
  if (durum === "taslak") return "pill";
  return "pill red";
}

export default function OgretmenOdevlerSayfasi() {
  const [odevler, setOdevler] = useState<OdevOzet[]>([]);
  const [siniflar, setSiniflar] = useState<SinifOzet[]>([]);
  const [ogrenciler, setOgrenciler] = useState<OgrenciTakip[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState<string | null>(null);
  const [mesaj, setMesaj] = useState<{ tur: "ok" | "hata"; yazi: string } | null>(
    null
  );

  const [filtreTur, setFiltreTur] = useState<"" | OdevTuru>("");
  const [filtreDurum, setFiltreDurum] = useState<"" | OdevDurumu>("");
  const [islemde, setIslemde] = useState<string | null>(null);
  const [silOnay, setSilOnay] = useState<string | null>(null);

  // Atama modalı
  const [ataOdev, setAtaOdev] = useState<OdevOzet | null>(null);
  const [ataSiniflar, setAtaSiniflar] = useState<Set<string>>(new Set());
  const [ataOgrenciler, setAtaOgrenciler] = useState<Set<string>>(new Set());
  const [ataMesaj, setAtaMesaj] = useState<{ tur: "ok" | "hata"; yazi: string } | null>(
    null
  );
  const [ataYukleniyor, setAtaYukleniyor] = useState(false);

  // Sonuç modalı
  const [sonucOdev, setSonucOdev] = useState<OdevOzet | null>(null);
  const [sonuclar, setSonuclar] = useState<OdevSonucSatiri[] | null>(null);
  const [sonucHata, setSonucHata] = useState<string | null>(null);

  const verileriYukle = useCallback(async () => {
    setYukleniyor(true);
    setHata(null);
    const [odevYanit, sinifYanit, ogrYanit] = await Promise.all([
      ogretmenIstek("/odevler"),
      ogretmenIstek("/siniflar"),
      ogretmenIstek("/ogrenciler"),
    ]);
    if (!odevYanit.ok) setHata(odevYanit.mesaj || "Ödevler yüklenemedi.");
    else setOdevler((odevYanit.odevler as OdevOzet[]) || []);
    if (sinifYanit.ok) setSiniflar((sinifYanit.siniflar as SinifOzet[]) || []);
    if (ogrYanit.ok) setOgrenciler((ogrYanit.ogrenciler as OgrenciTakip[]) || []);
    setYukleniyor(false);
  }, []);

  useEffect(() => {
    void verileriYukle().then(() => {
      if (typeof window === "undefined") return;
      const ataId = new URLSearchParams(window.location.search).get("ata");
      if (!ataId) return;
      // Kaydet ve Ata akışından gelindiyse atama penceresini otomatik aç
      setOdevler((liste) => {
        const hedef = liste.find((o) => o.id === ataId);
        if (hedef) {
          setAtaOdev(hedef);
          setAtaSiniflar(new Set(hedef.sinifIdleri));
          setAtaOgrenciler(new Set());
          setAtaMesaj(null);
        }
        return liste;
      });
    });
  }, [verileriYukle]);

  const filtreli = useMemo(() => {
    return odevler.filter((o) => {
      if (filtreTur && o.tur !== filtreTur) return false;
      if (filtreDurum && o.durum !== filtreDurum) return false;
      return true;
    });
  }, [odevler, filtreTur, filtreDurum]);

  const ataAc = (o: OdevOzet) => {
    setAtaOdev(o);
    setAtaSiniflar(new Set(o.sinifIdleri));
    setAtaOgrenciler(new Set());
    setAtaMesaj(null);
  };

  // "Kaydet ve Ata" akışından gelen ?ata=... parametresini adres çubuğundan kaldır
  const ataParametresiniTemizle = () => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has("ata")) return;
    url.searchParams.delete("ata");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  };

  const ataKapat = () => {
    setAtaOdev(null);
    setAtaMesaj(null);
    ataParametresiniTemizle();
  };

  const sinifSecimDegistir = (id: string) => {
    setAtaSiniflar((eski) => {
      const yeni = new Set(eski);
      if (yeni.has(id)) yeni.delete(id);
      else yeni.add(id);
      return yeni;
    });
  };

  const ogrenciSecimDegistir = (id: string) => {
    setAtaOgrenciler((eski) => {
      const yeni = new Set(eski);
      if (yeni.has(id)) yeni.delete(id);
      else yeni.add(id);
      return yeni;
    });
  };

  // Seçili sınıflar + tek tek seçilen öğrencilerin toplamı
  const ataHedefSayisi = useMemo(() => {
    const hedef = new Set<string>();
    siniflar.forEach((s) => {
      if (ataSiniflar.has(s.id)) s.uyeler.forEach((u) => hedef.add(u.id));
    });
    ataOgrenciler.forEach((id) => hedef.add(id));
    return hedef.size;
  }, [ataSiniflar, ataOgrenciler, siniflar]);

  const atamayiKaydet = async () => {
    if (!ataOdev) return;
    if (ataHedefSayisi === 0) {
      setAtaMesaj({ tur: "hata", yazi: "En az bir sınıf veya öğrenci seçmelisin." });
      return;
    }
    setAtaYukleniyor(true);
    setAtaMesaj(null);
    const yanit = await ogretmenIstek("/odevler/ata", {
      method: "POST",
      body: {
        odevId: ataOdev.id,
        sinifIdler: Array.from(ataSiniflar),
        ogrenciIdler: Array.from(ataOgrenciler),
      },
    });
    setAtaYukleniyor(false);
    if (!yanit.ok) {
      setAtaMesaj({ tur: "hata", yazi: yanit.mesaj || "Ödev atanamadı." });
      return;
    }
    setAtaMesaj({ tur: "ok", yazi: yanit.mesaj || "Ödev atandı ve yayınlandı." });
    setMesaj({ tur: "ok", yazi: yanit.mesaj || "Ödev atandı." });
    ataParametresiniTemizle();
    await verileriYukle();
  };

  const sonucAc = async (o: OdevOzet) => {
    setSonucOdev(o);
    setSonuclar(null);
    setSonucHata(null);
    const yanit = await ogretmenIstek(
      `/odevler/sonuclar?odevId=${encodeURIComponent(o.id)}`
    );
    if (!yanit.ok) {
      setSonucHata(yanit.mesaj || "Sonuçlar yüklenemedi.");
      return;
    }
    setSonuclar((yanit.sonuclar as OdevSonucSatiri[]) || []);
  };

  const sonucKapat = () => {
    setSonucOdev(null);
    setSonuclar(null);
    setSonucHata(null);
  };

  const durumDegistir = async (o: OdevOzet, durum: OdevDurumu) => {
    setIslemde(o.id);
    setMesaj(null);
    const yanit = await ogretmenIstek("/odevler", {
      method: "PATCH",
      body: { id: o.id, durum },
    });
    setIslemde(null);
    if (!yanit.ok) {
      setMesaj({ tur: "hata", yazi: yanit.mesaj || "Durum güncellenemedi." });
      return;
    }
    setMesaj({ tur: "ok", yazi: yanit.mesaj || "Durum güncellendi." });
    await verileriYukle();
  };

  const odevSil = async (o: OdevOzet) => {
    setIslemde(o.id);
    setMesaj(null);
    const yanit = await ogretmenIstek(`/odevler?id=${encodeURIComponent(o.id)}`, {
      method: "DELETE",
    });
    setIslemde(null);
    setSilOnay(null);
    if (!yanit.ok) {
      setMesaj({ tur: "hata", yazi: yanit.mesaj || "Ödev silinemedi." });
      return;
    }
    setMesaj({ tur: "ok", yazi: yanit.mesaj || "Ödev silindi." });
    await verileriYukle();
  };

  const sonucOzet = useMemo(() => {
    if (!sonuclar || sonuclar.length === 0) return null;
    const tamamlanan = sonuclar.filter((s) => s.durum === "tamamlandi");
    const ort =
      tamamlanan.length > 0
        ? Math.round(
            tamamlanan.reduce((t, s) => t + (s.puan || 0), 0) / tamamlanan.length
          )
        : 0;
    return { toplam: sonuclar.length, tamamlanan: tamamlanan.length, ort };
  }, [sonuclar]);

  return (
    <div className="ogt-sayfa">
      <section className="ogt-baslik-alan">
        <div>
          <span className="eyebrow">ÖĞRETMEN PANELİ · ÖDEV & SINAVLARIM</span>
          <h1 className="h-sec ogt-h1">Ödev & Sınavlarım</h1>
          <p className="lead">
            Oluşturduğun ödev, etkinlik, çalışma kağıdı ve deneme sınavlarını
            buradan yönet: düzenle, sınıf veya öğrenciye ata, yayınla ve
            sonuçları takip et.
          </p>
        </div>
        <div className="row wrap">
          <button
            type="button"
            className="btn ghost btn-sm"
            onClick={() => void verileriYukle()}
            disabled={yukleniyor}
          >
            {yukleniyor ? "Yenileniyor…" : "↻ Yenile"}
          </button>
          <Link href="/ogretmen/odevler/olustur/" className="btn btn-primary btn-sm">
            ✚ Yeni Ödev / Sınav Oluştur
          </Link>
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
        <div className="ogt-filtre-grup">
          <div className="chips" role="group" aria-label="Türe göre filtrele">
            {TUR_FILTRELERI.map((t) => (
              <button
                key={t.deger || "tumu"}
                type="button"
                className={`chip ${filtreTur === t.deger ? "on" : ""}`}
                onClick={() => setFiltreTur(t.deger)}
              >
                {t.ad}
              </button>
            ))}
          </div>
          <div className="chips" role="group" aria-label="Duruma göre filtrele">
            {DURUM_FILTRELERI.map((d) => (
              <button
                key={d.deger || "tumu"}
                type="button"
                className={`chip ${filtreDurum === d.deger ? "on" : ""}`}
                onClick={() => setFiltreDurum(d.deger)}
              >
                {d.ad}
              </button>
            ))}
          </div>
          <span className="pill ink">{filtreli.length} kayıt</span>
        </div>
      </div>

      {yukleniyor && odevler.length === 0 ? (
        <div className="panel panel-pad">
          <p className="muted">Ödevler yükleniyor…</p>
        </div>
      ) : odevler.length === 0 ? (
        <div className="panel panel-pad ogt-bos buyuk">
          <b>Henüz hiç ödev veya sınav oluşturmadın.</b>
          <p>
            Zengin soru editörüyle ilk ödevini hazırla: çoktan seçmeli, doğru–yanlış,
            boşluk doldurma, eşleştirme ve kısa cevap soruları; yazı tipi, madde
            listesi, tablo ve görsel desteğiyle.
          </p>
          <Link href="/ogretmen/odevler/olustur/" className="btn btn-primary">
            ✚ İlk ödevini oluştur →
          </Link>
        </div>
      ) : filtreli.length === 0 ? (
        <div className="panel panel-pad ogt-bos">
          <b>Bu filtrelerle eşleşen ödev yok.</b>
          <p>Farklı bir tür veya durum filtresi seç.</p>
        </div>
      ) : (
        <div className="grid ogt-odev-grid">
          {filtreli.map((o) => (
            <div key={o.id} className="panel panel-pad ogt-odev-kart">
              <div className="between wrap" style={{ alignItems: "flex-start" }}>
                <div className="row wrap" style={{ gap: 8 }}>
                  <span className={turPillSinifi(o.tur)}>
                    {ODEV_TURLERI[o.tur]}
                  </span>
                  <span className={durumPillSinifi(o.durum)}>
                    {ODEV_DURUMLARI[o.durum]}
                  </span>
                  {o.ders && <span className="pill ink">{o.ders}</span>}
                </div>
                <span className="small muted">
                  {tarihKisa(o.guncellenmeTarihi)}
                </span>
              </div>

              <h2 className="ogt-odev-baslik">{o.baslik}</h2>
              {o.aciklama && <p className="small muted ogt-odev-aciklama">{o.aciklama}</p>}

              <div className="ogt-odev-metrikler">
                <div>
                  <b>{o.soruSayisi}</b>
                  <span>soru</span>
                </div>
                <div>
                  <b>{o.sureDk > 0 ? `${o.sureDk} dk` : "Süresiz"}</b>
                  <span>süre</span>
                </div>
                <div>
                  <b>
                    {o.tamamlayanSayisi}/{o.atamaSayisi}
                  </b>
                  <span>tamamlayan</span>
                </div>
                <div>
                  <b>{o.sinifSeviyesi || "—"}</b>
                  <span>seviye</span>
                </div>
              </div>

              <div className="ogt-odev-aksiyonlar">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => ataAc(o)}
                >
                  🎯 {o.atamaSayisi > 0 ? "Atamayı düzenle" : "Ata & Yayınla"}
                </button>
                <Link
                  href={`/ogretmen/odevler/olustur/?id=${encodeURIComponent(o.id)}`}
                  className="btn btn-sm"
                >
                  ✎ Düzenle
                </Link>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => void sonucAc(o)}
                  disabled={o.atamaSayisi === 0}
                  title={
                    o.atamaSayisi === 0
                      ? "Sonuçları görmek için önce ödevi atayın"
                      : "Öğrenci sonuçlarını gör"
                  }
                >
                  📊 Sonuçlar ({o.tamamlayanSayisi})
                </button>
                {o.durum === "yayinda" ? (
                  <button
                    type="button"
                    className="btn ghost btn-sm"
                    onClick={() => void durumDegistir(o, "arsiv")}
                    disabled={islemde === o.id}
                  >
                    Arşivle
                  </button>
                ) : o.durum === "taslak" ? (
                  <button
                    type="button"
                    className="btn ghost btn-sm"
                    onClick={() => void durumDegistir(o, "yayinda")}
                    disabled={islemde === o.id || o.atamaSayisi === 0}
                    title={
                      o.atamaSayisi === 0
                        ? "Yayınlamak için önce ödevi atayın"
                        : "Ödevi yayınla"
                    }
                  >
                    Yayınla
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn ghost btn-sm"
                    onClick={() => void durumDegistir(o, "taslak")}
                    disabled={islemde === o.id}
                  >
                    Taslağa al
                  </button>
                )}
                {silOnay === o.id ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-red btn-sm"
                      onClick={() => void odevSil(o)}
                      disabled={islemde === o.id}
                    >
                      {islemde === o.id ? "Siliniyor…" : "Eminim, sil"}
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
                    onClick={() => setSilOnay(o.id)}
                  >
                    🗑 Sil
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ---------------- Ata & Yayınla modalı ---------------- */}
      {ataOdev && (
        <div
          className="modal-bg"
          role="dialog"
          aria-modal="true"
          aria-label="Ödev ata ve yayınla"
          onClick={(e) => {
            if (e.target === e.currentTarget) ataKapat();
          }}
        >
          <div className="modal genis kaydir">
            <div className="modal-ust">
              <div>
                <p className="eyebrow ink">ÖDEV / SINAV ATA</p>
                <h3 style={{ margin: "8px 0 0" }}>{ataOdev.baslik}</h3>
                <p className="small muted" style={{ marginTop: 4 }}>
                  {ODEV_TURLERI[ataOdev.tur]} · {ataOdev.soruSayisi} soru
                  {ataOdev.sureDk > 0 ? ` · ${ataOdev.sureDk} dk` : ""}
                </p>
              </div>
              <button
                type="button"
                className="modal-kapat"
                onClick={ataKapat}
                aria-label="Kapat"
              >
                ✕
              </button>
            </div>

            {ataMesaj && (
              <div className={`auth-mesaj ${ataMesaj.tur}`} role="alert">
                {ataMesaj.yazi}
              </div>
            )}

            {siniflar.length === 0 && ogrenciler.length === 0 ? (
              <div className="ogt-bos">
                <b>Henüz sınıfın veya öğrencin yok.</b>
                <p>
                  Ödev atayabilmek için önce bir sınıf oluşturup öğrenci eklemelisin.
                </p>
                <Link href="/ogretmen/siniflar/" className="btn btn-primary btn-sm">
                  🏫 Sınıflara git
                </Link>
              </div>
            ) : (
              <>
                <div className="ogt-ata-bolum">
                  <h4 className="ogt-alt-baslik">Sınıflar / gruplar</h4>
                  {siniflar.length === 0 ? (
                    <p className="small muted">Henüz sınıf yok.</p>
                  ) : (
                    <div className="ogt-secim-grid">
                      {siniflar.map((s) => {
                        const secili = ataSiniflar.has(s.id);
                        return (
                          <label
                            key={s.id}
                            className={`ogt-secim-kart ${secili ? "secili" : ""}`}
                          >
                            <input
                              type="checkbox"
                              checked={secili}
                              onChange={() => sinifSecimDegistir(s.id)}
                            />
                            <span className="ogt-secim-icerik">
                              <b>{s.ad}</b>
                              <span>
                                {s.ogrenciSayisi} öğrenci · Kod: {s.katilimKodu}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="ogt-ata-bolum">
                  <h4 className="ogt-alt-baslik">
                    Tek tek öğrenciler ({ogrenciler.length})
                  </h4>
                  <p className="small muted" style={{ marginBottom: 10 }}>
                    Sınıf seçtiğinde o sınıftaki tüm öğrenciler otomatik dahil
                    olur. Sınıf dışında tek bir öğrenciye atamak için buradan seç.
                  </p>
                  {ogrenciler.length === 0 ? (
                    <p className="small muted">
                      Sınıflarına eklenmiş öğrenci yok.
                    </p>
                  ) : (
                    <div className="ogt-secim-grid">
                      {ogrenciler.map((o) => {
                        const sinifSecili = o.sinifIdleri.some((id) =>
                          ataSiniflar.has(id)
                        );
                        const secili = ataOgrenciler.has(o.id);
                        return (
                          <label
                            key={o.id}
                            className={`ogt-secim-kart ${
                              secili || sinifSecili ? "secili" : ""
                            }`}
                            title={
                              sinifSecili
                                ? "Bu öğrencinin sınıfı seçili olduğu için zaten dahil"
                                : ""
                            }
                          >
                            <input
                              type="checkbox"
                              checked={secili || sinifSecili}
                              disabled={sinifSecili}
                              onChange={() => ogrenciSecimDegistir(o.id)}
                            />
                            <span className="ogt-secim-icerik">
                              <b>
                                {o.ad} {o.soyad}
                              </b>
                              <span>
                                {o.siniflar.map((s) => s.ad).join(", ") ||
                                  "Sınıfsız"}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="ogt-ata-alt">
                  <span className="pill ink">
                    Seçilen öğrenci: {ataHedefSayisi}
                  </span>
                  <div className="row wrap">
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => void atamayiKaydet()}
                      disabled={ataYukleniyor || ataHedefSayisi === 0}
                    >
                      {ataYukleniyor
                        ? "Atanıyor…"
                        : "🎯 Ata ve Yayınla"}
                    </button>
                    <button type="button" className="btn ghost" onClick={ataKapat}>
                      Kapat
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ---------------- Sonuçlar modalı ---------------- */}
      {sonucOdev && (
        <div
          className="modal-bg"
          role="dialog"
          aria-modal="true"
          aria-label="Ödev sonuçları"
          onClick={(e) => {
            if (e.target === e.currentTarget) sonucKapat();
          }}
        >
          <div className="modal genis kaydir">
            <div className="modal-ust">
              <div>
                <p className="eyebrow ink">ÖDEV SONUÇLARI</p>
                <h3 style={{ margin: "8px 0 0" }}>{sonucOdev.baslik}</h3>
                {sonucOzet && (
                  <p className="small muted" style={{ marginTop: 4 }}>
                    {sonucOzet.tamamlanan}/{sonucOzet.toplam} öğrenci tamamladı ·
                    ortalama {sonucOzet.ort} puan
                  </p>
                )}
              </div>
              <button
                type="button"
                className="modal-kapat"
                onClick={sonucKapat}
                aria-label="Kapat"
              >
                ✕
              </button>
            </div>

            {sonucHata && <div className="auth-mesaj hata">{sonucHata}</div>}
            {!sonuclar && !sonucHata && <p className="muted">Sonuçlar yükleniyor…</p>}
            {sonuclar && sonuclar.length === 0 && (
              <p className="small muted">
                Bu ödev henüz kimseye atanmamış.
              </p>
            )}
            {sonuclar && sonuclar.length > 0 && (
              <div className="ogt-tablo-sar">
                <table className="ogt-tablo">
                  <thead>
                    <tr>
                      <th>Öğrenci</th>
                      <th>Sınıf</th>
                      <th>Durum</th>
                      <th>Doğru</th>
                      <th>Yanlış</th>
                      <th>Boş</th>
                      <th>Puan</th>
                      <th>Gönderim</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sonuclar.map((s) => (
                      <tr key={s.atamaId}>
                        <td>
                          <b>
                            {s.ad} {s.soyad}
                          </b>
                          <span className="ogt-hucre-alt">{s.eposta}</span>
                        </td>
                        <td>
                          <span className="pill blue">{s.sinifAd}</span>
                        </td>
                        <td>
                          {s.durum === "tamamlandi" ? (
                            <span className="pill green">Tamamlandı</span>
                          ) : (
                            <span className="pill">Bekliyor</span>
                          )}
                        </td>
                        <td className="mono">{s.dogru ?? "—"}</td>
                        <td className="mono">{s.yanlis ?? "—"}</td>
                        <td className="mono">{s.bos ?? "—"}</td>
                        <td className="mono">
                          {s.puan !== undefined ? (
                            <b>{s.puan} P</b>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="small muted">
                          {s.gonderimTarihi
                            ? tarihSaat(s.gonderimTarihi)
                            : `Atandı: ${tarihKisa(s.atamaTarihi)}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
