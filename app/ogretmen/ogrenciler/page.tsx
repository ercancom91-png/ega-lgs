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
                  <div>
                    <b>
                      {detay.ozet.ad} {detay.ozet.soyad}
                    </b>
                    <p className="small muted">{detay.ozet.eposta}</p>
                    <div className="ogt-etiket-grup" style={{ marginTop: 6 }}>
                      {detay.ozet.siniflar.map((s) => (
                        <span key={s.id} className="pill blue">
                          {s.ad}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="ogt-detay-meta">
                    <span>Kayıt: {tarihKisa(detay.ozet.kayitTarihi)}</span>
                    <span>Son aktivite: {goreceliZaman(detay.ozet.sonAktivite)}</span>
                    <span>Günlük seri: {detay.ozet.seri} gün</span>
                  </div>
                </div>

                <div className="grid g-4" style={{ marginBottom: 18 }}>
                  <div className="ogt-mini-kpi">
                    <b>{detay.ozet.cozulenSoru}</b>
                    <span>Çözülen soru</span>
                  </div>
                  <div className="ogt-mini-kpi">
                    <b>%{detay.ozet.basariYuzde}</b>
                    <span>
                      Doğru oranı ({detay.ozet.dogru}D · {detay.ozet.yanlis}Y ·{" "}
                      {detay.ozet.bos}B)
                    </span>
                  </div>
                  <div className="ogt-mini-kpi">
                    <b>{detay.ozet.enIyiPuan || "—"}</b>
                    <span>En iyi deneme puanı ({detay.ozet.denemeSayisi} deneme)</span>
                  </div>
                  <div className="ogt-mini-kpi">
                    <b>
                      {detay.ozet.tamamlananOdev} / {detay.ozet.atananOdev}
                    </b>
                    <span>Tamamlanan ödev</span>
                  </div>
                </div>

                <div className="grid g-2">
                  <div>
                    <h4 className="ogt-alt-baslik">Son denemeler</h4>
                    {detay.denemeler.length === 0 ? (
                      <p className="small muted">Henüz deneme sonucu yok.</p>
                    ) : (
                      <div className="ogt-liste">
                        {detay.denemeler.map((d, i) => (
                          <div key={i} className="ogt-satir-kart">
                            <div>
                              <b>{d.ad}</b>
                              <span>
                                {tarihKisa(d.tarih)} · {d.dogru}D {d.yanlis}Y{" "}
                                {d.bos}B · Net {d.net}
                              </span>
                            </div>
                            <span className="pill acc">{Math.round(d.puan)} P</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <h4 className="ogt-alt-baslik">Ödev & sınav durumu</h4>
                    {detay.odevler.length === 0 ? (
                      <p className="small muted">
                        Bu öğretmen tarafından atanmış ödev yok.
                      </p>
                    ) : (
                      <div className="ogt-liste">
                        {detay.odevler.map((o) => (
                          <div key={o.atamaId} className="ogt-satir-kart">
                            <div>
                              <b>{o.baslik}</b>
                              <span>
                                {ODEV_TURLERI[o.tur as OdevTuru] || "Ödev"} ·{" "}
                                {o.durum === "tamamlandi"
                                  ? `Gönderildi: ${tarihSaat(o.gonderimTarihi)}`
                                  : `Atandı: ${tarihKisa(o.atamaTarihi)}`}
                              </span>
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
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
