"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SoruBlok from "@/components/SoruBlok";
import { slugBul } from "@/lib/dersler";
import {
  DERS_KONU_KATALOGU,
  KonuTestPaketi,
  konuMetaGetir,
  konuTestleriniOlustur,
} from "@/lib/konuKartlari";
import { filtrele, konular } from "@/lib/questions";
import { DERS_ADI, Harf, Soru } from "@/lib/types";
import { netHesapla } from "@/lib/scoring";
import { soruKaydet, useVeri } from "@/lib/store";

export default function DersSayfa({ slug }: { slug: string }) {
  const bilgi = slugBul(slug);
  const veri = useVeri();
  const ders = bilgi?.ders;

  const konuListesi = useMemo(() => (ders ? konular(ders) : []), [ders]);

  // Görünüm modu: "konular" -> Konu kartları, "testler" -> Seçilen konunun 20 soruluk test kartları, "cozum" -> Seçilen testin soruları
  const [gorunum, setGorunum] = useState<"konular" | "testler" | "cozum">(
    "konular"
  );
  const [aktifKonu, setAktifKonu] = useState<string>("");
  const [aktifTestId, setAktifTestId] = useState<string>("");
  const [test, setTest] = useState<Soru[]>([]);
  const [testBaslik, setTestBaslik] = useState<string>("");
  const [cevaplar, setCevaplar] = useState<Record<string, Harf | null>>({});
  const [isaretler, setIsaretler] = useState<Record<string, boolean>>({});
  const [kesinlesti, setKesinlesti] = useState(false);

  // URL'de ?konu= parametresi varsa doğrudan o konunun test görünümünü aç
  useEffect(() => {
    if (!konuListesi.length) return;
    const paramKonu =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("konu")
        : null;
    if (paramKonu) {
      const cozulmus = decodeURIComponent(paramKonu);
      if (konuListesi.includes(cozulmus)) {
        setAktifKonu(cozulmus);
        setGorunum("testler");
      }
    }
  }, [konuListesi]);

  // Her konunun soru listesi ve tam 20'şer soruluk test paketleri
  const konuVerileri = useMemo(() => {
    const harita: Record<
      string,
      {
        sorular: Soru[];
        testler: KonuTestPaketi[];
        gorselliSayi: number;
      }
    > = {};
    if (!ders) return harita;
    konuListesi.forEach((k) => {
      const sList = filtrele({ ders, konu: k });
      harita[k] = {
        sorular: sList,
        testler: konuTestleriniOlustur(ders, k, sList, 20),
        gorselliSayi: sList.filter(
          (s) => Boolean(s.gorselUrl || s.secenekGorselUrl)
        ).length,
      };
    });
    return harita;
  }, [ders, konuListesi]);

  const seciliKonuBilgi = aktifKonu ? konuVerileri[aktifKonu] : undefined;
  const seciliKonuMeta =
    ders && aktifKonu ? konuMetaGetir(ders, aktifKonu) : undefined;
  const seciliKonuTestleri = seciliKonuBilgi?.testler || [];

  if (!bilgi || !ders) {
    return (
      <div className="bos-durum">
        <div className="ico">🔎</div>
        <h3>Bu ders bulunamadı</h3>
        <Link
          href="/dersler/"
          className="btn btn-primary"
          style={{ marginTop: 16 }}
        >
          Derslere dön
        </Link>
      </div>
    );
  }

  const tumSorular = filtrele({ ders: bilgi.ders });
  const toplam = tumSorular.length;
  const toplamTestSayisi = Object.values(konuVerileri).reduce(
    (acc, v) => acc + v.testler.length,
    0
  );

  const konSec = (k: string) => {
    setAktifKonu(k);
    setAktifTestId("");
    setTest([]);
    setCevaplar({});
    setIsaretler({});
    setKesinlesti(false);
    setGorunum("testler");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const paketTestBaslat = (paket: KonuTestPaketi) => {
    setAktifTestId(paket.id);
    setTest(paket.sorular);
    setTestBaslik(`${aktifKonu} · ${paket.baslik}`);
    setCevaplar({});
    setIsaretler({});
    setKesinlesti(false);
    setGorunum("cozum");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  /** Şık işaretlenince bir sonraki soruya kendisi atlar. */
  const cevapla = (id: string, h: Harf, i: number) => {
    if (kesinlesti) return;
    setCevaplar((c) => ({ ...c, [id]: h }));
    const sonraki = test[i + 1];
    if (!sonraki) return;
    window.setTimeout(() => {
      const el = document.querySelector(`[data-soru-id="${sonraki.id}"]`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 220);
  };

  const kontrolEt = () => {
    test.forEach((s) => {
      const c = cevaplar[s.id];
      soruKaydet(s.id, !c ? "bos" : c === s.dogru ? "dogru" : "yanlis");
    });
    setKesinlesti(true);
  };

  const dogru = test.filter((s) => cevaplar[s.id] === s.dogru).length;
  const yanlis = test.filter(
    (s) => cevaplar[s.id] && cevaplar[s.id] !== s.dogru
  ).length;
  const bos = test.length - dogru - yanlis;
  const net = netHesapla(dogru, yanlis);
  const isaretliSayi = Object.values(isaretler).filter(Boolean).length;

  const katalog = DERS_KONU_KATALOGU[ders] || [];

  return (
    <>
      <section className="ders-hero">
        <div>
          {gorunum === "konular" ? (
            <Link href="/dersler/" className="eyebrow ink">
              ← TÜM DERSLER
            </Link>
          ) : gorunum === "testler" ? (
            <button
              type="button"
              className="eyebrow ink"
              style={{ cursor: "pointer", border: "none" }}
              onClick={() => {
                setGorunum("konular");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              ← {DERS_ADI[bilgi.ders].toUpperCase()} KONULARINA DÖN
            </button>
          ) : (
            <button
              type="button"
              className="eyebrow ink"
              style={{ cursor: "pointer", border: "none" }}
              onClick={() => {
                setGorunum("testler");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              ← {aktifKonu.toUpperCase()} TESTLERİNE DÖN
            </button>
          )}

          <h1 className="h-sec" style={{ margin: "14px 0 10px" }}>
            {gorunum === "konular"
              ? `${bilgi.ikon} ${DERS_ADI[bilgi.ders]}`
              : gorunum === "testler"
                ? `${seciliKonuMeta?.ikon || bilgi.ikon} ${aktifKonu}`
                : `${seciliKonuMeta?.ikon || bilgi.ikon} ${testBaslik}`}
          </h1>

          <p className="lead">
            {gorunum === "konular"
              ? bilgi.aciklama
              : gorunum === "testler"
                ? seciliKonuMeta?.aciklama || bilgi.aciklama
                : `${aktifKonu} konusuna ait 20 soruluk konu testi.`}
          </p>

          <div className="chips" style={{ marginTop: 16 }}>
            {gorunum === "konular" ? (
              <>
                <span className="pill">{konuListesi.length} konu</span>
                <span className="pill green">{toplamTestSayisi} test</span>
                <span className="pill red">{toplam} soru</span>
                <span className="pill blue">{bilgi.oturum}</span>
              </>
            ) : (
              <>
                <span className="pill">{DERS_ADI[bilgi.ders]}</span>
                <span className="pill green">
                  {seciliKonuTestleri.length} test
                </span>
                <span className="pill red">
                  {seciliKonuBilgi?.sorular.length || 0} soru
                </span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* GÖRÜNÜM 1: KONU KARTLARI (AYNI SAYFADA) */}
      {gorunum === "konular" && (
        <section style={{ marginTop: 28 }}>
          <div
            className="between wrap"
            style={{ margin: "0 0 16px", gap: 12 }}
          >
            <h2 className="h-sec">Konular</h2>
            <span className="pill">{konuListesi.length} konu</span>
          </div>

          <div className="konu-vitrin-grid">
            {konuListesi.map((k, idx) => {
              const meta = katalog.find((m) => m.ad === k) || {
                ad: k,
                uniteKodu: "",
                ikon: "📘",
                renk: "#ffd400",
                aciklama: `${DERS_ADI[bilgi.ders]} müfredat konusu.`,
                etiketler: ["Kazanım", "Yeni Nesil"],
                anahtarKelimeler: [],
              };
              const kv = konuVerileri[k];
              const soruSayisi = kv?.sorular.length || 0;
              const testSayisi = kv?.testler.length || 0;
              const gorselliSayi = kv?.gorselliSayi || 0;

              const cozulenSayi = (kv?.sorular || []).filter(
                (s) =>
                  veri.sorular[s.id] &&
                  veri.sorular[s.id].dogru +
                    veri.sorular[s.id].yanlis +
                    veri.sorular[s.id].bos >
                    0
              ).length;
              const ilerlemeYuzde = soruSayisi
                ? Math.round((cozulenSayi / soruSayisi) * 100)
                : 0;

              return (
                <button
                  key={k}
                  type="button"
                  className={`konu-vitrin-kart tema-${(idx % 6) + 1}`}
                  style={
                    {
                      "--konu-renk": meta.renk,
                    } as React.CSSProperties
                  }
                  onClick={() => konSec(k)}
                >
                  <div className="kv-ust">
                    <span className="kv-test-rozet">{testSayisi} Test</span>
                    <span className="kv-test-rozet">{soruSayisi} Soru</span>
                  </div>

                  <div className="kv-baslik-satir">
                    <div className="kv-ikon-kutu">{meta.ikon}</div>
                    <div className="kv-baslik-metin">
                      <h3>{meta.ad}</h3>
                      <p>{meta.aciklama}</p>
                    </div>
                  </div>

                  <div className="kv-etiketler">
                    {meta.etiketler.map((et) => (
                      <span key={et} className="kv-etiket">
                        {et}
                      </span>
                    ))}
                  </div>

                  <div className="kv-alt">
                    <div className="kv-istatistikler">
                      <span>
                        <b>{soruSayisi}</b> Soru
                      </span>
                      <span>·</span>
                      <span>
                        <b>{testSayisi}</b> Test
                      </span>
                      {gorselliSayi > 0 && (
                        <>
                          <span>·</span>
                          <span>
                            🖼️ <b>{gorselliSayi}</b> Görselli
                          </span>
                        </>
                      )}
                    </div>

                    <div className="kv-ilerleme-satir">
                      <div className="kv-bar">
                        <i style={{ width: `${ilerlemeYuzde}%` }} />
                      </div>
                      <span className="kv-yuzde">
                        {cozulenSayi}/{soruSayisi} (%{ilerlemeYuzde})
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* GÖRÜNÜM 2: SEÇİLİ KONUNUN 20 SORULUK TEST KARTLARI (AYNI SAYFADA AÇILIR) */}
      {gorunum === "testler" && aktifKonu && seciliKonuBilgi && (
        <section style={{ marginTop: 28 }}>
          <div
            className="between wrap"
            style={{ marginBottom: 18, gap: 12 }}
          >
            <h2 className="h-sec">
              {aktifKonu} Testleri ({seciliKonuTestleri.length})
            </h2>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setGorunum("konular")}
            >
              ← Konulara Dön
            </button>
          </div>

          <div className="konu-test-grid">
            {seciliKonuTestleri.map((paket, tIdx) => {
              const buTestSecili = aktifTestId === paket.id;

              let cozulen = 0;
              let dogruSay = 0;
              let yanlisSay = 0;
              paket.sorular.forEach((s) => {
                const k = veri.sorular[s.id];
                if (k && k.dogru + k.yanlis + k.bos > 0) {
                  cozulen += 1;
                  if (k.dogru > 0) dogruSay += 1;
                  else if (k.yanlis > 0) yanlisSay += 1;
                }
              });
              const tamamOran = Math.round(
                (cozulen / Math.max(1, paket.sorular.length)) * 100
              );

              return (
                <div
                  key={paket.id}
                  className={`konu-test-kart test-stil-${(tIdx % 6) + 1} ${buTestSecili ? "aktif" : ""}`}
                  style={
                    {
                      "--test-renk": paket.renk,
                    } as React.CSSProperties
                  }
                >
                  <div className="kt-ust">
                    <span className="kt-etiket">
                      {paket.ikon} {paket.etiket}
                    </span>
                    <span className="kt-soru-pill">
                      {paket.sorular.length} SORU
                    </span>
                  </div>

                  <div className="kt-orta">
                    <div className="kt-baslik-satir">
                      <span className="kt-no">
                        {String(paket.testNo).padStart(2, "0")}
                      </span>
                      <div>
                        <h4>
                          {paket.baslik} · {aktifKonu}
                        </h4>
                        <p className="kt-altbaslik">{paket.altBaslik}</p>
                      </div>
                    </div>

                    <div className="kt-dagilim">
                      <span className="kt-zorluk kolay">
                        Kolay: <b>{paket.kolaySayi}</b>
                      </span>
                      <span className="kt-zorluk orta">
                        Orta: <b>{paket.ortaSayi}</b>
                      </span>
                      <span className="kt-zorluk zor">
                        Zor: <b>{paket.zorSayi}</b>
                      </span>
                      {paket.gorselliSayi > 0 && (
                        <span className="kt-zorluk gorsel">
                          🖼️ <b>{paket.gorselliSayi}</b> Görsel
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="kt-durum">
                    <div className="between" style={{ fontSize: 12 }}>
                      <span className="muted">
                        {cozulen === 0
                          ? "Henüz çözülmedi"
                          : cozulen >= paket.sorular.length
                            ? `Tamamlandı ✓ (${dogruSay}D / ${yanlisSay}Y)`
                            : `Devam ediyor (${cozulen}/${paket.sorular.length})`}
                      </span>
                      <b style={{ color: paket.renk }}>%{tamamOran}</b>
                    </div>
                    <div className="kt-bar">
                      <i style={{ width: `${tamamOran}%` }} />
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-primary kt-btn"
                    onClick={() => paketTestBaslat(paket)}
                  >
                    {cozulen > 0 ? "Tekrar Çöz" : "Testi Çöz"}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* GÖRÜNÜM 3: SEÇİLİ TESTİN SORU ÇÖZÜM EKRANI (AYNI SAYFADA AÇILIR) */}
      {gorunum === "cozum" && test.length > 0 && (
        <section style={{ marginTop: 28 }}>
          <div
            className="between test-ust wrap"
            style={{ marginBottom: 16, gap: 12 }}
          >
            <div className="row wrap" style={{ gap: 12 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setGorunum("testler");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                ← Testlere Dön
              </button>
              <h2 className="h-sec" style={{ fontSize: 21, margin: 0 }}>
                {testBaslik}
              </h2>
            </div>

            <div className="row wrap">
              {kesinlesti ? (
                <>
                  <span className="pill green">Doğru {dogru}</span>
                  <span className="pill red">Yanlış {yanlis}</span>
                  <span className="pill">Boş {bos}</span>
                  <span className="pill blue">Net {net}</span>
                </>
              ) : (
                <>
                  <span className="pill">
                    {Object.keys(cevaplar).length}/{test.length} cevaplandı
                  </span>
                  <span className="pill red">{isaretliSayi} işaretli</span>
                </>
              )}
            </div>
          </div>

          <div className="stack">
            {test.map((s, i) => (
              <SoruBlok
                key={s.id}
                soru={s}
                no={i + 1}
                secim={cevaplar[s.id] ?? null}
                onSec={(h) => cevapla(s.id, h, i)}
                geriBildirim={kesinlesti}
                isaret={!!isaretler[s.id]}
                onIsaretle={() =>
                  setIsaretler((v) => ({ ...v, [s.id]: !v[s.id] }))
                }
              />
            ))}
          </div>

          <div className="kontrol-alt">
            {kesinlesti ? (
              <div className="row wrap" style={{ justifyContent: "center" }}>
                <span className="big-score">{net}</span>
                <span className="muted" style={{ alignSelf: "center" }}>
                  net · {dogru}/{test.length} doğru
                </span>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    setCevaplar({});
                    setIsaretler({});
                    setKesinlesti(false);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  Tekrar Çöz
                </button>
                <button
                  className="btn"
                  onClick={() => {
                    setGorunum("testler");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  Diğer Testlere Geç
                </button>
              </div>
            ) : (
              <button className="btn btn-primary btn-lg" onClick={kontrolEt}>
                Testi Bitir ve Kontrol Et ✓
              </button>
            )}
          </div>
        </section>
      )}
    </>
  );
}
