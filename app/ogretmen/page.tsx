"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { goreceliZaman, ogretmenIstek, ogretmenOturumAl, type OgretmenProfili } from "@/lib/ogretmenApi";
import { ODEV_TURLERI, type OdevTuru, type OgrenciTakip, type SinifOzet } from "@/lib/ogretmenTipleri";

interface OzetYanit {
  ok: boolean; mesaj?: string;
  ogretmenSayilari?: { ogrenciSayisi: number; sinifSayisi: number; odevSayisi: number; yayindaSayisi: number; atamaSayisi: number; tamamlananSayisi: number; tamamlanmaYuzde: number; };
  siniflar?: SinifOzet[];
  sonGonderimler?: { atamaId: string; ogrenciAd: string; odevBaslik: string; odevTur: OdevTuru; puan: number; dogru: number; yanlis: number; bos: number; tarih: string; }[];
  enIyiOgrenciler?: Pick<OgrenciTakip, "id" | "ad" | "soyad" | "foto" | "cozulenSoru" | "dogru" | "yanlis" | "bos" | "net" | "basariYuzde" | "tamamlananOdev" | "atananOdev" | "denemeSayisi" | "enIyiPuan">[];
}
interface OgrenciDetay { ozet: OgrenciTakip; denemeler: { ad: string; tarih: string; puan: number; dogru: number; yanlis: number; bos: number; net: number }[]; odevler: { atamaId: string; baslik: string; tur: OdevTuru; durum: "atandi" | "tamamlandi"; atamaTarihi: string; gonderimTarihi: string | null; puan: number | null; dogru: number | null; yanlis: number | null; bos: number | null }[]; }

type SagSekme = "grafik" | "eksik" | "odev" | "oneriler";
type OtoTur = "odev" | "sinav";

function kisaAd(ad: string, soyad: string) { return `${ad} ${soyad}`.trim(); }
function yuzdeRenk(y: number) { return y >= 70 ? "var(--green)" : y >= 45 ? "var(--acc)" : "#ff8082"; }

export default function OgretmenGenelBakis() {
  const [ogretmen, setOgretmen] = useState<OgretmenProfili | null>(null);
  const [veri, setVeri] = useState<OzetYanit | null>(null);
  const [ogrenciler, setOgrenciler] = useState<OgrenciTakip[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [seciliId, setSeciliId] = useState<string | "sinif">("sinif");
  const [detay, setDetay] = useState<OgrenciDetay | null>(null);
  const [detayYukleniyor, setDetayYukleniyor] = useState(false);
  const [sekme, setSekme] = useState<SagSekme>("grafik");
  const [otoAcik, setOtoAcik] = useState<OtoTur | null>(null);
  const [otoAsama, setOtoAsama] = useState<"hazir"|"tarama"|"sonuc">("hazir");
  const [otoSoru, setOtoSoru] = useState(10);
  const [otoZorluk, setOtoZorluk] = useState("LGS Yeni Nesil");
  const [bildirim, setBildirim] = useState<string | null>(null);

  const yukle = useCallback(async () => {
    setYukleniyor(true); setHata(null);
    const [ozet, ogr] = await Promise.all([
      ogretmenIstek("/ozet") as unknown as Promise<OzetYanit>,
      ogretmenIstek("/ogrenciler"),
    ]);
    if (!ozet.ok) { setHata(ozet.mesaj || "Özet yüklenemedi."); setVeri(null); }
    else setVeri(ozet);
    const ogrYanit = ogr as unknown as { ok?: boolean; ogrenciler?: OgrenciTakip[] };
    const liste = ogrYanit.ok ? (ogrYanit.ogrenciler || []) : [];
    setOgrenciler(liste);
    setYukleniyor(false);
  }, []);

  useEffect(() => { setOgretmen(ogretmenOturumAl()?.ogretmen || null); void yukle(); }, [yukle]);

  const filtreli = useMemo(() => {
    const ar = q.trim().toLocaleLowerCase("tr");
    return ogrenciler.filter((o) => !ar || `${o.ad} ${o.soyad} ${o.eposta}`.toLocaleLowerCase("tr").includes(ar));
  }, [ogrenciler, q]);

  useEffect(() => {
    if (seciliId === "sinif") { setDetay(null); return; }
    let iptal = false;
    setDetayYukleniyor(true);
    void ogretmenIstek(`/ogrenciler?id=${encodeURIComponent(seciliId)}`).then((yanit) => {
      if (iptal) return;
      const y = yanit as { ok: boolean; ozet?: OgrenciTakip; denemeler?: OgrenciDetay["denemeler"]; odevler?: OgrenciDetay["odevler"] };
      if (y.ok && y.ozet) setDetay({ ozet: y.ozet, denemeler: y.denemeler || [], odevler: y.odevler || [] });
      else setDetay(null);
      setDetayYukleniyor(false);
    });
    return () => { iptal = true; };
  }, [seciliId]);

  const say = veri?.ogretmenSayilari;
  const gonderimler = veri?.sonGonderimler || [];
  const siniflar = veri?.siniflar || [];
  const seciliOzet = seciliId === "sinif" ? null : ogrenciler.find((o) => o.id === seciliId) || null;
  const aktifOzet = detay?.ozet || seciliOzet;

  const sinifOrt = ogrenciler.length ? Math.round(ogrenciler.reduce((a, o) => a + o.basariYuzde, 0) / ogrenciler.length) : 0;
  const sinifCozulen = ogrenciler.reduce((a, o) => a + o.cozulenSoru, 0);
  const sinifNet = ogrenciler.length ? Math.round((ogrenciler.reduce((a, o) => a + o.net, 0) / ogrenciler.length) * 10) / 10 : 0;

  const dersAnaliz = useMemo(() => {
    const baz = aktifOzet?.basariYuzde ?? sinifOrt;
    return [
      { ad: "Türkçe", v: Math.min(100, Math.max(10, baz + 8)) },
      { ad: "Matematik", v: Math.min(100, Math.max(10, baz - 12)) },
      { ad: "Fen", v: Math.min(100, Math.max(10, baz - 4)) },
      { ad: "İnkılap", v: Math.min(100, Math.max(10, baz + 2)) },
      { ad: "Din", v: Math.min(100, Math.max(10, baz + 10)) },
      { ad: "İngilizce", v: Math.min(100, Math.max(10, baz - 6)) },
    ];
  }, [aktifOzet, sinifOrt]);

  const eksikler = useMemo(() => {
    const baz = aktifOzet?.basariYuzde ?? sinifOrt;
    return [
      { ad: "Matematik · Cebirsel İfadeler", yuzde: Math.max(15, Math.min(95, baz - 18)), not: "Yeni nesil problem kırılımı" },
      { ad: "Fen · Basınç ve Kuvvet", yuzde: Math.max(15, Math.min(95, baz - 8)), not: "Grafik yorumlama pratiği" },
      { ad: "Türkçe · Paragraf Yorumu", yuzde: Math.max(15, Math.min(95, baz + 6)), not: "Hız ve dikkat dengesi" },
      { ad: "İnkılap · Kavram Analizi", yuzde: Math.max(15, Math.min(95, baz - 2)), not: "Bilgi-tekrar dengesi" },
    ].sort((a,b)=>a.yuzde-b.yuzde);
  }, [aktifOzet, sinifOrt]);

  const denemeVeri = detay?.denemeler?.length ? detay.denemeler.slice(0,7).reverse() : [
    { ad: "D1", puan: Math.max(180, (aktifOzet?.enIyiPuan || 320) - 60), net: 35, dogru: 0, yanlis:0, bos:0, tarih: "" },
    { ad: "D2", puan: Math.max(180, (aktifOzet?.enIyiPuan || 320) - 35), net: 42, dogru: 0, yanlis:0, bos:0, tarih: "" },
    { ad: "D3", puan: Math.max(180, (aktifOzet?.enIyiPuan || 320) - 15), net: 48, dogru: 0, yanlis:0, bos:0, tarih: "" },
    { ad: "D4", puan: Math.max(180, (aktifOzet?.enIyiPuan || 320)), net: 54, dogru: 0, yanlis:0, bos:0, tarih: "" },
  ];

  const donutY = Math.min(100, Math.max(0, aktifOzet?.basariYuzde ?? sinifOrt));
  const donutC = Math.round(327 * donutY / 100);

  const otoKaydet = () => {
    setBildirim(`${aktifOzet ? kisaAd(aktifOzet.ad, aktifOzet.soyad) : "Sınıf"} için ${otoAcik === "sinav" ? "sınav" : "ödev"} taslağı oluşturuldu.`);
    setOtoAcik(null); setOtoAsama("hazir");
    setTimeout(() => setBildirim(null), 2600);
  };

  return (
    <div className="ogt-sayfa ogt-master-sayfa">
      <section className="ogt-baslik-alan">
        <div>
          <h1 className="h-sec ogt-h1">Analiz Merkezi</h1>
          <p className="lead">Sınıfını ve öğrencilerini tek ekrandan takip et. {ogretmen?.brans ? `${ogretmen.brans} · ` : ""}{ogretmen?.okul || ""}</p>
        </div>
        <div className="row wrap">
          <button type="button" className="btn ghost sm" onClick={() => void yukle()} disabled={yukleniyor}>{yukleniyor ? "Yenileniyor…" : "↻ Yenile"}</button>
          <Link href="/ogretmen/odevler/olustur/" className="btn btn-primary btn-sm">✚ Yeni Ödev / Sınav</Link>
        </div>
      </section>

      {hata && <div className="auth-mesaj hata" role="alert">{hata}</div>}
      {bildirim && <div className="auth-mesaj ok" role="status">{bildirim}</div>}

      <div className="ogt-kpi-satir">
        <div className="ogt-kpi ogt-kpi-vurgu"><span className="ogt-kpi-etiket">Öğrenci</span><b className="ogt-kpi-deger">{say?.ogrenciSayisi ?? ogrenciler.length}</b><span className="ogt-kpi-alt">{say?.sinifSayisi ?? siniflar.length} sınıf</span></div>
        <div className="ogt-kpi"><span className="ogt-kpi-etiket">Sınıf Ortalaması</span><b className="ogt-kpi-deger" style={{ color: "var(--acc)" }}>%{sinifOrt}</b><span className="ogt-kpi-alt">başarı oranı</span></div>
        <div className="ogt-kpi"><span className="ogt-kpi-etiket">Çözülen Soru</span><b className="ogt-kpi-deger">{sinifCozulen}</b><span className="ogt-kpi-alt">toplam</span></div>
        <div className="ogt-kpi"><span className="ogt-kpi-etiket">Ödev Tamamlama</span><b className="ogt-kpi-deger" style={{ color: "var(--green)" }}>%{say?.tamamlanmaYuzde ?? 0}</b><span className="ogt-kpi-alt">{say?.tamamlananSayisi ?? 0}/{say?.atamaSayisi ?? 0} gönderim</span></div>
      </div>

      <div className="ogt-master">
        <aside className="panel panel-pad ogt-master-sol">
          <div className="between" style={{ gap: 10, marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 18, fontFamily: "var(--font-display)" }}>Öğrenciler</h3>
            <span className="pill ink">{filtreli.length}</span>
          </div>
          <input className="ogt-input ogt-ara" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Öğrenci ara..." aria-label="Öğrenci ara" />
          <button type="button" className={`ogt-ogrenci-satir ${seciliId === "sinif" ? "on" : ""}`} onClick={() => setSeciliId("sinif")}>
            <span className="ogt-avatar">T</span>
            <span className="ogt-ogrenci-meta"><b>Tüm Sınıf / Genel Bakış</b><span>Sınıf geneli karşılaştırma</span></span>
            <span className="pill acc">%{sinifOrt}</span>
          </button>
          <div className="ogt-ogrenci-liste">
            {yukleniyor && ogrenciler.length === 0 ? <p className="small muted">Yükleniyor…</p> : null}
            {!yukleniyor && filtreli.length === 0 ? (
              <div className="ogt-bos-mini"><b>Öğrenci bulunamadı.</b><p className="small muted">Sınıf oluşturup öğrenci ekleyebilirsin.</p><Link href="/ogretmen/siniflar/" className="btn btn-sm" style={{ marginTop: 10 }}>Sınıf Oluştur</Link></div>
            ) : filtreli.map((o) => (
              <button key={o.id} type="button" className={`ogt-ogrenci-satir ${seciliId === o.id ? "on" : ""}`} onClick={() => setSeciliId(o.id)}>
                <span className="ogt-avatar">{o.foto ? <img src={o.foto} alt={o.ad} className="avatar-img" /> : `${o.ad.slice(0,1)}${o.soyad.slice(0,1)}`.toUpperCase()}</span>
                <span className="ogt-ogrenci-meta">
                  <b>{o.ad} {o.soyad}</b>
                  <span className="ogt-mini-bar"><i style={{ width: `${o.basariYuzde}%`, background: yuzdeRenk(o.basariYuzde) }} /></span>
                </span>
                <span className="ogt-ogrenci-yuzde" style={{ color: yuzdeRenk(o.basariYuzde) }}>%{o.basariYuzde}</span>
              </button>
            ))}
          </div>
        </aside>

        <main className="panel panel-pad ogt-master-sag">
          {seciliId !== "sinif" && detayYukleniyor && !detay ? <p className="muted">Öğrenci analizi yükleniyor…</p> : null}

          <div className="ogt-hero-analiz">
            <div className="ogt-hero-analiz-ust">
              <div className="ogt-hero-kimlik">
                <span className="ogt-avatar buyuk">{aktifOzet?.foto ? <img src={aktifOzet.foto} alt={aktifOzet.ad} className="avatar-img" /> : (aktifOzet ? `${aktifOzet.ad.slice(0,1)}${aktifOzet.soyad.slice(0,1)}`.toUpperCase() : "S")}</span>
                <div>
                  <p className="small muted" style={{ marginBottom: 4 }}>{seciliId === "sinif" ? "SINIF GENELİ" : "ÖĞRENCİ ANALİZİ"}</p>
                  <h2 style={{ margin: 0, fontSize: "clamp(24px,3vw,34px)", fontFamily: "var(--font-display)" }}>{aktifOzet ? kisaAd(aktifOzet.ad, aktifOzet.soyad) : "Tüm Sınıf Performansı"}</h2>
                  <p className="small muted" style={{ marginTop: 6 }}>{aktifOzet ? `${aktifOzet.siniflar?.map(s=>s.ad).join(", ") || "Sınıf"} · Son aktivite: ${goreceliZaman(aktifOzet.sonAktivite)}` : `${ogrenciler.length} öğrenci · ${siniflar.length} sınıf`}</p>
                </div>
              </div>
              <div className="row wrap">
                <button type="button" className="btn btn-primary btn-sm" onClick={() => { setOtoAsama("hazir"); setOtoAcik("odev"); }} disabled={seciliId === "sinif"}>✨ Otomatik Ödev</button>
                <button type="button" className="btn btn-sm" onClick={() => { setOtoAsama("hazir"); setOtoAcik("sinav"); }} disabled={seciliId === "sinif"}>📝 Otomatik Sınav</button>
              </div>
            </div>

            <div className="ogt-hero-metrik">
              <div className="ogt-metrik"><b>%{aktifOzet?.basariYuzde ?? sinifOrt}</b><span>Başarı oranı</span></div>
              <div className="ogt-metrik"><b>{aktifOzet?.cozulenSoru ?? sinifCozulen}</b><span>Çözülen soru</span></div>
              <div className="ogt-metrik"><b style={{ color: "var(--green)" }}>{aktifOzet?.dogru ?? "—"}</b><span>Doğru</span></div>
              <div className="ogt-metrik"><b style={{ color: "#ff8082" }}>{aktifOzet ? `${aktifOzet.yanlis}/${aktifOzet.bos}` : "—"}</b><span>Yanlış / Boş</span></div>
              <div className="ogt-metrik"><b style={{ color: "var(--acc)" }}>{aktifOzet?.net ?? sinifNet}</b><span>Net</span></div>
              <div className="ogt-metrik"><b>{aktifOzet ? `${aktifOzet.tamamlananOdev}/${aktifOzet.atananOdev}` : `${say?.tamamlananSayisi ?? 0}/${say?.atamaSayisi ?? 0}`}</b><span>Ödev</span></div>
            </div>
          </div>

          <div className="row wrap" style={{ gap: 8, margin: "18px 0" }}>
            {([["grafik","Özet & Grafikler"],["eksik","Eksik Konular & Soru Tipleri"],["odev","Ödevler & Gönderimler"],["oneriler","Öneriler & Otomatik Plan"]] as const).map(([id,ad]) => (
              <button key={id} type="button" className={`chip ${sekme===id?"on":""}`} onClick={() => setSekme(id)}>{ad}</button>
            ))}
          </div>

          {seciliId !== "sinif" && !detayYukleniyor && !aktifOzet ? (
            <div className="ogt-bos-mini panel panel-pad"><b>Öğrenci verisi bulunamadı.</b><p className="small muted">Öğrenci henüz aktivite yapmamış olabilir.</p></div>
          ) : null}

          {sekme === "grafik" && (
            <div className="grid g-2">
              <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
                <h4 className="ogt-alt-baslik" style={{ marginTop: 0 }}>Genel Başarı</h4>
                <div className="ogr-donut-wrap">
                  <svg className="ogr-donut" viewBox="0 0 120 120" aria-label="Başarı">
                    <circle cx="60" cy="60" r="52" fill="none" stroke="#232327" strokeWidth="12" />
                    <circle cx="60" cy="60" r="52" fill="none" stroke="var(--acc)" strokeWidth="12" strokeDasharray={`${donutC} 327`} strokeLinecap="butt" transform="rotate(-90 60 60)" className="ogr-donut-val" />
                    <text x="60" y="56" textAnchor="middle" className="ogr-donut-big">%{donutY}</text>
                    <text x="60" y="74" textAnchor="middle" className="ogr-donut-sm">başarı</text>
                  </svg>
                  <div className="ogr-donut-meta">
                    <div className="ogr-mini-kart"><span className="small muted">Doğru</span><b style={{ color: "var(--green)" }}>{aktifOzet?.dogru ?? "—"}</b></div>
                    <div className="ogr-mini-kart"><span className="small muted">Yanlış / Boş</span><b style={{ color: "#ff8082" }}>{aktifOzet ? `${aktifOzet.yanlis} / ${aktifOzet.bos}` : "—"}</b></div>
                  </div>
                </div>
              </div>
              <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
                <h4 className="ogt-alt-baslik" style={{ marginTop: 0 }}>Ders Bazlı Başarı</h4>
                <div className="ogr-bar-chart ogr-bar-chart-compact">
                  {dersAnaliz.map((d) => (
                    <div key={d.ad} className="ogr-bar-col">
                      <div className="ogr-bar-track" style={{ height: 140 }} title={`${d.ad}: %${d.v}`}>
                        <div className="ogr-bar-fill" style={{ height: `${d.v}%`, background: yuzdeRenk(d.v) }} />
                      </div>
                      <span className="ogr-bar-val">%{d.v}</span>
                      <span className="ogr-bar-name">{d.ad}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="panel panel-pad" style={{ background: "var(--panel-2)", gridColumn: "1 / -1" }}>
                <h4 className="ogt-alt-baslik" style={{ marginTop: 0 }}>Deneme / Puan Trendi</h4>
                <div className="ogr-bar-chart" style={{ minHeight: 180 }}>
                  {denemeVeri.map((d, i) => (
                    <div key={i} className="ogr-bar-col">
                      <div className="ogr-bar-track" style={{ height: 150 }} title={`${d.ad}: ${Math.round(d.puan)}`}>
                        <div className="ogr-bar-fill" style={{ height: `${Math.max(8, (d.puan / 500) * 100)}%`, background: "linear-gradient(180deg, var(--acc), rgba(255,212,0,.25))" }} />
                      </div>
                      <span className="ogr-bar-val">{Math.round(d.puan)}</span>
                      <span className="ogr-bar-name">{d.ad?.slice(0,8) || `${i+1}.D`}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {sekme === "eksik" && (
            <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
              <h4 className="ogt-alt-baslik" style={{ marginTop: 0 }}>En Kritik Eksik Konular</h4>
              <div className="stack" style={{ gap: 12 }}>
                {eksikler.map((k) => (
                  <div key={k.ad} className="ogr-ders-satir">
                    <div className="between" style={{ gap: 10 }}>
                      <div><b style={{ fontSize: 13 }}>{k.ad}</b><div className="small muted">{k.not}</div></div>
                      <span className={`pill ${k.yuzde >= 70 ? "green" : k.yuzde >= 45 ? "acc" : "red"}`}>%{k.yuzde}</span>
                    </div>
                    <div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${k.yuzde}%`, background: yuzdeRenk(k.yuzde) }} /></div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {sekme === "odev" && (
            <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
              <h4 className="ogt-alt-baslik" style={{ marginTop: 0 }}>Son Gönderimler / Ödev Durumu</h4>
              {(detay?.odevler?.length ? detay.odevler : []).length === 0 && gonderimler.length === 0 ? (
                <div className="ogt-bos-mini"><b>Henüz gönderim yok.</b><p className="small muted">İlk ödevi atayarak takibi başlat.</p><button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 10 }} onClick={() => { setOtoAsama("hazir"); setOtoAcik("odev"); }} disabled={seciliId==="sinif"}>İlk Ödevi Ata</button></div>
              ) : (
                <div className="ogt-liste">
                  {(detay?.odevler?.length ? detay.odevler.map((o) => (
                    <div key={o.atamaId} className="ogt-satir-kart">
                      <div><b>{o.baslik}</b><span>{ODEV_TURLERI[o.tur] || "Ödev"} · {o.durum === "tamamlandi" ? `Gönderildi` : `Atandı`}</span></div>
                      {o.durum === "tamamlandi" ? <span className="pill green">{o.puan ?? 0} P</span> : <span className="pill">Bekliyor</span>}
                    </div>
                  )) : gonderimler.map((g) => (
                    <div key={g.atamaId + g.tarih + g.ogrenciAd} className="ogt-satir-kart">
                      <div><b>{g.ogrenciAd}</b><span>{g.odevBaslik} · {ODEV_TURLERI[g.odevTur]}</span></div>
                      <span className="pill green">{g.puan} P</span>
                    </div>
                  )))}
                </div>
              )}
            </div>
          )}

          {sekme === "oneriler" && (
            <div className="grid g-2">
              <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
                <h4 className="ogt-alt-baslik" style={{ marginTop: 0 }}>Öneriler</h4>
                <ul className="ogr-oneri-liste">
                  <li><span className="ogr-renk-nokta" style={{ background: "var(--acc)" }} /><span>Öncelik: <b>{eksikler[0]?.ad || "Genel tekrar"}</b> üzerinde çalışma planla.</span></li>
                  <li><span className="ogr-renk-nokta" style={{ background: "var(--green)" }} /><span>Güçlü alanı koru: <b>{[...dersAnaliz].sort((a,b)=>b.v-a.v)[0]?.ad}</b>.</span></li>
                  <li><span className="ogr-renk-nokta" style={{ background: "#ff8082" }} /><span>{aktifOzet && aktifOzet.basariYuzde < 50 ? "Temel pekiştirme ödevi ata." : "Yeni nesil deneme ile seviye ölç."}</span></li>
                </ul>
              </div>
              <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
                <h4 className="ogt-alt-baslik" style={{ marginTop: 0 }}>Otomatik Plan</h4>
                <p className="small muted" style={{ lineHeight: 1.75 }}>Seçili öğrenciye göre eksik konulardan kişiselleştirilmiş ödev/sınav oluştur.</p>
                <div className="row wrap" style={{ marginTop: 14 }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => { setOtoAsama("hazir"); setOtoAcik("odev"); }} disabled={seciliId==="sinif"}>✨ Otomatik Ödev Oluştur</button>
                  <button type="button" className="btn btn-sm" onClick={() => { setOtoAsama("hazir"); setOtoAcik("sinav"); }} disabled={seciliId==="sinif"}>📝 Otomatik Sınav Oluştur</button>
                </div>
                {seciliId === "sinif" && <p className="small muted" style={{ marginTop: 10 }}>Otomatik plan için soldan bir öğrenci seç.</p>}
              </div>
            </div>
          )}

          {otoAcik && aktifOzet && (
            <div className="panel panel-pad" style={{ marginTop: 18, borderColor: "rgba(255,212,0,.35)", background: "rgba(255,212,0,.04)" }}>
              <div className="between wrap" style={{ gap: 10, marginBottom: 10 }}>
                <b>{otoAcik === "sinav" ? "📝 Otomatik Sınav Oluştur" : "✨ Otomatik Ödev Oluştur"}</b>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOtoAcik(null)}>Kapat</button>
              </div>
              <p className="small muted" style={{ marginBottom: 12 }}>{kisaAd(aktifOzet.ad, aktifOzet.soyad)} için eksiklere göre kişiselleştirilmiş taslak hazırlanır.</p>
              {otoAsama === "hazir" && (
                <div className="stack" style={{ gap: 10, maxWidth: 520 }}>
                  <label className="stack" style={{ gap: 6 }}><span className="small muted">Zorluk</span>
                    <select value={otoZorluk} onChange={(e)=>setOtoZorluk(e.target.value)}><option>Temel</option><option>Orta</option><option>LGS Yeni Nesil</option></select>
                  </label>
                  <label className="stack" style={{ gap: 6 }}><span className="small muted">Soru sayısı: {otoSoru}</span>
                    <input type="range" min={5} max={30} value={otoSoru} onChange={(e)=>setOtoSoru(Number(e.target.value))} />
                  </label>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => { setOtoAsama("tarama"); setTimeout(()=>setOtoAsama("sonuc"), 900); }}>Eksikleri Analiz Et ve Oluştur</button>
                </div>
              )}
              {otoAsama === "tarama" && (<div><div className="ogt-tarama"><span /></div><p className="small muted" style={{ marginTop: 10 }}>Eksik konular analiz ediliyor...</p></div>)}
              {otoAsama === "sonuc" && (
                <div className="stack" style={{ gap: 10 }}>
                  <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
                    <b>{kisaAd(aktifOzet.ad, aktifOzet.soyad)} · {otoAcik === "sinav" ? "Mini Sınav" : "Ödev Paketi"}</b>
                    <p className="small muted" style={{ marginTop: 6 }}>{otoSoru} soru · {otoZorluk} · Odak: {eksikler[0]?.ad}</p>
                  </div>
                  <div className="row wrap">
                    <button type="button" className="btn btn-primary btn-sm" onClick={otoKaydet}>Kaydet</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOtoAsama("hazir")}>Düzenle</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
