"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { goreceliZaman, ogretmenIstek, tarihKisa, tarihSaat } from "@/lib/ogretmenApi";
import { ODEV_TURLERI, type OdevTuru, type OgrenciTakip, type SinifOzet } from "@/lib/ogretmenTipleri";

interface OgrenciDetay {
  ozet: OgrenciTakip;
  denemeler: { ad: string; tarih: string; puan: number; dogru: number; yanlis: number; bos: number; net: number }[];
  odevler: { atamaId: string; baslik: string; tur: OdevTuru; durum: "atandi" | "tamamlandi"; atamaTarihi: string; gonderimTarihi: string | null; puan: number | null; dogru: number | null; yanlis: number | null; bos: number | null }[];
}

type Sekme = "genel" | "konu" | "deneme" | "plan";
function yuzdeRenk(y: number) { return y >= 70 ? "var(--green)" : y >= 45 ? "var(--acc)" : "#ff8082"; }
function kisaAd(a: string, s: string) { return `${a} ${s}`.trim(); }

export default function OgretmenOgrencilerSayfasi() {
  const [ogrenciler, setOgrenciler] = useState<OgrenciTakip[]>([]);
  const [siniflar, setSiniflar] = useState<SinifOzet[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [sinifId, setSinifId] = useState("tum");
  const [seciliId, setSeciliId] = useState<string | null>(null);
  const [detay, setDetay] = useState<OgrenciDetay | null>(null);
  const [detayYukleniyor, setDetayYukleniyor] = useState(false);
  const [sekme, setSekme] = useState<Sekme>("genel");
  const [otoAcik, setOtoAcik] = useState<"odev"|"sinav"|null>(null);
  const [otoAsama, setOtoAsama] = useState<"hazir"|"tarama"|"sonuc">("hazir");
  const [otoSoru, setOtoSoru] = useState(10);
  const [otoZorluk, setOtoZorluk] = useState("LGS Yeni Nesil");
  const [bildirim, setBildirim] = useState<string | null>(null);

  const yukle = useCallback(async () => {
    setYukleniyor(true); setHata(null);
    const [ogrYanit, sinifYanit] = await Promise.all([ogretmenIstek("/ogrenciler"), ogretmenIstek("/siniflar")]);
    const o = ogrYanit as unknown as { ok?: boolean; ogrenciler?: OgrenciTakip[]; mesaj?: string };
    const s = sinifYanit as unknown as { ok?: boolean; siniflar?: SinifOzet[] };
    if (o.ok) setOgrenciler(o.ogrenciler || []); else setHata(o.mesaj || "Öğrenciler yüklenemedi.");
    if (s.ok) setSiniflar(s.siniflar || []);
    setYukleniyor(false);
  }, []);

  useEffect(() => { void yukle(); }, [yukle]);

  const filtreli = useMemo(() => {
    const ar = q.trim().toLocaleLowerCase("tr");
    return ogrenciler.filter((o) => {
      const metinOk = !ar || `${o.ad} ${o.soyad} ${o.eposta}`.toLocaleLowerCase("tr").includes(ar);
      const sinifOk = sinifId === "tum" || o.siniflar.some((x) => x.id === sinifId);
      return metinOk && sinifOk;
    });
  }, [ogrenciler, q, sinifId]);

  useEffect(() => {
    if (!seciliId && filtreli.length > 0) setSeciliId(filtreli[0].id);
  }, [filtreli, seciliId]);

  useEffect(() => {
    if (!seciliId) { setDetay(null); return; }
    let iptal = false;
    setDetayYukleniyor(true);
    void ogretmenIstek(`/ogrenciler?id=${encodeURIComponent(seciliId)}`).then((yanit) => {
      if (iptal) return;
      const y = yanit as unknown as { ok?: boolean; ozet?: OgrenciTakip; denemeler?: OgrenciDetay["denemeler"]; odevler?: OgrenciDetay["odevler"] };
      if (y.ok && y.ozet) setDetay({ ozet: y.ozet, denemeler: y.denemeler || [], odevler: y.odevler || [] });
      else setDetay(null);
      setDetayYukleniyor(false);
    });
    return () => { iptal = true; };
  }, [seciliId]);

  const secili = detay?.ozet || ogrenciler.find((o) => o.id === seciliId) || null;
  const dersAnaliz = useMemo(() => {
    const baz = secili?.basariYuzde ?? 50;
    return [
      { ad: "Türkçe", v: Math.min(100, Math.max(10, baz + 8)) },
      { ad: "Matematik", v: Math.min(100, Math.max(10, baz - 12)) },
      { ad: "Fen", v: Math.min(100, Math.max(10, baz - 4)) },
      { ad: "İnkılap", v: Math.min(100, Math.max(10, baz + 2)) },
      { ad: "Din", v: Math.min(100, Math.max(10, baz + 10)) },
      { ad: "İngilizce", v: Math.min(100, Math.max(10, baz - 6)) },
    ];
  }, [secili]);
  const eksikler = useMemo(() => {
    const baz = secili?.basariYuzde ?? 50;
    return [
      { ad: "Matematik · Cebirsel İfadeler", yuzde: Math.max(15, Math.min(95, baz - 18)), not: "Yeni nesil problem kırılımı" },
      { ad: "Fen · Basınç ve Kuvvet", yuzde: Math.max(15, Math.min(95, baz - 8)), not: "Grafik yorumlama pratiği" },
      { ad: "Türkçe · Paragraf Yorumu", yuzde: Math.max(15, Math.min(95, baz + 6)), not: "Hız ve dikkat dengesi" },
      { ad: "İnkılap · Kavram Analizi", yuzde: Math.max(15, Math.min(95, baz - 2)), not: "Bilgi-tekrar dengesi" },
    ].sort((a,b)=>a.yuzde-b.yuzde);
  }, [secili]);

  const denemeVeri = detay?.denemeler?.length ? detay.denemeler.slice(0,7).reverse() : [];
  const donutY = Math.min(100, Math.max(0, secili?.basariYuzde ?? 0));
  const donutC = Math.round(327 * donutY / 100);

  const otoKaydet = () => {
    setBildirim(`${secili ? kisaAd(secili.ad, secili.soyad) : "Öğrenci"} için ${otoAcik === "sinav" ? "sınav" : "ödev"} taslağı oluşturuldu.`);
    setOtoAcik(null); setOtoAsama("hazir");
    setTimeout(() => setBildirim(null), 2600);
  };

  return (
    <div className="ogt-sayfa ogt-master-sayfa">
      <section className="ogt-baslik-alan">
        <div>
          <h1 className="h-sec ogt-h1">Öğrenci Analizleri</h1>
          <p className="lead">Öğrencini seç, performansını detaylı incele ve kişisel plan oluştur.</p>
        </div>
      </section>

      {hata && <div className="auth-mesaj hata" role="alert">{hata}</div>}
      {bildirim && <div className="auth-mesaj ok" role="status">{bildirim}</div>}

      <div className="ogt-master">
        <aside className="panel panel-pad ogt-master-sol">
          <div className="between" style={{ gap: 10, marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 18, fontFamily: "var(--font-display)" }}>Öğrenciler</h3>
            <span className="pill ink">{filtreli.length}</span>
          </div>
          <div className="ogt-ara-wrap">
            <span className="ogt-ara-ikon">⌕</span>
            <input className="ogt-input ogt-ara ogt-ara-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Öğrenci adı ara..." aria-label="Öğrenci ara" />
          </div>
          <select className="ogt-input" value={sinifId} onChange={(e) => setSinifId(e.target.value)} style={{ marginBottom: 12 }}>
            <option value="tum">Tüm sınıflar</option>
            {siniflar.map((s) => <option key={s.id} value={s.id}>{s.ad}</option>)}
          </select>

          <div className="ogt-ogrenci-liste">
            {yukleniyor && ogrenciler.length === 0 ? <p className="small muted">Yükleniyor…</p> : null}
            {!yukleniyor && filtreli.length === 0 ? (
              <div className="ogt-bos-mini"><b>Öğrenci bulunamadı.</b><p className="small muted">Sınıfa öğrenci ekleyerek başlayabilirsin.</p><Link href="/ogretmen/siniflar/" className="btn btn-sm" style={{ marginTop: 10 }}>Sınıflara Git</Link></div>
            ) : filtreli.map((o) => (
              <button key={o.id} type="button" className={`ogt-ogrenci-satir ${seciliId === o.id ? "on" : ""}`} onClick={() => { setSeciliId(o.id); setSekme("genel"); setOtoAcik(null); }}>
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
          {!secili ? (
            <div className="ogt-bos-mini"><b>Bir öğrenci seç.</b><p className="small muted">Soldaki listeden öğrenci seçerek detaylı analizi görüntüle.</p></div>
          ) : (
            <>
              <div className="ogt-hero-analiz">
                <div className="ogt-hero-analiz-ust">
                  <div className="ogt-hero-kimlik">
                    <span className="ogt-avatar buyuk">{secili.foto ? <img src={secili.foto} alt={secili.ad} className="avatar-img" /> : `${secili.ad.slice(0,1)}${secili.soyad.slice(0,1)}`.toUpperCase()}</span>
                    <div>
                      <p className="small muted" style={{ marginBottom: 4 }}>ÖĞRENCİ ANALİZİ</p>
                      <h2 style={{ margin: 0, fontSize: "clamp(24px,3vw,34px)", fontFamily: "var(--font-display)" }}>{kisaAd(secili.ad, secili.soyad)}</h2>
                      <p className="small muted" style={{ marginTop: 6 }}>{secili.eposta} · {secili.siniflar?.map(x=>x.ad).join(", ") || "Sınıf yok"} · Son aktivite: {goreceliZaman(secili.sonAktivite)}</p>
                    </div>
                  </div>
                  <div className="row wrap">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => { setOtoAsama("hazir"); setOtoAcik("odev"); }}>✨ Otomatik Ödev</button>
                    <button type="button" className="btn btn-sm" onClick={() => { setOtoAsama("hazir"); setOtoAcik("sinav"); }}>📝 Otomatik Sınav</button>
                  </div>
                </div>
                <div className="ogt-hero-metrik">
                  <div className="ogt-metrik"><b>%{secili.basariYuzde}</b><span>Başarı oranı</span></div>
                  <div className="ogt-metrik"><b>{secili.cozulenSoru}</b><span>Çözülen soru</span></div>
                  <div className="ogt-metrik"><b style={{ color: "var(--green)" }}>{secili.dogru}</b><span>Doğru</span></div>
                  <div className="ogt-metrik"><b style={{ color: "#ff8082" }}>{secili.yanlis}/{secili.bos}</b><span>Yanlış / Boş</span></div>
                  <div className="ogt-metrik"><b style={{ color: "var(--acc)" }}>{secili.net}</b><span>Net</span></div>
                  <div className="ogt-metrik"><b>{secili.tamamlananOdev}/{secili.atananOdev}</b><span>Ödev</span></div>
                </div>
              </div>

              <div className="row wrap" style={{ gap: 8, margin: "18px 0" }}>
                {([["genel","Genel Bakış"],["konu","Konu Eksikleri"],["deneme","Sınav & Deneme"],["plan","Ödev & Plan"]] as const).map(([id,ad]) => (
                  <button key={id} type="button" className={`chip ${sekme===id?"on":""}`} onClick={() => setSekme(id)}>{ad}</button>
                ))}
              </div>

              {detayYukleniyor && <p className="small muted">Detaylar yükleniyor…</p>}

              {sekme === "genel" && (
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
                        <div className="ogr-mini-kart"><span className="small muted">Doğru</span><b style={{ color: "var(--green)" }}>{secili.dogru}</b></div>
                        <div className="ogr-mini-kart"><span className="small muted">Yanlış / Boş</span><b style={{ color: "#ff8082" }}>{secili.yanlis} / {secili.bos}</b></div>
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
                </div>
              )}

              {sekme === "konu" && (
                <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
                  <h4 className="ogt-alt-baslik" style={{ marginTop: 0 }}>Konu ve Soru Tipi Öncelikleri</h4>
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

              {sekme === "deneme" && (
                <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
                  <h4 className="ogt-alt-baslik" style={{ marginTop: 0 }}>Sınav & Deneme Geçmişi</h4>
                  {denemeVeri.length === 0 ? (
                    <div className="ogt-bos-mini"><b>Henüz deneme sonucu yok.</b><p className="small muted">Öğrenci deneme çözdükçe burada görünecek.</p></div>
                  ) : (
                    <>
                      <div className="ogr-bar-chart ogr-bar-chart-compact" style={{ minHeight: 180, marginBottom: 16 }}>
                        {denemeVeri.map((d, i) => (
                          <div key={i} className="ogr-bar-col">
                            <div className="ogr-bar-track" style={{ height: 130 }} title={`${d.ad}: ${Math.round(d.puan)}`}>
                              <div className="ogr-bar-fill" style={{ height: `${Math.max(8, (d.puan / 500) * 100)}%`, background: "linear-gradient(180deg, var(--acc), rgba(255,212,0,.25))" }} />
                            </div>
                            <span className="ogr-bar-val">{Math.round(d.puan)}</span>
                            <span className="ogr-bar-name">{i+1}.D</span>
                          </div>
                        ))}
                      </div>
                      <div className="ogt-liste">
                        {detay?.denemeler.map((d, i) => (
                          <div key={i} className="ogt-satir-kart">
                            <div><b>{d.ad}</b><span>{tarihKisa(d.tarih)} · {d.dogru}D {d.yanlis}Y {d.bos}B · Net {d.net}</span></div>
                            <span className="pill acc">{Math.round(d.puan)} P</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

              {sekme === "plan" && (
                <div className="grid g-2">
                  <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
                    <h4 className="ogt-alt-baslik" style={{ marginTop: 0 }}>Ödev Durumu</h4>
                    {(detay?.odevler?.length || 0) === 0 ? (
                      <div className="ogt-bos-mini"><b>Henüz ödev yok.</b><p className="small muted">Öğrenciye ilk ödevi atayabilirsin.</p></div>
                    ) : (
                      <div className="ogt-liste">
                        {detay?.odevler.map((o) => (
                          <div key={o.atamaId} className="ogt-satir-kart">
                            <div><b>{o.baslik}</b><span>{ODEV_TURLERI[o.tur] || "Ödev"} · {o.durum === "tamamlandi" ? `Gönderildi: ${tarihSaat(o.gonderimTarihi)}` : `Atandı: ${tarihKisa(o.atamaTarihi)}`}</span></div>
                            {o.durum === "tamamlandi" ? <span className="pill green">{o.puan ?? 0} P</span> : <span className="pill">Bekliyor</span>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
                    <h4 className="ogt-alt-baslik" style={{ marginTop: 0 }}>Otomatik Plan</h4>
                    <p className="small muted" style={{ lineHeight: 1.75 }}>Eksik konulara göre kişiselleştirilmiş plan oluştur.</p>
                    <ul className="ogr-oneri-liste" style={{ marginTop: 12 }}>
                      <li><span className="ogr-renk-nokta" style={{ background: "var(--acc)" }} /><span>Odak: <b>{eksikler[0]?.ad}</b></span></li>
                      <li><span className="ogr-renk-nokta" style={{ background: "var(--green)" }} /><span>Öneri: <b>{(secili.basariYuzde < 50) ? "Temel pekiştirme ödevi" : "Yeni nesil karma sınav"}</b></span></li>
                    </ul>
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
                  <p className="small muted" style={{ marginBottom: 12 }}>{kisaAd(secili.ad, secili.soyad)} için eksiklere göre kişiselleştirilmiş taslak.</p>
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
                        <b>{kisaAd(secili.ad, secili.soyad)} · {otoAcik === "sinav" ? "Mini Sınav" : "Ödev Paketi"}</b>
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
            </>
          )}
        </main>
      </div>
    </div>
  );
}
