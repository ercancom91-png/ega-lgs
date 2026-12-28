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
import { DERS_ADI, DERS_RENK, Ders } from "@/lib/types";

const DERSLER = Object.keys(DERS_ADI) as Ders[];

const OZELLIKLER = [
  { ikon: "📚", baslik: "Gerçek Çıkmış Sorular", metin: "2018–2025 MEB LGS soruları ve cevap anahtarlarıyla gerçek sınav provası." },
  { ikon: "🧪", baslik: "Konu Konu Soru Bankası", metin: "Ders ve konuya göre süz, istediğin kadar soru çöz, eksiklerini gör." },
  { ikon: "⏱", baslik: "Resmî Süre Simülasyonu", metin: "Sözel ve sayısal oturumları gerçek LGS süreleriyle çöz." },
  { ikon: "📈", baslik: "Akıllı Takip", metin: "İlerleme, net, hedef puan ve ödev takibini tek ekranda gör." },
];

type Panel = "ozet" | "dersler" | "odevler" | "etkinlik";

export default function AnaSayfa() {
  const veri = useVeri();
  const ozet = ozetHesapla(veri);
  const [oturumVar, setOturumVar] = useState(false);
  const [hazir, setHazir] = useState(false);
  const [panel, setPanel] = useState<Panel>("ozet");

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
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => modalAc("uret")}>Otomatik Sınav Oluştur</button>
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
          </main>
        </div>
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
          <p className="eyebrow">EGA · LGS HAZIRLIK PLATFORMU</p>
          <h1 className="h-hero" style={{ marginTop: 18 }}>
            LGS&apos;ye <span className="red">gerçek sınavla</span>
            <br />
            hazırlan.
          </h1>
          <p className="lead" style={{ marginTop: 20, maxWidth: 680 }}>
            Çıkmış sorular, konu testleri, deneme simülasyonu, öğretmen ödevleri ve
            akıllı takip — hepsi tek platformda.
          </p>
          <div className="row wrap" style={{ marginTop: 28 }}>
            <Link href="/giris/" className="btn btn-primary btn-lg">Ücretsiz Başla →</Link>
            <Link href="/ogretmen/giris/" className="btn btn-ghost btn-lg">Öğretmen Girişi</Link>
          </div>
        </div>

        <div className="tanitim-hero-kartlar">
          <div className="tanitim-mini-kart">
            <b>{BANK.length}</b>
            <span>Soru havuzu</span>
          </div>
          <div className="tanitim-mini-kart">
            <b>{CIKMIS_YILLAR.length}</b>
            <span>Çıkmış deneme yılı</span>
          </div>
          <div className="tanitim-mini-kart">
            <b>6</b>
            <span>Ders</span>
          </div>
        </div>
      </section>

      <section className="tanitim-ozellikler">
        <div className="tanitim-bolum-baslik">
          <p className="eyebrow">PLATFORM</p>
          <h2 className="h-sec" style={{ marginTop: 10 }}>Neler sunuyor?</h2>
        </div>
        <div className="grid g-4">
          {OZELLIKLER.map((o) => (
            <div key={o.baslik} className="panel panel-pad tanitim-ozellik">
              <div className="tanitim-ozellik-ikon">{o.ikon}</div>
              <h3>{o.baslik}</h3>
              <p className="small muted" style={{ marginTop: 8, lineHeight: 1.75 }}>{o.metin}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="tanitim-dersler">
        <div className="tanitim-bolum-baslik">
          <h2 className="h-sec" style={{ marginTop: 10 }}>6 derste tam hazırlık</h2>
          <p className="small muted" style={{ marginTop: 8, maxWidth: 680 }}>Türkçe’den Fen’e tüm LGS dersleri tek yerde. Konu seç, çöz, ilerlemeni gör.</p>
        </div>
        <div className="tanitim-ders-serit">
          {DERSLER.map((d) => (
            <div key={d} className="tanitim-ders-cip" style={{ borderColor: DERS_RENK[d] }}>
              <span className="ogr-renk-nokta" style={{ background: DERS_RENK[d] }} />
              <span>{DERS_ADI[d]}</span>
            </div>
          ))}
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
            <div key={a.no} className="panel panel-pad tanitim-ozellik">
              <div className="tanitim-ozellik-ikon" style={{ color: "var(--acc)", fontFamily: "var(--font-display)", fontWeight: 800 }}>{a.no}</div>
              <h3>{a.b}</h3>
              <p className="small muted" style={{ marginTop: 8, lineHeight: 1.75 }}>{a.m}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="tanitim-cift tek">
        <div className="panel panel-pad tanitim-cta-kart">
          <h3 style={{ marginTop: 4, fontSize: 30, fontFamily: "var(--font-display)" }}>Öğretmenler için güçlü bir panel.</h3>
          <p className="small muted" style={{ marginTop: 10, lineHeight: 1.8, maxWidth: 640 }}>
            Sınıf oluştur, ödev ve sınav ata, öğrenci ilerlemesini analiz et, eksik konuları gör ve aksiyon al.
          </p>
          <div className="row wrap" style={{ marginTop: 18 }}>
            <Link href="/ogretmen/tanitim/" className="btn btn-primary">Öğretmen Panelini Keşfet →</Link>
            <Link href="/ogretmen/giris/" className="btn btn-ghost">Öğretmen Girişi</Link>
          </div>
        </div>
      </section>

      <div className="eg-kayan yaz" aria-hidden="true" style={{ marginTop: 10 }}>
        <span>EGA · LGS HAZIRLIK PLATFORMU · ÇIKMIŞ DENEMELER 2018-2025 · ÖĞRETMEN PANELİ · ÖDEV TAKİBİ · PERFORMANS ANALİZİ · </span>
        <span aria-hidden="true">EGA · LGS HAZIRLIK PLATFORMU · ÇIKMIŞ DENEMELER 2018-2025 · ÖĞRETMEN PANELİ · ÖDEV TAKİBİ · PERFORMANS ANALİZİ · </span>
      </div>
    </div>
  );
}
