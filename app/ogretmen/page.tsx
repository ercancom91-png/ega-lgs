"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  goreceliZaman,
  ogretmenIstek,
  ogretmenOturumAl,
  type OgretmenProfili,
} from "@/lib/ogretmenApi";
import {
  ODEV_TURLERI,
  type OdevTuru,
  type OgrenciTakip,
  type SinifOzet,
} from "@/lib/ogretmenTipleri";

interface OzetYanit {
  ok: boolean;
  mesaj?: string;
  ogretmenSayilari?: {
    ogrenciSayisi: number;
    sinifSayisi: number;
    odevSayisi: number;
    yayindaSayisi: number;
    atamaSayisi: number;
    tamamlananSayisi: number;
    tamamlanmaYuzde: number;
  };
  siniflar?: SinifOzet[];
  sonGonderimler?: {
    atamaId: string;
    ogrenciAd: string;
    odevBaslik: string;
    odevTur: OdevTuru;
    puan: number;
    dogru: number;
    yanlis: number;
    bos: number;
    tarih: string;
  }[];
  enIyiOgrenciler?: Pick<
    OgrenciTakip,
    | "id"
    | "ad"
    | "soyad"
    | "foto"
    | "cozulenSoru"
    | "dogru"
    | "net"
    | "basariYuzde"
    | "tamamlananOdev"
  >[];
}

export default function OgretmenGenelBakis() {
  const [ogretmen, setOgretmen] = useState<OgretmenProfili | null>(null);
  const [veri, setVeri] = useState<OzetYanit | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState<string | null>(null);
  type AnalizTur = "ozet" | "oneriler" | "odev" | "eksikKonular";
  const [analizTur, setAnalizTur] = useState<AnalizTur>("ozet");

  const yukle = useCallback(async () => {
    setYukleniyor(true);
    setHata(null);
    const yanit = (await ogretmenIstek("/ozet")) as unknown as OzetYanit;
    if (!yanit.ok) {
      setHata(yanit.mesaj || "Özet yüklenemedi.");
      setVeri(null);
    } else {
      setVeri(yanit);
    }
    setYukleniyor(false);
  }, []);

  useEffect(() => {
    setOgretmen(ogretmenOturumAl()?.ogretmen || null);
    void yukle();
  }, [yukle]);

  const say = veri?.ogretmenSayilari;
  const siniflar = veri?.siniflar || [];
  const gonderimler = veri?.sonGonderimler || [];
  const ogrenciler = veri?.enIyiOgrenciler || [];
  const enDusukOgrenci = ogrenciler.length
    ? ogrenciler.reduce((m, o) => (o.basariYuzde < m.basariYuzde ? o : m))
    : null;
  const dusukOgrenciler = ogrenciler
    ? [...ogrenciler].sort((a, b) => a.basariYuzde - b.basariYuzde).slice(0, 6)
    : [];

  return (
    <div className="ogt-sayfa">
      <section className="ogt-baslik-alan">
        <div>
          <span className="eyebrow">ÖĞRETMEN PANELİ · GENEL BAKIŞ</span>
          <h1 className="h-sec ogt-h1">
            Merhaba {ogretmen ? `${ogretmen.ad} ${ogretmen.soyad}` : "Öğretmen"}
          </h1>
          <p className="lead">
            Sınıflarını, öğrencilerini ve ödevlerini buradan yönet.
            {ogretmen?.brans ? ` Branş: ${ogretmen.brans}.` : ""}
            {ogretmen?.okul ? ` ${ogretmen.okul}.` : ""}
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
            🏫 Sınıf Oluştur
          </Link>
          <Link href="/ogretmen/odevler/olustur/" className="btn btn-primary btn-sm">
            ✚ Yeni Ödev / Sınav Oluştur
          </Link>
        </div>
      </section>

      {hata && (
        <div className="auth-mesaj hata" role="alert">
          {hata}{" "}
          <Link href="/ogretmen/giris/" style={{ textDecoration: "underline" }}>
            Giriş sayfasına dön
          </Link>
        </div>
      )}

      <div className="grid g-4" style={{ marginBottom: 22 }}>
        <div className="kpi">
          <div className="v">{yukleniyor && !say ? "…" : say?.ogrenciSayisi ?? 0}</div>
          <div className="k">Öğrenci (sınıflarında)</div>
        </div>
        <div className="kpi">
          <div className="v">{yukleniyor && !say ? "…" : say?.sinifSayisi ?? 0}</div>
          <div className="k">Sınıf / Grup</div>
        </div>
        <div className="kpi">
          <div className="v">{yukleniyor && !say ? "…" : say?.odevSayisi ?? 0}</div>
          <div className="k">
            Ödev & Sınav {say ? `· ${say.yayindaSayisi} yayında` : ""}
          </div>
        </div>
        <div className="kpi">
          <div className="v">
            {yukleniyor && !say ? "…" : `%${say?.tamamlanmaYuzde ?? 0}`}
          </div>
          <div className="k">
            Tamamlanma {say ? `· ${say.tamamlananSayisi}/${say.atamaSayisi} gönderim` : ""}
          </div>
        </div>
      </div>

      {/* ANALİZ SEÇENEK: öğretmenin istemesine göre özet veya öneriler */}
      <div className="panel panel-pad" style={{ marginBottom: 22 }}>
        <div className="between wrap" style={{ marginBottom: 14, gap: 12 }}>
          <div>
            <p className="eyebrow">ANALİZ SEÇENEK</p>
            <h2 className="ogt-panel-baslik">Özet · Öneriler · Ödevler · Eksik Konular</h2>
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            <button
              type="button"
              className={`chip ${analizTur === "ozet" ? "on" : ""}`}
              onClick={() => setAnalizTur("ozet")}
            >
              Özet
            </button>
            <button
              type="button"
              className={`chip ${analizTur === "oneriler" ? "on" : ""}`}
              onClick={() => setAnalizTur("oneriler")}
            >
              Öneriler
            </button>
            <button
              type="button"
              className={`chip ${analizTur === "odev" ? "on" : ""}`}
              onClick={() => setAnalizTur("odev")}
            >
              Ödevler
            </button>
            <button
              type="button"
              className={`chip ${analizTur === "eksikKonular" ? "on" : ""}`}
              onClick={() => setAnalizTur("eksikKonular")}
            >
              Eksik Konular
            </button>
          </div>
        </div>
        {analizTur === "ozet" ? (
          <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8 }}>
            <li>Toplam öğrenci: <b>{say?.ogrenciSayisi ?? 0}</b></li>
            <li>Toplam sınıf / grup: <b>{say?.sinifSayisi ?? 0}</b></li>
            <li>
              Ödev &amp; sınav: <b>{say?.odevSayisi ?? 0}</b>
              {say ? ` · ${say.yayindaSayisi} yayında` : ""}
            </li>
            <li>
              Gönderim: <b>{say?.tamamlananSayisi ?? 0}/{say?.atamaSayisi ?? 0}</b>
            </li>
            <li>
              Tamamlanma:{" "}
              {say && say.atamaSayisi > 0
                ? `%${say.tamamlanmaYuzde}`
                : "—"}
            </li>
            <li>
              Son gönderilen ödev: <b>{gonderimler.length}</b>
            </li>
            <li>
              Öne çıkan öğrenci: <b>{ogrenciler.length ? `${ogrenciler[0].ad} ${ogrenciler[0].soyad}` : "—"}</b>
            </li>
          </ul>
        ) : analizTur === "oneriler" ? (
          <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8 }}>
            <li>
              Gönderim tamamlanması:{" "}
              {say && say.atamaSayisi > 0
                ? `%${say.tamamlanmaYuzde} (${say.tamamlananSayisi}/${say.atamaSayisi})`
                : "Henüz gönderim yok."}
            </li>
            <li>
              Eksik gönderim sayısı:{" "}
              {say ? Math.max(0, (say.atamaSayisi ?? 0) - (say.tamamlananSayisi ?? 0)) : 0}
            </li>
            <li>Sınıf / grup sayısı: <b>{say?.sinifSayisi ?? 0}</b></li>
            <li>
              Atanmamış ödev:{" "}
              {say && say.odevSayisi > say.yayindaSayisi
                ? Math.max(0, (say.odevSayisi ?? 0) - (say.yayindaSayisi ?? 0))
                : 0}
            </li>
            {enDusukOgrenci ? (
              <li>
                En düşük başarı:{" "}
                <b>%{enDusukOgrenci.basariYuzde}</b> (
                {enDusukOgrenci.ad} {enDusukOgrenci.soyad})
              </li>
            ) : null}
          </ul>
        ) : analizTur === "odev" ? (
          <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8 }}>
            {gonderimler.length === 0 ? (
              <li>Henüz öğrenciye atılmış ödev yok.</li>
            ) : (
              gonderimler.map((g) => (
                <li key={g.atamaId}>
                  <b>{g.ogrenciAd}</b> — {g.odevBaslik} ({ODEV_TURLERI[g.odevTur] || "Ödev"}) ·{" "}
                  {g.puan} puan ({g.dogru}D · {g.yanlis}Y · {g.bos}B)
                </li>
              ))
            )}
          </ul>
        ) : (
          <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8 }}>
            {dusukOgrenciler.length === 0 ? (
              <li>Analiz için yeterli veri yok.</li>
            ) : (
              dusukOgrenciler.map((o) => (
                <li key={o.id}>
                  <b>{o.ad} {o.soyad}</b> — en düşük başarı %{o.basariYuzde}
                </li>
              ))
            )}
          </ul>
        )}
      </div>

      <div className="grid ogt-iki-col" style={{ marginBottom: 22 }}>
        <div className="panel panel-pad">
          <div className="between" style={{ marginBottom: 14 }}>
            <div>
              <p className="eyebrow ink">SON GÖNDERİMLER</p>
              <h2 className="ogt-panel-baslik">Öğrencilerden gelen son ödevler</h2>
            </div>
            <Link href="/ogretmen/odevler/" className="btn btn-sm ghost">
              Tüm ödevler →
            </Link>
          </div>
          {gonderimler.length === 0 ? (
            <div className="ogt-bos">
              <b>Henüz ödev gönderimi yok.</b>
              <p>
                Ödev veya sınav oluşturup bir sınıfa / öğrenciye ata. Öğrenciler
                çözdükçe sonuçlar burada ve öğrenci takip ekranında görünür.
              </p>
              <Link href="/ogretmen/odevler/olustur/" className="btn btn-primary btn-sm">
                ✚ İlk ödevini oluştur
              </Link>
            </div>
          ) : (
            <div className="ogt-liste">
              {gonderimler.map((g) => (
                <div key={g.atamaId} className="ogt-gonderim-satir">
                  <span className="ogt-avatar kucuk">
                    {g.ogrenciAd.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="ogt-gonderim-orta">
                    <b>{g.ogrenciAd}</b>
                    <span>
                      {g.odevBaslik} · {ODEV_TURLERI[g.odevTur] || "Ödev"} ·{" "}
                      {goreceliZaman(g.tarih)}
                    </span>
                  </div>
                  <div className="ogt-gonderim-sonuc">
                    <b>{g.puan} P</b>
                    <span>
                      {g.dogru}D · {g.yanlis}Y · {g.bos}B
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="panel panel-pad">
          <div className="between" style={{ marginBottom: 14 }}>
            <div>
              <p className="eyebrow ink">SINIFLARIM</p>
              <h2 className="ogt-panel-baslik">Gruplar ve katılım kodları</h2>
            </div>
            <Link href="/ogretmen/siniflar/" className="btn btn-sm ghost">
              Sınıfları yönet →
            </Link>
          </div>
          {siniflar.length === 0 ? (
            <div className="ogt-bos">
              <b>Henüz sınıf / grup oluşturmadın.</b>
              <p>
                Sınıf oluştur, katılım kodunu öğrencilerle paylaş ya da kayıtlı
                öğrencileri e-posta ile ekle.
              </p>
              <Link href="/ogretmen/siniflar/" className="btn btn-primary btn-sm">
                🏫 Sınıf oluştur
              </Link>
            </div>
          ) : (
            <div className="ogt-liste">
              {siniflar.slice(0, 5).map((s) => (
                <div key={s.id} className="ogt-sinif-mini">
                  <div>
                    <b>{s.ad}</b>
                    <span>
                      {s.seviye ? `${s.seviye}. sınıf · ` : ""}
                      {s.ogrenciSayisi} öğrenci
                    </span>
                  </div>
                  <code className="ogt-kod">{s.katilimKodu}</code>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="panel panel-pad">
        <div className="between wrap" style={{ marginBottom: 14 }}>
          <div>
            <p className="eyebrow ink">ÖĞRENCİ TAKİBİ</p>
            <h2 className="ogt-panel-baslik">Öne çıkan öğrenciler</h2>
          </div>
          <Link href="/ogretmen/ogrenciler/" className="btn btn-sm ghost">
            Tüm öğrencileri gör →
          </Link>
        </div>
        {ogrenciler.length === 0 ? (
          <p className="small muted">
            Öğrenci istatistikleri, sınıfına öğrenci eklendikçe burada görünür.
            Öğrenciler sınıf katılım koduyla katıldığında veya sınıfa e-posta ile
            eklendiğinde takip otomatik başlar.
          </p>
        ) : (
          <div className="ogt-tablo-sar">
            <table className="ogt-tablo">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Öğrenci</th>
                  <th>Çözülen Soru</th>
                  <th>Doğru</th>
                  <th>Net</th>
                  <th>Başarı</th>
                  <th>Tamamlanan Ödev</th>
                </tr>
              </thead>
              <tbody>
                {ogrenciler.map((o, i) => (
                  <tr key={o.id}>
                    <td className="mono">{i + 1}</td>
                    <td>
                      <div className="row" style={{ gap: 9 }}>
                        <span className="ogt-avatar kucuk">
                          {o.foto ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={o.foto} alt={o.ad} className="avatar-img" />
                          ) : (
                            o.ad.slice(0, 1).toUpperCase()
                          )}
                        </span>
                        <b>
                          {o.ad} {o.soyad}
                        </b>
                      </div>
                    </td>
                    <td className="mono">{o.cozulenSoru}</td>
                    <td className="mono">{o.dogru}</td>
                    <td className="mono">{o.net}</td>
                    <td>
                      <span className="pill acc">%{o.basariYuzde}</span>
                    </td>
                    <td className="mono">{o.tamamlananOdev}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
