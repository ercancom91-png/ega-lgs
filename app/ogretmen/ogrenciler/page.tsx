"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  goreceliZaman,
  ogretmenIstek,
  tarihKisa,
  tarihSaat,
} from "@/lib/ogretmenApi";
import {
  ODEV_TURLERI,
  type OgrenciTakip,
  type OdevTuru,
  type SinifOzet,
} from "@/lib/ogretmenTipleri";

interface OgrenciDetay {
  ozet: OgrenciTakip;
  denemeler: {
    ad: string;
    tur: string;
    dogru: number;
    yanlis: number;
    bos: number;
    net: number;
    puan: number;
    tarih: string;
  }[];
  odevler: {
    atamaId: string;
    baslik: string;
    tur: string;
    durum: string;
    puan: number | null;
    dogru: number | null;
    yanlis: number | null;
    bos: number | null;
    atamaTarihi: string;
    gonderimTarihi: string | null;
  }[];
}

export default function OgretmenOgrencilerSayfasi() {
  const [ogrenciler, setOgrenciler] = useState<OgrenciTakip[]>([]);
  const [siniflar, setSiniflar] = useState<SinifOzet[]>([]);
  const [sinifId, setSinifId] = useState<string>("");
  const [q, setQ] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState<string | null>(null);

  const [detay, setDetay] = useState<OgrenciDetay | null>(null);
  const [detayYukleniyor, setDetayYukleniyor] = useState(false);
  const [detayHata, setDetayHata] = useState<string | null>(null);

  type DetaySekme = "genel" | "konu" | "deneme" | "plan";
  const [detaySekme, setDetaySekme] = useState<DetaySekme>("genel");
  const [otoAcik, setOtoAcik] = useState<"odev"|"sinav"|null>(null);
  const [otoAsama, setOtoAsama] = useState<"hazir"|"tarama"|"sonuc">("hazir");
  const [otoSoru, setOtoSoru] = useState(10);
  const [otoZorluk, setOtoZorluk] = useState("LGS Yeni Nesil");

  const yukle = useCallback(async () => {
    setYukleniyor(true);
    setHata(null);
    const [ogrYanit, sinifYanit] = await Promise.all([
      ogretmenIstek("/ogrenciler"),
      ogretmenIstek("/siniflar"),
    ]);
    if (!ogrYanit.ok) {
      setHata(ogrYanit.mesaj || "Öğrenciler yüklenemedi.");
    } else {
      setOgrenciler((ogrYanit.ogrenciler as OgrenciTakip[]) || []);
    }
    if (sinifYanit.ok) {
      setSiniflar((sinifYanit.siniflar as SinifOzet[]) || []);
    }
    setYukleniyor(false);
  }, []);

  useEffect(() => {
    void yukle();
  }, [yukle]);

  const filtreli = useMemo(() => {
    const arama = q.trim().toLocaleLowerCase("tr-TR");
    return ogrenciler.filter((o) => {
      if (sinifId && !o.sinifIdleri.includes(sinifId)) return false;
      if (!arama) return true;
      return `${o.ad} ${o.soyad} ${o.eposta}`
        .toLocaleLowerCase("tr-TR")
        .includes(arama);
    });
  }, [ogrenciler, q, sinifId]);

  const detayAc = async (id: string) => {
    setDetay(null);
    setDetayHata(null);
    setDetayYukleniyor(true);
    const yanit = await ogretmenIstek(`/ogrenciler?id=${encodeURIComponent(id)}`);
    setDetayYukleniyor(false);
    if (!yanit.ok) {
      setDetayHata(yanit.mesaj || "Öğrenci detayı yüklenemedi.");
      return;
    }
    setDetay({
      ozet: yanit.ozet as OgrenciTakip,
      denemeler: (yanit.denemeler as OgrenciDetay["denemeler"]) || [],
      odevler: (yanit.odevler as OgrenciDetay["odevler"]) || [],
    });
  };

  const detayKapat = () => {
    setDetay(null);
    setDetayHata(null);
  };

  return (
    <div className="ogt-sayfa">
      <section className="ogt-baslik-alan">
        <div>
          <span className="eyebrow">ÖĞRETMEN PANELİ · ÖĞRENCİ TAKİBİ</span>
          <h1 className="h-sec ogt-h1">Öğrenci Takibi</h1>
          <p className="lead">
            Sınıflarındaki öğrencilerin çözdüğü soru, doğru–yanlış, net, deneme
            puanları ve ödev tamamlama durumlarını karşılaştır; detay için bir
            öğrenciyi seç.
          </p>
        </div>
        <div className="row wrap">
          <button
            type="button"
            className="btn ghost sm"
            onClick={() => void yukle()}
            disabled={yukleniyor}
          >
            {yukleniyor ? "Yenileniyor…" : "↻ Yenile"}
          </button>
          <Link href="/ogretmen/siniflar/" className="btn btn-sm">
            🏫 Sınıfları yönet
          </Link>
        </div>
      </section>

      {hata && (
        <div className="auth-mesaj hata" role="alert">
          {hata}
        </div>
      )}

      <div className="panel panel-pad" style={{ marginBottom: 22 }}>
        <div className="ogt-filtre-satir">
          <div className="form-alan" style={{ flex: "1 1 240px" }}>
            <label htmlFor="ogr-arama">Öğrenci ara</label>
            <input
              id="ogr-arama"
              type="search"
              placeholder="Ad, soyad veya e-posta…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="form-alan" style={{ flex: "0 1 260px" }}>
            <label htmlFor="ogr-sinif">Sınıf / grup</label>
            <select
              id="ogr-sinif"
              value={sinifId}
              onChange={(e) => setSinifId(e.target.value)}
            >
              <option value="">Tüm sınıflar</option>
              {siniflar.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.ad} ({s.ogrenciSayisi})
                </option>
              ))}
            </select>
          </div>
          <span className="pill ink">
            {filtreli.length} / {ogrenciler.length} öğrenci
          </span>
        </div>
      </div>

      {yukleniyor && ogrenciler.length === 0 ? (
        <div className="panel panel-pad">
          <p className="muted">Öğrenciler yükleniyor…</p>
        </div>
      ) : ogrenciler.length === 0 ? (
        <div className="panel panel-pad ogt-bos buyuk">
          <b>Henüz sınıflarında öğrenci yok.</b>
          <p>
            Öğrenci takibinin başlaması için önce bir sınıf / grup oluştur;
            ardından öğrenciler katılım koduyla sınıfa katılabilir ya da
            öğrencileri e-posta adresleriyle ekleyebilirsin.
          </p>
          <Link href="/ogretmen/siniflar/" className="btn btn-primary">
            🏫 Sınıf oluştur ve öğrenci ekle →
          </Link>
        </div>
      ) : filtreli.length === 0 ? (
        <div className="panel panel-pad ogt-bos">
          <b>Aramanla eşleşen öğrenci yok.</b>
          <p>Farklı bir isim, e-posta veya sınıf filtresi dene.</p>
        </div>
      ) : (
        <>
          <div className="panel panel-pad" style={{ marginBottom: 22 }}>
            <div className="between wrap" style={{ marginBottom: 14, gap: 10 }}>
              <h3 style={{ margin: 0, fontSize: 20, fontFamily: "var(--font-display)" }}>Sınıf Performans Özeti</h3>
              <span className="pill acc">{filtreli.length} öğrenci</span>
            </div>
            <div className="ogr-bar-chart ogr-bar-chart-compact">
              {filtreli.slice(0, 12).map((o) => {
                const yuzde = o.basariYuzde || 0;
                const renk = yuzde >= 70 ? "var(--green)" : yuzde >= 45 ? "var(--acc)" : "#ff6b6b";
                return (
                  <div key={o.id} className="ogr-bar-col">
                    <div className="ogr-bar-track" title={`${o.ad} ${o.soyad}: %${yuzde}`}>
                      <div className="ogr-bar-fill" style={{ height: `${Math.max(6, yuzde)}%`, background: renk }} />
                    </div>
                    <span className="ogr-bar-val">%{yuzde}</span>
                    <span className="ogr-bar-name">{o.ad}</span>
                  </div>
                );
              })}
            </div>
          </div>
        <div className="panel ogt-tablo-panel">
          <div className="ogt-tablo-sar">
            <table className="ogt-tablo">
              <thead>
                <tr>
                  <th>Öğrenci</th>
                  <th>Sınıflar</th>
                  <th title="Çözülen toplam soru">Çözülen</th>
                  <th title="Doğru / Yanlış / Boş">D / Y / B</th>
                  <th>Net</th>
                  <th>Başarı</th>
                  <th title="Deneme sayısı · en iyi puan">Deneme</th>
                  <th title="Tamamlanan / atanan ödev">Ödev</th>
                  <th>Son Aktivite</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtreli.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <div className="row" style={{ gap: 10 }}>
                        <span className="ogt-avatar">
                          {o.foto ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={o.foto} alt={o.ad} className="avatar-img" />
                          ) : (
                            `${o.ad.slice(0, 1)}${o.soyad.slice(0, 1)}`.toUpperCase()
                          )}
                        </span>
                        <div className="ogt-ogr-ad">
                          <b>
                            {o.ad} {o.soyad}
                          </b>
                          <span>{o.eposta}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="ogt-etiket-grup">
                        {o.siniflar.map((s) => (
                          <span key={s.id} className="pill blue">
                            {s.ad}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="mono">{o.cozulenSoru}</td>
                    <td className="mono">
                      <span style={{ color: "var(--green)" }}>{o.dogru}</span> /{" "}
                      <span style={{ color: "var(--red-soft)" }}>{o.yanlis}</span> /{" "}
                      <span className="muted">{o.bos}</span>
                    </td>
                    <td className="mono">
                      <b>{o.net}</b>
                    </td>
                    <td>
                      <span className={`pill ${o.basariYuzde >= 60 ? "green" : o.basariYuzde >= 40 ? "acc" : "red"}`}>
                        %{o.basariYuzde}
                      </span>
                    </td>
                    <td className="mono">
                      {o.denemeSayisi}
                      {o.denemeSayisi > 0 ? (
                        <span className="ogt-hucre-alt">en iyi {o.enIyiPuan} P</span>
                      ) : null}
                    </td>
                    <td className="mono">
                      {o.tamamlananOdev} / {o.atananOdev}
                    </td>
                    <td className="small muted">{goreceliZaman(o.sonAktivite)}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => void detayAc(o.id)}
                      >
                        Detay →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}

      {(detay || detayYukleniyor || detayHata) && (
        <div
          className="modal-bg"
          role="dialog"
          aria-modal="true"
          aria-label="Öğrenci detayı"
          onClick={(e) => {
            if (e.target === e.currentTarget) detayKapat();
          }}
        >
          <div className="modal genis kaydir">
            <div className="modal-ust">
              <div>
                <p className="eyebrow ink">ÖĞRENCİ DETAYI</p>
                <h3 style={{ margin: "8px 0 0" }}>
                  {detay
                    ? `${detay.ozet.ad} ${detay.ozet.soyad}`
                    : "Yükleniyor…"}
                </h3>
              </div>
              <button
                type="button"
                className="modal-kapat"
                onClick={detayKapat}
                aria-label="Kapat"
              >
                ✕
              </button>
            </div>

            {detayHata && <div className="auth-mesaj hata">{detayHata}</div>}

            {detayYukleniyor && !detay && <p className="muted">Öğrenci bilgileri yükleniyor…</p>}

            {detay && (
              <>
                <div className="ogt-detay-ust">
                  <span className="ogt-avatar buyuk">
                    {detay.ozet.foto ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={detay.ozet.foto} alt={detay.ozet.ad} className="avatar-img" />
                    ) : (
                      `${detay.ozet.ad.slice(0, 1)}${detay.ozet.soyad.slice(0, 1)}`.toUpperCase()
                    )}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <b>{detay.ozet.ad} {detay.ozet.soyad}</b>
                    <p className="small muted">{detay.ozet.eposta}</p>
                    <div className="ogt-etiket-grup" style={{ marginTop: 6 }}>
                      {detay.ozet.siniflar.map((s) => (
                        <span key={s.id} className="pill blue">{s.ad}</span>
                      ))}
                      <span className={`pill ${detay.ozet.basariYuzde >= 70 ? "green" : detay.ozet.basariYuzde >= 45 ? "acc" : "red"}`}>
                        {detay.ozet.basariYuzde >= 70 ? "Güçlü" : detay.ozet.basariYuzde >= 45 ? "Gelişiyor" : "Risk"}
                      </span>
                    </div>
                  </div>
                  <div className="ogt-detay-meta">
                    <span>Kayıt: {tarihKisa(detay.ozet.kayitTarihi)}</span>
                    <span>Son aktivite: {goreceliZaman(detay.ozet.sonAktivite)}</span>
                    <span>Günlük seri: {detay.ozet.seri} gün</span>
                  </div>
                </div>

                <div className="row wrap" style={{ gap: 8, margin: "0 0 16px" }}>
                  {([
                    ["genel","Genel Bakış"],
                    ["konu","Konu Eksikleri"],
                    ["deneme","Sınav & Deneme"],
                    ["plan","Ödev & Plan"],
                  ] as const).map(([id,ad]) => (
                    <button key={id} type="button" className={`chip ${detaySekme===id?"on":""}`} onClick={() => setDetaySekme(id)}>{ad}</button>
                  ))}
                  <div style={{ marginLeft: "auto", display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => { setOtoAsama("hazir"); setOtoAcik("odev"); }}>✨ Otomatik Ödev</button>
                    <button type="button" className="btn btn-sm" onClick={() => { setOtoAsama("hazir"); setOtoAcik("sinav"); }}>📝 Otomatik Sınav</button>
                  </div>
                </div>

                {detaySekme === "genel" && (
                  <>
                    <div className="grid g-4" style={{ marginBottom: 18 }}>
                      <div className="ogt-mini-kpi"><b>{detay.ozet.cozulenSoru}</b><span>Çözülen soru</span></div>
                      <div className="ogt-mini-kpi"><b>%{detay.ozet.basariYuzde}</b><span>Başarı ({detay.ozet.dogru}D · {detay.ozet.yanlis}Y · {detay.ozet.bos}B)</span></div>
                      <div className="ogt-mini-kpi"><b>{detay.ozet.net}</b><span>Toplam net</span></div>
                      <div className="ogt-mini-kpi"><b>{detay.ozet.enIyiPuan || "—"}</b><span>En iyi puan ({detay.ozet.denemeSayisi} deneme)</span></div>
                    </div>
                    <div className="grid g-2">
                      <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
                        <h4 className="ogt-alt-baslik" style={{ marginTop: 0 }}>Başarı Dağılımı</h4>
                        <div className="ogr-donut-wrap">
                          <svg className="ogr-donut" viewBox="0 0 120 120" aria-label="Başarı">
                            <circle cx="60" cy="60" r="52" fill="none" stroke="#232327" strokeWidth="12" />
                            <circle cx="60" cy="60" r="52" fill="none" stroke="var(--acc)" strokeWidth="12" strokeDasharray={`${Math.round(327 * Math.min(100, detay.ozet.basariYuzde) / 100)} 327`} strokeLinecap="butt" transform="rotate(-90 60 60)" className="ogr-donut-val" />
                            <text x="60" y="56" textAnchor="middle" className="ogr-donut-big">%{detay.ozet.basariYuzde}</text>
                            <text x="60" y="74" textAnchor="middle" className="ogr-donut-sm">başarı</text>
                          </svg>
                          <div className="ogr-donut-meta">
                            <div className="ogr-mini-kart"><span className="small muted">Doğru</span><b style={{ color: "var(--green)" }}>{detay.ozet.dogru}</b></div>
                            <div className="ogr-mini-kart"><span className="small muted">Yanlış / Boş</span><b style={{ color: "#ff8082" }}>{detay.ozet.yanlis} / {detay.ozet.bos}</b></div>
                          </div>
                        </div>
                      </div>
                      <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
                        <h4 className="ogt-alt-baslik" style={{ marginTop: 0 }}>Hızlı Özet</h4>
                        <ul className="ogr-oneri-liste">
                          <li><span className="ogr-renk-nokta" style={{ background: "var(--acc)" }} /><span>Tamamlanan ödev: <b>{detay.ozet.tamamlananOdev}/{detay.ozet.atananOdev}</b></span></li>
                          <li><span className="ogr-renk-nokta" style={{ background: "var(--green)" }} /><span>Son aktivite: <b>{goreceliZaman(detay.ozet.sonAktivite)}</b></span></li>
                          <li><span className="ogr-renk-nokta" style={{ background: "#ff8082" }} /><span>Öncelik: <b>{detay.ozet.basariYuzde < 50 ? "Temel konu takviyesi" : "Yeni nesil soru pratiği"}</b></span></li>
                        </ul>
                      </div>
                    </div>
                  </>
                )}

                {detaySekme === "konu" && (
                  <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
                    <h4 className="ogt-alt-baslik" style={{ marginTop: 0 }}>Konu ve Soru Tipi Öncelikleri</h4>
                    <div className="stack" style={{ gap: 10 }}>
                      {[
                        { ad: "Matematik · Cebirsel İfadeler", yuzde: Math.max(20, Math.min(95, detay.ozet.basariYuzde - 18)), not: "Yeni nesil sorularda hata yüksek" },
                        { ad: "Fen Bilimleri · Basınç / Kuvvet", yuzde: Math.max(20, Math.min(95, detay.ozet.basariYuzde - 8)), not: "Grafik yorumlama pratiği önerilir" },
                        { ad: "Türkçe · Paragraf / Anlam", yuzde: Math.max(20, Math.min(95, detay.ozet.basariYuzde + 8)), not: "Güçlü alan, hız korunmalı" },
                        { ad: "İnkılap · Kavram Bilgisi", yuzde: Math.max(20, Math.min(95, detay.ozet.basariYuzde - 3)), not: "Tekrar ve soru çözümü dengeli" },
                      ].map((k) => (
                        <div key={k.ad} className="ogr-ders-satir">
                          <div className="between" style={{ gap: 10 }}>
                            <div>
                              <b style={{ fontSize: 13 }}>{k.ad}</b>
                              <div className="small muted">{k.not}</div>
                            </div>
                            <span className={`pill ${k.yuzde >= 70 ? "green" : k.yuzde >= 45 ? "acc" : "red"}`}>%{k.yuzde}</span>
                          </div>
                          <div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${k.yuzde}%`, background: k.yuzde >= 70 ? "var(--green)" : k.yuzde >= 45 ? "var(--acc)" : "#ff6b6b" }} /></div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {detaySekme === "deneme" && (
                  <div className="grid g-2">
                    <div>
                      <h4 className="ogt-alt-baslik">Son denemeler</h4>
                      {detay.denemeler.length === 0 ? (
                        <p className="small muted">Henüz deneme sonucu yok.</p>
                      ) : (
                        <div className="ogr-bar-chart ogr-bar-chart-compact" style={{ minHeight: 180, marginBottom: 12 }}>
                          {detay.denemeler.slice(0, 6).reverse().map((d, i) => (
                            <div key={i} className="ogr-bar-col">
                              <div className="ogr-bar-track" style={{ height: 130 }} title={`${d.ad}: ${Math.round(d.puan)}`}>
                                <div className="ogr-bar-fill" style={{ height: `${Math.max(8, (d.puan / 500) * 100)}%`, background: "var(--acc)" }} />
                              </div>
                              <span className="ogr-bar-val">{Math.round(d.puan)}</span>
                              <span className="ogr-bar-name">{i + 1}.D</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {detay.denemeler.length > 0 && (
                        <div className="ogt-liste">
                          {detay.denemeler.map((d, i) => (
                            <div key={i} className="ogt-satir-kart">
                              <div>
                                <b>{d.ad}</b>
                                <span>{tarihKisa(d.tarih)} · {d.dogru}D {d.yanlis}Y {d.bos}B · Net {d.net}</span>
                              </div>
                              <span className="pill acc">{Math.round(d.puan)} P</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
                      <h4 className="ogt-alt-baslik" style={{ marginTop: 0 }}>Deneme Yorumu</h4>
                      <ul className="ogr-oneri-liste">
                        <li><span className="ogr-renk-nokta" style={{ background: "var(--acc)" }} /><span>En iyi puan: <b>{detay.ozet.enIyiPuan || "—"}</b></span></li>
                        <li><span className="ogr-renk-nokta" style={{ background: "var(--green)" }} /><span>Net ortalaması: <b>{detay.ozet.net}</b></span></li>
                        <li><span className="ogr-renk-nokta" style={{ background: "#ff8082" }} /><span>Odak: <b>Yanlış/boş azaltma ve süre yönetimi</b></span></li>
                      </ul>
                    </div>
                  </div>
                )}

                {detaySekme === "plan" && (
                  <div className="grid g-2">
                    <div>
                      <h4 className="ogt-alt-baslik">Ödev & sınav durumu</h4>
                      {detay.odevler.length === 0 ? (
                        <p className="small muted">Bu öğretmen tarafından atanmış ödev yok.</p>
                      ) : (
                        <div className="ogt-liste">
                          {detay.odevler.map((o) => (
                            <div key={o.atamaId} className="ogt-satir-kart">
                              <div>
                                <b>{o.baslik}</b>
                                <span>{ODEV_TURLERI[o.tur as OdevTuru] || "Ödev"} · {o.durum === "tamamlandi" ? `Gönderildi: ${tarihSaat(o.gonderimTarihi)}` : `Atandı: ${tarihKisa(o.atamaTarihi)}`}</span>
                              </div>
                              {o.durum === "tamamlandi" ? (
                                <span className="pill green">{o.puan ?? 0} P</span>
                              ) : (
                                <span className="pill">Bekliyor</span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
                      <h4 className="ogt-alt-baslik" style={{ marginTop: 0 }}>Otomatik Plan Önerisi</h4>
                      <p className="small muted" style={{ lineHeight: 1.75 }}>
                        Öğrencinin mevcut başarısına göre <b>{detay.ozet.basariYuzde < 60 ? "temel pekiştirme + kısa deneme" : "yeni nesil ağırlıklı deneme"}</b> önerilir.
                      </p>
                      <div className="row wrap" style={{ marginTop: 14 }}>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => { setOtoAsama("hazir"); setOtoAcik("odev"); }}>✨ Otomatik Ödev Oluştur</button>
                        <button type="button" className="btn btn-sm" onClick={() => { setOtoAsama("hazir"); setOtoAcik("sinav"); }}>📝 Otomatik Sınav Oluştur</button>
                      </div>
                    </div>
                  </div>
                )}

                {otoAcik && (
                  <div className="panel panel-pad" style={{ marginTop: 18, borderColor: "rgba(255,212,0,.35)", background: "rgba(255,212,0,.04)" }}>
                    <div className="between wrap" style={{ gap: 10, marginBottom: 10 }}>
                      <b>{otoAcik === "sinav" ? "📝 Otomatik Sınav Oluştur" : "✨ Otomatik Ödev Oluştur"}</b>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOtoAcik(null)}>Kapat</button>
                    </div>
                    <p className="small muted" style={{ marginBottom: 12 }}>{detay.ozet.ad} için eksiklere göre kişiselleştirilmiş taslak.</p>
                    {otoAsama === "hazir" && (
                      <div className="stack" style={{ gap: 10 }}>
                        <label className="stack" style={{ gap: 6 }}><span className="small muted">Zorluk</span>
                          <select value={otoZorluk} onChange={(e) => setOtoZorluk(e.target.value)}><option>Temel</option><option>Orta</option><option>LGS Yeni Nesil</option></select>
                        </label>
                        <label className="stack" style={{ gap: 6 }}><span className="small muted">Soru sayısı: {otoSoru}</span>
                          <input type="range" min={5} max={30} value={otoSoru} onChange={(e) => setOtoSoru(Number(e.target.value))} />
                        </label>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => { setOtoAsama("tarama"); setTimeout(() => setOtoAsama("sonuc"), 900); }}>Eksikleri Analiz Et ve Oluştur</button>
                      </div>
                    )}
                    {otoAsama === "tarama" && (
                      <div><div className="ogt-tarama"><span /></div><p className="small muted" style={{ marginTop: 10 }}>Eksik konular analiz ediliyor...</p></div>
                    )}
                    {otoAsama === "sonuc" && (
                      <div className="stack" style={{ gap: 10 }}>
                        <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
                          <b>{detay.ozet.ad} {detay.ozet.soyad} · {otoAcik === "sinav" ? "Mini Sınav" : "Ödev Paketi"}</b>
                          <p className="small muted" style={{ marginTop: 6 }}>{otoSoru} soru · {otoZorluk} · Odak: {detay.ozet.basariYuzde < 50 ? "temel kazanımlar" : "yeni nesil karma"}</p>
                        </div>
                        <div className="row wrap">
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => { setOtoAcik(null); setOtoAsama("hazir"); alert("Plan taslağı oluşturuldu. (Demo)"); }}>Kaydet</button>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOtoAsama("hazir")}>Düzenle</button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
