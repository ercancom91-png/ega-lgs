"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useVeri, ozetHesapla } from "@/lib/store";
import { aktifRozetler } from "@/lib/rozetler";
import { BANK } from "@/lib/questions";
import { CIKMIS_YILLAR } from "@/lib/exams";
import { modalAc } from "@/lib/modal";
import { aktifOturumAl, OTURUM_OLAY } from "@/lib/supabase";
import OgrenciOdevPanel from "@/components/OgrenciOdevPanel";
import GirisKayitModal from "@/components/GirisKayitModal";
import { DERS_ADI, DERS_RENK, Ders } from "@/lib/types";

const DERSLER = Object.keys(DERS_ADI) as Ders[];

const IKON = {
  kitap: (<svg viewBox="0 0 24 24" width="28" height="28" fill="none" aria-hidden="true"><path d="M5 4.5h10a2 2 0 0 1 2 2V20l-3-2-3 2-3-2-3 2V4.5Z" stroke="var(--acc)" strokeWidth="1.8"/><path d="M8 8h5M8 11h5" stroke="var(--acc)" strokeWidth="1.8"/></svg>),
  test: (<svg viewBox="0 0 24 24" width="28" height="28" fill="none" aria-hidden="true"><rect x="4" y="4" width="16" height="16" stroke="var(--acc)" strokeWidth="1.8"/><path d="M8 9h8M8 13h5" stroke="var(--acc)" strokeWidth="1.8"/></svg>),
  saat: (<svg viewBox="0 0 24 24" width="28" height="28" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8" stroke="var(--acc)" strokeWidth="1.8"/><path d="M12 8v4l3 2" stroke="var(--acc)" strokeWidth="1.8"/></svg>),
  grafik: (<svg viewBox="0 0 24 24" width="28" height="28" fill="none" aria-hidden="true"><path d="M4 19h16M7 16V9m5 7V5m5 11v-7" stroke="var(--acc)" strokeWidth="1.8"/></svg>),
};

const OZELLIKLER = [
  { ikon: IKON.kitap, baslik: "Gerçek Çıkmış Sorular", metin: "2018–2025 MEB LGS soruları ve cevap anahtarlarıyla gerçek sınav provası." },
  { ikon: IKON.test, baslik: "Konu Konu Soru Bankası", metin: "Ders ve konuya göre süz, istediğin kadar soru çöz, eksiklerini gör." },
  { ikon: IKON.saat, baslik: "Resmî Süre Simülasyonu", metin: "Sözel ve sayısal oturumları gerçek LGS süreleriyle çöz." },
  { ikon: IKON.grafik, baslik: "Akıllı Takip", metin: "İlerleme, net, hedef puan ve ödev takibini tek ekranda gör." },
];

type Panel = "ozet" | "dersler" | "odevler" | "etkinlik" | "plan";

type OtoTur = "odev" | "sinav";
interface OtoPlan {
  id: string;
  tur: OtoTur;
  baslik: string;
  ders: string;
  konu: string;
  soruSayisi: number;
  zorluk: string;
  sure: string;
  tarih: string;
}

export default function AnaSayfa() {
  const veri = useVeri();
  const ozet = ozetHesapla(veri);
  const [oturumVar, setOturumVar] = useState(false);
  const [hazir, setHazir] = useState(false);
  const [panel, setPanel] = useState<Panel>("ozet");
  const [otoAcik, setOtoAcik] = useState<OtoTur | null>(null);
  const [otoDers, setOtoDers] = useState<string>("Matematik");
  const [otoZorluk, setOtoZorluk] = useState("LGS Yeni Nesil");
  const [otoSoru, setOtoSoru] = useState(10);
  const [otoAsama, setOtoAsama] = useState<"hazir" | "tarama" | "sonuc">("hazir");
  const [planlar, setPlanlar] = useState<OtoPlan[]>([]);
  const [demoSekme, setDemoSekme] = useState<"genel" | "konu" | "deneme">("genel");
  const [misafirOnay, setMisafirOnay] = useState(false);
  const [gateHazir, setGateHazir] = useState(false);
  const [gateModal, setGateModal] = useState<"giris"|"kayit"|null>(null);

  useEffect(() => {
    try {
      const ham = localStorage.getItem("ega.oto.planlar.v1");
      if (ham) setPlanlar(JSON.parse(ham));
    } catch {}
    try { setMisafirOnay(sessionStorage.getItem("ega.misafir.v1") === "1"); } catch {}
    setGateHazir(true);
  }, []);

  useEffect(() => {
    const els = Array.from(document.querySelectorAll('.panel, .tanitim-ozellik, .ogr-ders-kart, .kpi, .tanitim-mini-kart, .ogr-etkinlik-kart, .tanitim-demo'));
    els.forEach((el) => el.classList.add('reveal'));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('gorundu'); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    els.forEach((el) => io.observe(el));
    // show already visible
    requestAnimationFrame(() => els.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) el.classList.add('gorundu');
    }));
    return () => io.disconnect();
  }, [oturumVar, panel, demoSekme]);

  useEffect(() => {
    const guncelle = () => {
      try {
        const ham = localStorage.getItem("ega.lgs.oracle.session.v1");
        setOturumVar(Boolean(ham) || Boolean(aktifOturumAl()));
      } catch {
        setOturumVar(Boolean(aktifOturumAl()));
      }
    };
    guncelle();
    setHazir(true);
    window.addEventListener(OTURUM_OLAY, guncelle);
    window.addEventListener("storage", guncelle);
    return () => {
      window.removeEventListener(OTURUM_OLAY, guncelle);
      window.removeEventListener("storage", guncelle);
    };
  }, []);

  const kazanilan = aktifRozetler(veri, ozet);
  const ilerleme = Math.min(100, Math.round((ozet.enIyiPuan / Math.max(1, veri.profil.hedefPuan)) * 100));
  const bugunKalan = Math.max(0, veri.profil.hedefGunlukSoru - ozet.bugunCozulen);

  const dersIstatistik = useMemo(() => {
    return DERSLER.map((ders) => {
      const soruIdleri = new Set(BANK.filter((s) => s.ders === ders).map((s) => s.id));
      let dogru = 0;
      let yanlis = 0;
      let cozulen = 0;
      Object.entries(veri.sorular).forEach(([id, d]) => {
        if (!soruIdleri.has(id)) return;
        dogru += d.dogru;
        yanlis += d.yanlis;
        cozulen += d.dogru + d.yanlis + d.bos;
      });
      const toplam = BANK.filter((s) => s.ders === ders).length;
      const yuzde = cozulen ? Math.round((dogru / Math.max(1, dogru + yanlis)) * 100) : 0;
      return { ders, ad: DERS_ADI[ders], renk: DERS_RENK[ders], cozulen, toplam, yuzde };
    });
  }, [veri.sorular]);

  const zayifDersler = [...dersIstatistik].sort((a, b) => a.yuzde - b.yuzde).slice(0, 2);

  if (!hazir) {
    return <div className="home-wide" style={{ minHeight: "60vh" }} />;
  }

  /* ========================= GİRİŞ YAPMIŞ ÖĞRENCİ: ANALİZ PANELİ ========================= */
  if (oturumVar) {
    return (
      <div className="home-wide ogr-panel-sayfa">
        <div className="arka-vektorler" aria-hidden="true">
          <span className="av av-a">∑</span>
          <span className="av av-b">π</span>
          <span className="av av-c">⚛</span>
          <span className="av av-d">△</span>
          <span className="av av-e">∞</span>
          <span className="av av-f">✎</span>
          <span className="av av-g">√</span>
          <span className="av av-h">Aa</span>
        </div>

        <section className="ogr-hero panel panel-pad">
          <div>
            <p className="eyebrow">ÖĞRENCİ PANELİ</p>
            <h1 className="h-sec" style={{ margin: "10px 0 8px" }}>
              Merhaba, {veri.profil.ad || "Öğrenci"}
            </h1>
            <p className="lead">
              Derslerini, ödevlerini ve gelişimini buradan takip et.
            </p>
          </div>
          <div className="ogr-hero-not">
            <span className="pill acc">Hedef {veri.profil.hedefPuan}</span>
            <span className="pill green">{kazanilan.size} rozet</span>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => { setOtoAsama("hazir"); setOtoAcik("odev"); }}>✨ Otomatik Ödev Oluştur</button>
            <button type="button" className="btn btn-sm" onClick={() => { setOtoAsama("hazir"); setOtoAcik("sinav"); }}>📝 Otomatik Sınav Oluştur</button>
          </div>
        </section>

        <div className="ogr-duzen">
          <aside className="ogr-sidebar panel panel-pad">
            <p className="eyebrow" style={{ marginBottom: 10 }}>MENÜ</p>
            <button type="button" className={`ogr-menu ${panel === "ozet" ? "on" : ""}`} onClick={() => setPanel("ozet")}>
              <span className="ogr-menu-ikon">📊</span><span>Genel Bakış</span>
            </button>
            <button type="button" className={`ogr-menu ${panel === "dersler" ? "on" : ""}`} onClick={() => setPanel("dersler")}>
              <span className="ogr-menu-ikon">📚</span><span>Derslerim</span>
            </button>
            <button type="button" className={`ogr-menu ${panel === "odevler" ? "on" : ""}`} onClick={() => setPanel("odevler")}>
              <span className="ogr-menu-ikon">📝</span><span>Ödevlerim</span>
            </button>
            <button type="button" className={`ogr-menu ${panel === "etkinlik" ? "on" : ""}`} onClick={() => setPanel("etkinlik")}>
              <span className="ogr-menu-ikon">🎯</span><span>Etkinlik & Takip</span>
            </button>

            <button type="button" className={`ogr-menu ${panel === "plan" ? "on" : ""}`} onClick={() => setPanel("plan")}>
              <span className="ogr-menu-ikon">✨</span><span>Akıllı Plan</span>
            </button>

            <div className="ogr-sidebar-alt">
              <div className="ogr-mini-kart">
                <span className="small muted">Günlük hedef</span>
                <b>{ozet.bugunCozulen} / {veri.profil.hedefGunlukSoru}</b>
              </div>
              <Link href="/denemeler/" className="btn btn-primary btn-sm" style={{ width: "100%", justifyContent: "center" }}>
                Deneme Çöz
              </Link>
            </div>
          </aside>

          <main className="ogr-main">
            <div className="grid g-4 ogr-kpi-grid">
              <div className="kpi"><div className="v">{ozet.toplamSoru}</div><div className="k">Çözülen soru</div></div>
              <div className="kpi"><div className="v" style={{ color: "var(--green)" }}>%{ozet.dogruYuzde}</div><div className="k">Doğruluk</div></div>
              <div className="kpi"><div className="v" style={{ color: "var(--acc)" }}>{ozet.net}</div><div className="k">Toplam net</div></div>
              <div className="kpi"><div className="v" style={{ color: "var(--blue)" }}>{ozet.enIyiPuan || "—"}</div><div className="k">En iyi puan</div></div>
            </div>

            {panel === "ozet" && (
              <div className="stack" style={{ gap: 22 }}>
                <div className="grid g-2">
                  <div className="panel panel-pad">
                    <div className="between wrap" style={{ marginBottom: 10 }}>
                      <h3 style={{ margin: 0, fontSize: 20, fontFamily: "var(--font-display)" }}>Hedef İlerlemesi</h3>
                      <span className="pill acc">%{ilerleme}</span>
                    </div>
                    <div className="ogr-donut-wrap">
                      <svg className="ogr-donut" viewBox="0 0 120 120" aria-label="Hedef ilerleme">
                        <circle cx="60" cy="60" r="52" fill="none" stroke="#232327" strokeWidth="12" />
                        <circle cx="60" cy="60" r="52" fill="none" stroke="var(--acc)" strokeWidth="12"
                          strokeDasharray={`${Math.round(327 * ilerleme / 100)} 327`} strokeLinecap="butt" transform="rotate(-90 60 60)" className="ogr-donut-val" />
                        <text x="60" y="56" textAnchor="middle" className="ogr-donut-big">{ozet.enIyiPuan || 0}</text>
                        <text x="60" y="74" textAnchor="middle" className="ogr-donut-sm">/ {veri.profil.hedefPuan}</text>
                      </svg>
                      <div className="ogr-donut-meta">
                        <div className="ogr-mini-kart"><span className="small muted">Bugün çözülen</span><b>{ozet.bugunCozulen}</b></div>
                        <div className="ogr-mini-kart"><span className="small muted">Günlük hedef</span><b>{veri.profil.hedefGunlukSoru}</b></div>
                        <p className="small muted" style={{ margin: 0 }}>{bugunKalan === 0 ? "Bugünkü hedefin tamam." : `Bugün ${bugunKalan} soru kaldı.`}</p>
                      </div>
                    </div>
                  </div>

                  <div className="panel panel-pad">
                    <div className="between wrap" style={{ marginBottom: 10 }}>
                      <h3 style={{ margin: 0, fontSize: 20, fontFamily: "var(--font-display)" }}>Öneriler & Aksiyonlar</h3>
                    </div>
                    <ul className="ogr-oneri-liste">
                      {zayifDersler.map((d) => (
                        <li key={d.ders}>
                          <span className="ogr-renk-nokta" style={{ background: d.renk }} />
                          <span><b>{d.ad}</b> odak alanı — başarı %{d.yuzde}. Bu dersten pratik yap.</span>
                        </li>
                      ))}
                      <li><span className="ogr-renk-nokta" style={{ background: "var(--acc)" }} /><span>Günlük hedefin: <b>{veri.profil.hedefGunlukSoru} soru</b>.</span></li>
                    </ul>
                    <div className="row wrap" style={{ marginTop: 16 }}>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => { setOtoAsama("hazir"); setOtoAcik("sinav"); }}>Otomatik Sınav Oluştur</button>
                      <button type="button" className="btn btn-sm" onClick={() => modalAc("rastgele")}>Rastgele Soru</button>
                      <Link href="/banka/" className="btn btn-ghost btn-sm">Konu Testi Çöz</Link>
                    </div>
                  </div>
                </div>

                <div className="panel panel-pad">
                  <div className="between wrap" style={{ marginBottom: 14 }}>
                    <h3 style={{ margin: 0, fontSize: 20, fontFamily: "var(--font-display)" }}>Ders Performansı</h3>
                    <button type="button" className="avatar-link" onClick={() => setPanel("dersler")}>Tüm dersler →</button>
                  </div>
                  <div className="ogr-bar-chart">
                    {dersIstatistik.map((d) => (
                      <div key={d.ders} className="ogr-bar-col">
                        <div className="ogr-bar-track" title={`${d.ad}: %${d.yuzde}`}>
                          <div className="ogr-bar-fill" style={{ height: `${Math.max(6, d.yuzde)}%`, background: d.renk }} />
                        </div>
                        <span className="ogr-bar-val">%{d.yuzde}</span>
                        <span className="ogr-bar-name">{d.ad.replace("T.C. İnkılap Tarihi", "İnkılap").replace("Din Kültürü", "Din")}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {panel === "dersler" && (
              <div className="panel panel-pad">
                <p className="eyebrow">DERSLERİM</p>
                <h2 className="h-sec" style={{ fontSize: 26, margin: "10px 0 16px" }}>Ders bazlı ilerleme</h2>
                <div className="ogr-ders-kartlar">
                  {dersIstatistik.map((d) => (
                    <Link key={d.ders} href={`/dersler/${d.ders.toLowerCase().replace("ı","i").replace("ç","c").replace("ş","s").replace("ğ","g").replace("ö","o").replace("ü","u")}/`} className="ogr-ders-kart">
                      <div className="between">
                        <b>{d.ad}</b>
                        <span className="pill" style={{ borderColor: d.renk, color: d.renk }}>%{d.yuzde}</span>
                      </div>
                      <div className="bar" style={{ marginTop: 10 }}><i style={{ width: `${Math.min(100, (d.cozulen / Math.max(1, d.toplam)) * 100)}%`, background: d.renk }} /></div>
                      <p className="small muted" style={{ marginTop: 8 }}>{d.cozulen} çözüldü · {d.toplam} soru havuzu</p>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {panel === "odevler" && (
              <div className="panel panel-pad">
                <p className="eyebrow">ÖDEVLERİM</p>
                <h2 className="h-sec" style={{ fontSize: 26, margin: "10px 0 16px" }}>Atanan ödevler ve durumun</h2>
                <OgrenciOdevPanel />
              </div>
            )}

            {panel === "etkinlik" && (
              <div className="stack" style={{ gap: 22 }}>
                <div className="panel panel-pad">
                  <p className="eyebrow">ETKİNLİK & TAKİP</p>
                  <h2 className="h-sec" style={{ fontSize: 26, margin: "10px 0 16px" }}>Çalışma özeti</h2>
                  <div className="grid g-3">
                    <div className="ogr-etkinlik-kart">
                      <span className="ogr-etkinlik-ikon">🔥</span>
                      <b>{veri.uzunluk} gün</b>
                      <span className="small muted">Çalışma serisi</span>
                    </div>
                    <div className="ogr-etkinlik-kart">
                      <span className="ogr-etkinlik-ikon">✅</span>
                      <b>{ozet.bugunCozulen} soru</b>
                      <span className="small muted">Bugün çözülen</span>
                    </div>
                    <div className="ogr-etkinlik-kart">
                      <span className="ogr-etkinlik-ikon">🏆</span>
                      <b>{kazanilan.size} rozet</b>
                      <span className="small muted">Kazanılan</span>
                    </div>
                  </div>
                </div>
                <div className="panel panel-pad">
                  <p className="eyebrow">SON DENEMELER</p>
                  {veri.denemeler.length === 0 ? (
                    <p className="small muted" style={{ marginTop: 10 }}>Henüz deneme çözmedin. İlk denemeni başlat.</p>
                  ) : (
                    <div className="stack" style={{ gap: 10, marginTop: 12 }}>
                      {veri.denemeler.slice(0, 5).map((d) => (
                        <div key={d.id} className="ogr-deneme-satir">
                          <div>
                            <b style={{ fontSize: 14 }}>{d.ad}</b>
                            <div className="small muted">{new Date(d.tarih).toLocaleDateString("tr-TR")} · {d.net} net</div>
                          </div>
                          <span className="pill acc">{d.puan} puan</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <Link href="/istatistik/" className="btn btn-sm" style={{ marginTop: 14 }}>Tüm istatistikler →</Link>
                </div>
              </div>
            )}

            {panel === "plan" && (
              <div className="stack" style={{ gap: 22 }}>
                <div className="panel panel-pad">
                  <div className="between wrap" style={{ marginBottom: 12, gap: 10 }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: 22, fontFamily: "var(--font-display)" }}>Akıllı Plan</h3>
                      <p className="small muted" style={{ marginTop: 6 }}>Eksiklerine göre kişiselleştirilmiş ödev ve sınav oluştur.</p>
                    </div>
                    <div className="row wrap">
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => { setOtoAsama("hazir"); setOtoAcik("odev"); }}>✨ Otomatik Ödev</button>
                      <button type="button" className="btn btn-sm" onClick={() => { setOtoAsama("hazir"); setOtoAcik("sinav"); }}>📝 Otomatik Sınav</button>
                    </div>
                  </div>
                  <div className="grid g-3">
                    {zayifDersler.map((d) => (
                      <div key={d.ders} className="ogr-etkinlik-kart" style={{ textAlign: "left" }}>
                        <span className="small muted">Öncelikli alan</span>
                        <b style={{ fontSize: 20, marginTop: 6 }}>{d.ad}</b>
                        <span className="small muted" style={{ marginTop: 6, display: "block" }}>Başarı %{d.yuzde} · odak önerilir</span>
                      </div>
                    ))}
                    <div className="ogr-etkinlik-kart" style={{ textAlign: "left" }}>
                      <span className="small muted">Önerilen tempo</span>
                      <b style={{ fontSize: 20, marginTop: 6 }}>{veri.profil.hedefGunlukSoru} soru/gün</b>
                      <span className="small muted" style={{ marginTop: 6, display: "block" }}>Hedef: {veri.profil.hedefPuan} puan</span>
                    </div>
                  </div>
                </div>

                <div className="panel panel-pad">
                  <h3 style={{ margin: 0, fontSize: 20, fontFamily: "var(--font-display)" }}>Oluşturulan Planlar</h3>
                  {planlar.length === 0 ? (
                    <p className="small muted" style={{ marginTop: 12 }}>Henüz plan yok. Yukarıdan otomatik ödev veya sınav oluştur.</p>
                  ) : (
                    <div className="stack" style={{ gap: 10, marginTop: 14 }}>
                      {planlar.map((p) => (
                        <div key={p.id} className="ogr-deneme-satir">
                          <div>
                            <b style={{ fontSize: 14 }}>{p.baslik}</b>
                            <div className="small muted">{p.ders} · {p.konu} · {p.soruSayisi} soru · {p.zorluk}</div>
                          </div>
                          <span className={`pill ${p.tur === "sinav" ? "acc" : "green"}`}>{p.tur === "sinav" ? "Sınav" : "Ödev"}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </main>
        </div>

        {otoAcik && (
          <div className="modal-bg" role="dialog" aria-modal="true">
            <div className="modal">
              <div className="row between" style={{ marginTop: 0, marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>{otoAcik === "sinav" ? "📝 Otomatik Sınav Oluştur" : "✨ Otomatik Ödev Oluştur"}</h3>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOtoAcik(null)}>Kapat</button>
              </div>
              <p className="small muted" style={{ marginBottom: 14 }}>Eksik derslerine göre kişiselleştirilmiş bir {otoAcik === "sinav" ? "sınav" : "ödev"} taslağı hazırlanır.</p>

              {otoAsama === "hazir" && (
                <div className="stack" style={{ gap: 12 }}>
                  <label className="stack" style={{ gap: 6 }}>
                    <span className="small muted">Ders</span>
                    <select value={otoDers} onChange={(e) => setOtoDers(e.target.value)}>
                      {dersIstatistik.map((d) => <option key={d.ders} value={d.ad}>{d.ad} (başarı %{d.yuzde})</option>)}
                    </select>
                  </label>
                  <label className="stack" style={{ gap: 6 }}>
                    <span className="small muted">Zorluk</span>
                    <select value={otoZorluk} onChange={(e) => setOtoZorluk(e.target.value)}>
                      <option>Temel</option>
                      <option>Orta</option>
                      <option>LGS Yeni Nesil</option>
                    </select>
                  </label>
                  <label className="stack" style={{ gap: 6 }}>
                    <span className="small muted">Soru sayısı: {otoSoru}</span>
                    <input type="range" min={5} max={30} value={otoSoru} onChange={(e) => setOtoSoru(Number(e.target.value))} />
                  </label>
                  <button type="button" className="btn btn-primary" onClick={() => {
                    setOtoAsama("tarama");
                    setTimeout(() => setOtoAsama("sonuc"), 900);
                  }}>Eksikleri Analiz Et ve Oluştur</button>
                </div>
              )}

              {otoAsama === "tarama" && (
                <div className="panel panel-pad" style={{ textAlign: "center", background: "var(--panel-2)" }}>
                  <div className="ogt-tarama" aria-hidden="true"><span /></div>
                  <b style={{ display: "block", marginTop: 10 }}>Eksik konular analiz ediliyor...</b>
                  <p className="small muted" style={{ marginTop: 6 }}>{otoDers} için zayıf kazanımlar taranıyor.</p>
                </div>
              )}

              {otoAsama === "sonuc" && (
                <div className="stack" style={{ gap: 12 }}>
                  <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
                    <b style={{ display: "block", fontSize: 18 }}>{otoDers} {otoAcik === "sinav" ? "Mini Sınavı" : "Ödev Paketi"}</b>
                    <p className="small muted" style={{ marginTop: 8, lineHeight: 1.7 }}>
                      Konu odağı: {zayifDersler[0]?.ad || otoDers} eksikleri · {otoSoru} soru · {otoZorluk} · Tahmini süre {otoAcik === "sinav" ? Math.max(10, otoSoru * 2) + " dk" : Math.max(15, otoSoru * 3) + " dk"}
                    </p>
                    <div className="row wrap" style={{ marginTop: 10 }}>
                      <span className="pill acc">{otoSoru} soru</span>
                      <span className="pill">{otoZorluk}</span>
                      <span className="pill green">Kişiselleştirildi</span>
                    </div>
                  </div>
                  <div className="row wrap">
                    <button type="button" className="btn btn-primary" onClick={() => {
                      const yeni: OtoPlan = {
                        id: String(Date.now()),
                        tur: otoAcik,
                        baslik: `${otoDers} ${otoAcik === "sinav" ? "Mini Sınavı" : "Ödev Paketi"}`,
                        ders: otoDers,
                        konu: (zayifDersler[0]?.ad || otoDers) + " eksikleri",
                        soruSayisi: otoSoru,
                        zorluk: otoZorluk,
                        sure: otoAcik === "sinav" ? Math.max(10, otoSoru * 2) + " dk" : Math.max(15, otoSoru * 3) + " dk",
                        tarih: new Date().toLocaleDateString("tr-TR"),
                      };
                      const sonraki = [yeni, ...planlar].slice(0, 20);
                      setPlanlar(sonraki);
                      try { localStorage.setItem("ega.oto.planlar.v1", JSON.stringify(sonraki)); } catch {}
                      setOtoAcik(null);
                      setPanel("plan");
                    }}>Kaydet ve Plana Ekle</button>
                    <button type="button" className="btn btn-ghost" onClick={() => setOtoAsama("hazir")}>Düzenle</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ========================= İLK AÇILIŞ: LOGIN GATE ========================= */
  if (gateHazir && !oturumVar && !misafirOnay) {
    return (
      <div className="gate-sayfa">
        <div className="arka-vektorler" aria-hidden="true">
          <span className="av av-a">∑</span><span className="av av-b">π</span><span className="av av-c">⚛</span>
          <span className="av av-d">△</span><span className="av av-e">∞</span><span className="av av-f">✎</span>
          <span className="av av-g">√</span><span className="av av-h">Aa</span>
        </div>
        <div className="gate-kart panel panel-pad">
          <div className="gate-marka">
            <span className="brand-mark">E</span>
            <div>
              <b style={{ fontFamily: "var(--font-display)", fontSize: 28, display: "block" }}>EGA</b>
              <span className="small muted">LGS Hazırlık Platformu</span>
            </div>
          </div>
          <p className="eyebrow" style={{ display: "block", marginTop: 18 }}>HOŞ GELDİN</p>
          <h1 className="h-sec" style={{ margin: "10px 0 10px", fontSize: "clamp(30px,4vw,44px)" }}>Hedefine akıllı çalış.</h1>
          <p className="lead" style={{ maxWidth: 560 }}>Çıkmış sorular, denemeler ve kişisel analizle LGS hazırlığını tek yerden yönet.</p>

          <div className="gate-aksiyon">
            <button type="button" className="btn btn-primary btn-lg" style={{ width: "100%", justifyContent: "center" }} onClick={() => setGateModal("giris")}>Giriş Yap</button>
            <button type="button" className="btn btn-ghost btn-lg" style={{ width: "100%", justifyContent: "center" }} onClick={() => setGateModal("kayit")}>Üye Ol</button>
          </div>

          <button type="button" className="gate-misafir" onClick={() => { try { sessionStorage.setItem("ega.misafir.v1", "1"); } catch {} setMisafirOnay(true); }}>
            Üyeliksiz devam et →
          </button>

          <div className="gate-alt">
            <span>✓ Gerçek MEB soruları</span>
            <span>✓ Deneme simülasyonu</span>
            <span>✓ Akıllı takip</span>
          </div>
        </div>

        {gateModal && (
          <GirisKayitModal
            baslangicMod={gateModal}
            kapat={() => setGateModal(null)}
            basarili={() => {
              setGateModal(null);
              try { sessionStorage.setItem("ega.misafir.v1", "1"); } catch {}
              setMisafirOnay(true);
              window.location.reload();
            }}
          />
        )}
      </div>
    );
  }

  /* ========================= MİSAFİR: ÜRÜN TANITIMI ========================= */
  return (
    <div className="home-wide tanitim-sayfa">
      <div className="arka-vektorler" aria-hidden="true">
        <span className="av av-a">∑</span>
        <span className="av av-b">π</span>
        <span className="av av-c">⚛</span>
        <span className="av av-d">△</span>
        <span className="av av-e">∞</span>
        <span className="av av-f">✎</span>
        <span className="av av-g">√</span>
        <span className="av av-h">Aa</span>
      </div>

      <section className="tanitim-hero">
        <div className="tanitim-hero-ic">
          <h1 className="h-hero" style={{ marginTop: 0 }}>
            LGS&apos;de farkı
            <br />
            <span className="red">akıllı çalışma</span> yaratır.
          </h1>
          <p className="lead" style={{ marginTop: 20, maxWidth: 700 }}>
            Çıkmış sorular, gerçek süreli denemeler, konu analizi ve öğretmen ödevleri tek panelde.
            Ne çalışacağını bil, eksiklerini kapat, netlerini yükselt.
          </p>
          <div className="row wrap" style={{ marginTop: 28 }}>
            <button type="button" className="btn btn-primary btn-lg" onClick={() => modalAc("uyelik")}>Hemen Başla →</button>
          </div>
          <div className="tanitim-hero-guven">
            <span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" stroke="var(--acc)" strokeWidth="2.2"/></svg>Gerçek MEB soruları</span>
            <span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" stroke="var(--acc)" strokeWidth="2.2"/></svg>Akıllı performans takibi</span>
            <span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" stroke="var(--acc)" strokeWidth="2.2"/></svg>Öğretmen & öğrenci paneli</span>
          </div>
        </div>

        <div className="tanitim-hero-kartlar tanitim-hero-canli">
          <div className="tanitim-canli-kart panel panel-pad">
            <div className="between" style={{ marginBottom: 12 }}>
              <b style={{ fontFamily: "var(--font-display)" }}>Canlı Analiz Önizleme</b>
              <span className="pill green">Aktif</span>
            </div>
            <div className="tanitim-canli-puan">
              <span className="tanitim-canli-puan-v">412</span>
              <span className="small muted">tahmini puan</span>
            </div>
            <div className="bar" style={{ marginTop: 12 }}><i style={{ width: "74%" }} /></div>
            <div className="between small muted" style={{ marginTop: 8 }}><span>Hedef ilerleme</span><span>%74</span></div>
            <div className="tanitim-canli-mini-grid">
              <div><span className="small muted">Çözülen</span><b>1.240</b></div>
              <div><span className="small muted">Doğruluk</span><b>%78</b></div>
              <div><span className="small muted">Net</span><b>312</b></div>
            </div>
          </div>
          <div className="tanitim-mini-kart">
            <b>{BANK.length}</b>
            <span>Soru havuzu</span>
          </div>
          <div className="tanitim-mini-kart">
            <b>{CIKMIS_YILLAR.length}</b>
            <span>Çıkmış deneme yılı</span>
          </div>
        </div>
      </section>

      <section className="tanitim-ozellikler" id="ozellikler">
        <div className="tanitim-bolum-baslik">
          <h2 className="h-sec" style={{ marginTop: 10 }}>Neler sunuyor?</h2>
        </div>
        <div className="grid g-4">
          {OZELLIKLER.map((o) => (
            <div key={o.baslik} className="panel panel-pad tanitim-ozellik hover-card" tabIndex={0}>
              <div className="tanitim-ozellik-ikon">{o.ikon}</div>
              <h3>{o.baslik}</h3>
              <p className="small muted hover-card-aciklama" style={{ lineHeight: 1.75 }}>{o.metin}</p>
            </div>
          ))}
        </div>

        <div className="tanitim-ogretmen-spot" id="ogretmen-paneli">
          <div className="tanitim-ogretmen-spot-sol">
            <span className="pill" style={{marginBottom:12, display:"inline-flex"}}>ÖĞRETMEN PANELİ</span>
            <h3 style={{margin:"0 0 10px", fontFamily:"var(--font-display)", fontSize:"clamp(24px,3vw,36px)", lineHeight:1.15}}>Sınıfını yönet. Öğrencini anla.</h3>
            <p className="small muted" style={{lineHeight:1.9, maxWidth:560}}>Ödev ata, deneme sonucu gör, sınıf performansını tek panelden takip et. Öğretmenler için ayrı bir ana sayfa.</p>
            <div className="row wrap" style={{marginTop:18, gap:10}}>
              <Link href="/ogretmen/" className="btn btn-primary">Öğretmen Ana Sayfasına Git →</Link>
              <button type="button" className="btn btn-ghost" onClick={() => modalAc("uyelik")}>Öğretmen Girişi</button>
            </div>
          </div>
          <div className="tanitim-ogretmen-spot-sag">
            <div className="tanitim-ogretmen-spot-kutu"><b>01</b><span>Sınıf oluştur, kodla öğrenci ekle.</span></div>
            <div className="tanitim-ogretmen-spot-kutu"><b>02</b><span>Ödev ve deneme atayın, teslimi izleyin.</span></div>
            <div className="tanitim-ogretmen-spot-kutu"><b>03</b><span>Konu eksiğini görün, aksiyon alın.</span></div>
          </div>
        </div>
      </section>

      <section className="tanitim-dersler">
        <div className="tanitim-bolum-baslik">
          <h2 className="h-sec" style={{ marginTop: 10 }}>6 derste tam hazırlık</h2>
          <p className="small muted" style={{ marginTop: 8, maxWidth: 680 }}>Her ders için konu testleri, çıkmış sorular ve akıllı takip. Zayıf olduğun derse odaklan.</p>
        </div>
        <div className="tanitim-ders-grid">
          {DERSLER.map((d) => {
            const sayi = BANK.filter((s) => s.ders === d).length;
            const renk = DERS_RENK[d];
            const ikon: Record<string,string> = { Turkce:"T", Matematik:"∑", Fen:"⚛", Inkilap:"⏳", Din:"☪", Ingilizce:"A" };
            const acik: Record<string,string> = { Turkce:"Paragraf, sözel mantık ve dil bilgisi.", Matematik:"Problem çözme, yeni nesil sorular.", Fen:"Deney, grafik yorumlama ve bilimsel süreç.", Inkilap:"Kazanım odaklı tarih ve anayasa.", Din:"Kavram, ayet-hadis ve değerler.", Ingilizce:"Kelime, okuma ve dilbilgisi." };
            const slug = d.toLowerCase().replace("ı","i").replace("ç","c").replace("ş","s").replace("ğ","g").replace("ö","o").replace("ü","u");
            return (
              <Link key={d} href={`/dersler/${slug}/`} className="tanitim-ders-kart" style={{ ["--ders-renk" as string]: renk }}>
                <div className="tanitim-ders-kart-ust">
                  <span className="tanitim-ders-ikon" style={{ color: renk, borderColor: renk }}>{ikon[d]}</span>
                  <span className="pill" style={{ borderColor: renk, color: renk }}>{sayi} soru</span>
                </div>
                <h3>{DERS_ADI[d]}</h3>
                <p className="small muted">{acik[d]}</p>
                <span className="tanitim-ders-cta" style={{ color: renk }}>Çalışmaya başla →</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="tanitim-ozellikler" id="canli-analiz">
        <div className="tanitim-bolum-baslik">
          <h2 className="h-sec" style={{ marginTop: 10 }}>Canlı analiz önizlemesi</h2>
          <p className="small muted" style={{ marginTop: 8, maxWidth: 700 }}>Öğrenci panelinin nasıl çalıştığını giriş yapmadan incele.</p>
        </div>
        <div className="panel panel-pad tanitim-demo">
          <div className="tanitim-demo-sol">
            <div className="row wrap" style={{ gap: 8, marginBottom: 16 }}>
              {([
                ["genel","Genel Bakış"],
                ["konu","Konu Eksikleri"],
                ["deneme","Deneme Trendi"],
              ] as const).map(([id,ad]) => (
                <button key={id} type="button" className={`chip ${demoSekme===id?"on":""}`} onClick={()=>setDemoSekme(id)}>{ad}</button>
              ))}
            </div>
            {demoSekme === "genel" && (
              <div className="tanitim-demo-icerik">
                <p className="small muted" style={{ marginBottom: 12, lineHeight: 1.8 }}>Öğrencinin genel durumunu tek ekranda gör. Başarı oranı, tahmini puan ve hedefe kalan mesafe aynı anda takip edilir.</p>
                <div className="grid g-2">
                  <div className="ogr-etkinlik-kart" style={{textAlign:"left"}}><span className="small muted">Genel başarı</span><b style={{fontSize:30,marginTop:6}}>%74</b><div className="bar" style={{marginTop:10}}><i style={{width:"74%"}}/></div><span className="small muted" style={{marginTop:8,display:"block"}}>Son 30 günde +6 puan</span></div>
                  <div className="ogr-etkinlik-kart" style={{textAlign:"left"}}><span className="small muted">Tahmini LGS puanı</span><b style={{fontSize:30,marginTop:6}}>412</b><span className="small muted" style={{marginTop:8,display:"block"}}>Hedef 450 · kalan 38 puan</span></div>
                </div>
                <div className="tanitim-demo-metrik" style={{marginTop:12}}>
                  <span><b>1.240</b> çözülen soru</span><span><b>312</b> net</span><span><b>12</b> deneme</span>
                </div>
              </div>
            )}
            {demoSekme === "konu" && (
              <div className="tanitim-demo-icerik">
                <p className="small muted" style={{ marginBottom: 12, lineHeight: 1.8 }}>Hangi konuda eksik olduğunu net gör. Sistem zayıf konuları kırmızıyla öne çıkarır, güçlü konuları yeşille işaretler.</p>
                <div className="stack" style={{gap:10}}>
                  {[["Matematik · Cebirsel İfadeler",42,"#ff6b6b","Öncelik: yüksek"],["Fen Bilimleri · Basınç",58,"#ffd400","Tekrar önerilir"],["Türkçe · Paragraf",81,"#5fd38d","Güçlü konu"]].map(([ad,yuzde,renk,not])=> (
                    <div key={String(ad)}>
                      <div className="between" style={{gap:10}}><span className="small">{ad}</span><span className="small muted">{String(not)}</span><b className="small">%{yuzde as number}</b></div>
                      <div className="bar" style={{marginTop:6}}><i style={{width:`${yuzde}%`, background:String(renk)}}/></div>
                    </div>
                  ))}
                </div>
                <p className="small muted" style={{marginTop:12}}>Öneri: Bugün “Cebirsel İfadeler” konu testinden 15 soru çöz.</p>
              </div>
            )}
            {demoSekme === "deneme" && (
              <div className="tanitim-demo-icerik">
                <p className="small muted" style={{ marginBottom: 12, lineHeight: 1.8 }}>Deneme sonuçlarının zaman içindeki gelişimini takip et. Her deneme sonrası net ve puan grafiği güncellenir.</p>
                <div className="ogr-bar-chart" style={{minHeight:170}}>
                  {[280,320,345,368,392,412].map((p,i)=> (
                    <div key={i} className="ogr-bar-col">
                      <div className="ogr-bar-track" style={{height:130}}>
                        <div className="ogr-bar-fill" style={{height:`${Math.round((p/500)*100)}%`, background:"var(--acc)"}}/>
                      </div>
                      <span className="ogr-bar-val">{p}</span>
                      <span className="ogr-bar-name">{i+1}.D</span>
                    </div>
                  ))}
                </div>
                <p className="small muted" style={{marginTop:10}}>Son 6 denemede +132 puan artış. En iyi performans: 412 puan.</p>
              </div>
            )}
          </div>
          <div className="tanitim-demo-sag">
            {demoSekme === "genel" && (
              <>
                <h3 style={{marginTop:0, fontFamily:"var(--font-display)", fontSize:28}}>Tüm ilerleme tek ekranda.</h3>
                <p className="small muted" style={{marginTop:10, lineHeight:1.8}}>Öğrencinin puanı, çözüm sayısı ve hedefe uzaklığı tek bakışta görünür. Günlük çalışma dağılmadan net bir yön kazanır.</p>
                <div className="stack" style={{ gap: 8, marginTop: 16 }}>
                  <span className="small muted">• Tahmini puan ve hedef takibi</span>
                  <span className="small muted">• Çözülen soru ve net özeti</span>
                  <span className="small muted">• Haftalık gelişim göstergesi</span>
                </div>
              </>
            )}
            {demoSekme === "konu" && (
              <>
                <h3 style={{marginTop:0, fontFamily:"var(--font-display)", fontSize:28}}>Eksik konu hemen ortaya çıkar.</h3>
                <p className="small muted" style={{marginTop:10, lineHeight:1.8}}>Hangi derste hangi konuda zorlandığını renkli analizle gör. Zamanı güçlü konulara değil, gerçek ihtiyaca ayır.</p>
                <div className="stack" style={{ gap: 8, marginTop: 16 }}>
                  <span className="small muted">• Konu bazlı başarı yüzdesi</span>
                  <span className="small muted">• Öncelikli tekrar önerisi</span>
                  <span className="small muted">• Zayıf/güçlü konu ayrımı</span>
                </div>
              </>
            )}
            {demoSekme === "deneme" && (
              <>
                <h3 style={{marginTop:0, fontFamily:"var(--font-display)", fontSize:28}}>Deneme trendini adım adım izle.</h3>
                <p className="small muted" style={{marginTop:10, lineHeight:1.8}}>Her deneme sonucu grafiğe işlenir. Yükselişi, düşüşü ve kırılma noktalarını görerek bir sonraki denemeye daha hazır gir.</p>
                <div className="stack" style={{ gap: 8, marginTop: 16 }}>
                  <span className="small muted">• Deneme puanı geçmişi</span>
                  <span className="small muted">• Net/artış karşılaştırması</span>
                  <span className="small muted">• Son performans özeti</span>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="tanitim-ozellikler">
        <div className="tanitim-bolum-baslik">
          <h2 className="h-sec" style={{ marginTop: 10 }}>Nasıl çalışır?</h2>
        </div>
        <div className="grid g-3">
          {[
            { no: "01", b: "Çalış", m: "Konu konu test çöz, çıkmış sorularla pratik yap." },
            { no: "02", b: "Ölç", m: "Gerçek süreli denemelerle seviyeni gör." },
            { no: "03", b: "Geliş", m: "Analizleri takip et, eksik konulara odaklan." },
          ].map((a) => (
            <div key={a.no} className="panel panel-pad tanitim-ozellik hover-card" tabIndex={0}>
              <div className="tanitim-ozellik-ikon" style={{ color: "var(--acc)", fontFamily: "var(--font-display)", fontWeight: 800 }}>{a.no}</div>
              <h3>{a.b}</h3>
              <p className="small muted hover-card-aciklama" style={{ lineHeight: 1.75 }}>{a.m}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="tanitim-ozellikler">
        <div className="tanitim-bolum-baslik">
          <h2 className="h-sec" style={{ marginTop: 10 }}>Platformda neler var?</h2>
          <p className="small muted" style={{ marginTop: 8, maxWidth: 700 }}>Tüm araçlar tek yerde. Giriş yaptığında menünden hızlıca erişebilirsin.</p>
        </div>
        <div className="tanitim-harita-grid">
          {[
            { ikon:"◈", bas:"Dersler", met:"6 derste konu konu çalışma." },
            { ikon:"◎", bas:"Test Çöz", met:"Konu testi ve rastgele soru." },
            { ikon:"▣", bas:"MEB Kitapları", met:"Resmî kaynaklara erişim." },
            { ikon:"◷", bas:"Deneme Başlat", met:"Gerçek süreli LGS denemesi." },
            { ikon:"▦", bas:"İstatistikler", met:"Net, puan ve gelişim takibi." },
            { ikon:"◉", bas:"Öğretmen Paneli", met:"Sınıf, ödev ve öğrenci analizi." },
          ].map((k) => (
            <div key={k.bas} className="panel panel-pad hover-card tanitim-harita-kart" tabIndex={0}>
              <div className="tanitim-ozellik-ikon" style={{ color: "var(--acc)", fontFamily: "var(--font-display)", fontWeight: 800 }}>{k.ikon}</div>
              <h3>{k.bas}</h3>
              <p className="small muted hover-card-aciklama" style={{ lineHeight: 1.75 }}>{k.met}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="tanitim-ozellikler" id="sss">
        <div className="tanitim-bolum-baslik">
          <h2 className="h-sec" style={{ marginTop: 10 }}>Sık sorulan sorular</h2>
        </div>
        <div className="tanitim-sss">
          {[
            ["EGA ücretsiz mi?","EGA'daki temel hazırlık araçları ve deneme/soru içerikleri öğrencilerin kullanımına açıktır. Üyelikle ilerleme kaydedilir."],
            ["Sorular gerçek mi?","Sorular MEB çıkmış sınavları ve müfredata uygun kazanım odaklı kaynaklardan hazırlanır."],
            ["Öğretmen panelinde ne yapabilirim?","Sınıf oluşturabilir, öğrenci ilerlemesini izleyebilir, ödev ve deneme atayabilirsiniz."],
            ["İlerlemem kaydediliyor mu?","Evet. Giriş yaptığınızda çözülen sorular, deneme sonuçları ve ödev durumu hesabınıza kaydedilir."],
          ].map(([s,c])=>(
            <details key={s} className="tanitim-sss-item">
              <summary>{s}</summary>
              <p className="small muted">{c}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="tanitim-ozellikler">
        <div className="panel panel-pad tanitim-kapanis">
          <div>
            <h2 className="h-sec" style={{ fontSize: "clamp(28px,4vw,44px)" }}>LGS hazırlığını bir üst seviyeye taşı.</h2>
            <p className="small muted" style={{ marginTop: 10, maxWidth: 640, lineHeight: 1.8 }}>Gerçek sorular, akıllı analiz ve kişisel planla hedef puanına odaklan. Bugün başla.</p>
          </div>
          <div className="row wrap">
            <button type="button" className="btn btn-primary btn-lg" onClick={() => window.dispatchEvent(new CustomEvent("ega-modal", { detail: { tur: "uyelik", kayit: true } }))}>Hemen Başla</button>
          </div>
        </div>
      </section>

    </div>
  );
}
