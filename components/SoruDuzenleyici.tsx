"use client";

import { useRef, useState } from "react";
import {
  HARF_DIZISI,
  SORU_TIPI_ACIKLAMALARI,
  SORU_TIPI_ETIKETLERI,
  bosSoru,
  htmlDuzMetin,
  type OdevSoru,
  type OdevSoruTipi,
} from "@/lib/ogretmenTipleri";
import { gorselDosyasiIsle } from "@/lib/gorselYardimci";
import ZenginEditor from "./ZenginEditor";
import SoruOnizleme from "./SoruOnizleme";

const SORU_TIPLERI = Object.keys(SORU_TIPI_ETIKETLERI) as OdevSoruTipi[];

interface SoruDuzenleyiciProps {
  soru: OdevSoru;
  sira: number;
  toplam: number;
  acik: boolean;
  hata?: string | null;
  onBaslikTikla: () => void;
  onDegis: (soru: OdevSoru) => void;
  onSil: () => void;
  onKopyala: () => void;
  onTasi: (yon: -1 | 1) => void;
}

export default function SoruDuzenleyici({
  soru,
  sira,
  toplam,
  acik,
  hata,
  onBaslikTikla,
  onDegis,
  onSil,
  onKopyala,
  onTasi,
}: SoruDuzenleyiciProps) {
  const gorselRef = useRef<HTMLInputElement | null>(null);
  const [gorselYukleniyor, setGorselYukleniyor] = useState(false);
  const [gorselHata, setGorselHata] = useState<string | null>(null);
  const [silOnay, setSilOnay] = useState(false);

  const guncelle = (parca: Partial<OdevSoru>) => onDegis({ ...soru, ...parca });

  const tipDegistir = (yeniTip: OdevSoruTipi) => {
    if (yeniTip === soru.tip) return;
    const taze = bosSoru(yeniTip);
    onDegis({
      ...taze,
      id: soru.id,
      metinHtml: soru.metinHtml,
      gorselUrl: soru.gorselUrl,
      aciklamaHtml: soru.aciklamaHtml,
      puan: soru.puan,
    });
  };

  /* ---------------- çoktan seçmeli ---------------- */
  const secenekler = soru.secenekler || [];
  const secenekDegistir = (id: string, metin: string) => {
    guncelle({
      secenekler: secenekler.map((s) => (s.id === id ? { ...s, metin } : s)),
    });
  };
  const secenekEkle = () => {
    if (secenekler.length >= 5) return;
    const yeni = { id: `o-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, metin: "" };
    guncelle({ secenekler: [...secenekler, yeni] });
  };
  const secenekSil = (id: string) => {
    if (secenekler.length <= 2) return;
    const kalan = secenekler.filter((s) => s.id !== id);
    guncelle({
      secenekler: kalan,
      dogru: soru.dogru === id ? kalan[0]?.id : soru.dogru,
    });
  };

  /* ---------------- boşluk doldurma ---------------- */
  const bosluklar = soru.bosluklar || [];
  const boslukDegistir = (id: string, cevaplar: string) => {
    guncelle({ bosluklar: bosluklar.map((b) => (b.id === id ? { ...b, cevaplar } : b)) });
  };
  const boslukEkle = () => {
    if (bosluklar.length >= 12) return;
    const yeni = { id: `b-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, cevaplar: "" };
    guncelle({ bosluklar: [...bosluklar, yeni] });
  };
  const boslukSil = (id: string) => {
    if (bosluklar.length <= 1) return;
    guncelle({ bosluklar: bosluklar.filter((b) => b.id !== id) });
  };

  /* ---------------- eşleştirme ---------------- */
  const ciftler = soru.ciftler || [];
  const ciftDegistir = (id: string, alan: "sol" | "sag", deger: string) => {
    guncelle({ ciftler: ciftler.map((c) => (c.id === id ? { ...c, [alan]: deger } : c)) });
  };
  const ciftEkle = () => {
    if (ciftler.length >= 12) return;
    const yeni = {
      id: `e-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      sol: "",
      sag: "",
    };
    guncelle({ ciftler: [...ciftler, yeni] });
  };
  const ciftSil = (id: string) => {
    if (ciftler.length <= 2) return;
    guncelle({ ciftler: ciftler.filter((c) => c.id !== id) });
  };

  /* ---------------- görsel ---------------- */
  const gorselSec = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const dosya = e.target.files?.[0];
    e.target.value = "";
    if (!dosya) return;
    setGorselHata(null);
    setGorselYukleniyor(true);
    try {
      const veri = await gorselDosyasiIsle(dosya, 1100);
      guncelle({ gorselUrl: veri });
    } catch (err) {
      setGorselHata(err instanceof Error ? err.message : "Görsel yüklenemedi.");
    } finally {
      setGorselYukleniyor(false);
    }
  };

  const ozet = htmlDuzMetin(soru.metinHtml).slice(0, 120);
  const puan = Number(soru.puan) > 0 ? Number(soru.puan) : 10;

  const cevapAlani = () => {
    if (soru.tip === "coktan_secmeli") {
      return (
        <>
          <div className="builder-secenek-liste">
            {secenekler.map((sec, i) => {
              const dogruMu = soru.dogru === sec.id;
              return (
                <div
                  key={sec.id}
                  className={`builder-secenek-satir ${dogruMu ? "dogru" : ""}`}
                >
                  <button
                    type="button"
                    className="builder-dogru-sec"
                    onClick={() => guncelle({ dogru: sec.id })}
                    aria-pressed={dogruMu}
                    title="Doğru seçenek olarak işaretle"
                  >
                    {dogruMu ? "✓" : HARF_DIZISI[i] || "?"}
                  </button>
                  <input
                    type="text"
                    className="builder-secenek-input"
                    value={sec.metin}
                    placeholder={`${HARF_DIZISI[i] || "?"}) seçeneğini yazın…`}
                    aria-label={`${HARF_DIZISI[i] || "?"} seçeneği`}
                    onChange={(e) => secenekDegistir(sec.id, e.target.value)}
                  />
                  <span className="builder-dogru-etiket">
                    {dogruMu ? "Doğru cevap" : ""}
                  </span>
                  {secenekler.length > 2 && (
                    <button
                      type="button"
                      className="builder-sil-btn"
                      onClick={() => secenekSil(sec.id)}
                      title="Seçeneği sil"
                      aria-label={`${HARF_DIZISI[i] || "?"} seçeneğini sil`}
                    >
                      ✕
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <div className="row wrap" style={{ gap: 10, marginTop: 10 }}>
            <button
              type="button"
              className="btn btn-sm ghost"
              onClick={secenekEkle}
              disabled={secenekler.length >= 5}
            >
              + Seçenek ekle {secenekler.length >= 5 ? "(en fazla 5)" : `(${secenekler.length}/5)`}
            </button>
            <span className="small muted">
              Sol taraftaki harfe tıklayarak doğru cevabı işaretle.
            </span>
          </div>
        </>
      );
    }

    if (soru.tip === "dogru_yanlis") {
      return (
        <>
          <div className="builder-dy-secim">
            <button
              type="button"
              className={`builder-dy-btn ${soru.dogru === "D" ? "on" : ""}`}
              onClick={() => guncelle({ dogru: "D" })}
              aria-pressed={soru.dogru === "D"}
            >
              ✓ Doğru
            </button>
            <button
              type="button"
              className={`builder-dy-btn ${soru.dogru === "Y" ? "on" : ""}`}
              onClick={() => guncelle({ dogru: "Y" })}
              aria-pressed={soru.dogru === "Y"}
            >
              ✗ Yanlış
            </button>
          </div>
          <p className="small muted" style={{ marginTop: 8 }}>
            İfade doğruysa “Doğru”, yanlışsa “Yanlış” seçeneğini işaretle. Öğrenci de
            aynı iki kutudan birini seçer.
          </p>
        </>
      );
    }

    if (soru.tip === "bosluk_doldurma") {
      return (
        <>
          <div className="builder-bosluk-liste">
            {bosluklar.map((b, i) => (
              <div key={b.id} className="builder-bosluk-satir">
                <span className="odev-bosluk-no">{i + 1}</span>
                <input
                  type="text"
                  value={b.cevaplar}
                  placeholder={
                    i === 0
                      ? "Kabul edilen cevaplar — örn. fotosentez, klorofil"
                      : "Kabul edilen cevaplar (virgülle ayır)"
                  }
                  aria-label={`${i + 1}. boşluk için kabul edilen cevaplar`}
                  onChange={(e) => boslukDegistir(b.id, e.target.value)}
                />
                {bosluklar.length > 1 && (
                  <button
                    type="button"
                    className="builder-sil-btn"
                    onClick={() => boslukSil(b.id)}
                    title="Boşluğu sil"
                    aria-label={`${i + 1}. boşluğu sil`}
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="row wrap" style={{ gap: 10, marginTop: 10 }}>
            <button
              type="button"
              className="btn btn-sm ghost"
              onClick={boslukEkle}
              disabled={bosluklar.length >= 12}
            >
              + Boşluk ekle ({bosluklar.length}/12)
            </button>
            <span className="small muted">
              Aynı boşluk için birden fazla kabul edilen cevabı virgülle ayır. Büyük/küçük
              harf ve fazla boşluk farkı önemsenmez. Soru metninde boşlukları “………” ile
              gösterebilirsin.
            </span>
          </div>
        </>
      );
    }

    if (soru.tip === "eslestirme") {
      return (
        <>
          <div className="builder-cift-baslik">
            <span>Sol ifade</span>
            <span />
            <span>Sağ eş</span>
            <span />
          </div>
          <div className="builder-cift-liste">
            {ciftler.map((c, i) => (
              <div key={c.id} className="builder-cift-satir">
                <input
                  type="text"
                  value={c.sol}
                  placeholder={`Sol ifade ${i + 1} — örn. Türkiye'nin başkenti`}
                  aria-label={`${i + 1}. eşleştirme sol ifadesi`}
                  onChange={(e) => ciftDegistir(c.id, "sol", e.target.value)}
                />
                <span className="builder-cift-ok" aria-hidden>
                  ↔
                </span>
                <input
                  type="text"
                  value={c.sag}
                  placeholder={`Sağ eş ${i + 1} — örn. Ankara`}
                  aria-label={`${i + 1}. eşleştirme sağ eşi`}
                  onChange={(e) => ciftDegistir(c.id, "sag", e.target.value)}
                />
                {ciftler.length > 2 ? (
                  <button
                    type="button"
                    className="builder-sil-btn"
                    onClick={() => ciftSil(c.id)}
                    title="Çifti sil"
                    aria-label={`${i + 1}. eşleştirme çiftini sil`}
                  >
                    ✕
                  </button>
                ) : (
                  <span />
                )}
              </div>
            ))}
          </div>
          <div className="row wrap" style={{ gap: 10, marginTop: 10 }}>
            <button
              type="button"
              className="btn btn-sm ghost"
              onClick={ciftEkle}
              disabled={ciftler.length >= 12}
            >
              + Eş ekle ({ciftler.length}/12)
            </button>
            <span className="small muted">
              Öğrenci ekranında sağ sütun karıştırılır; öğrenci her sol ifade için doğru
              eşi seçer.
            </span>
          </div>
        </>
      );
    }

    if (soru.tip === "kisa_cevap") {
      return (
        <>
          <div className="form-alan">
            <input
              type="text"
              value={soru.kisaCevaplar || ""}
              placeholder="Kabul edilen cevaplar — örn. 12, on iki"
              aria-label="Kısa cevap için kabul edilen cevaplar"
              onChange={(e) => guncelle({ kisaCevaplar: e.target.value })}
            />
          </div>
          <p className="small muted" style={{ marginTop: 8 }}>
            Öğrencinin yazdığı cevap, virgülle ayırdığın cevaplardan biriyle (büyük/küçük
            harf farkı gözetmeden) eşleşirse doğru sayılır.
          </p>
        </>
      );
    }

    return null;
  };

  return (
    <section
      className={`panel builder-soru-kart ${acik ? "acik" : ""} ${hata ? "hatali" : ""}`}
      id={`soru-${soru.id}`}
    >
      <div className="builder-soru-ust">
        <button
          type="button"
          className="builder-soru-baslik"
          onClick={onBaslikTikla}
          aria-expanded={acik}
          aria-controls={`soru-govde-${soru.id}`}
        >
          <span className="odev-soru-no">{sira}</span>
          <span className="builder-soru-ozet">
            <b>{SORU_TIPI_ETIKETLERI[soru.tip]}</b>
            <span>{ozet || "Soru metni henüz yazılmadı"}</span>
          </span>
          <span className="builder-soru-puan">{puan} P</span>
          <span className="builder-katlan">{acik ? "▲ Kapat" : "▼ Düzenle"}</span>
        </button>
        <div className="builder-soru-aksiyon">
          <button
            type="button"
            className="builder-ikon-btn"
            onClick={() => onTasi(-1)}
            disabled={sira <= 1}
            title="Soruyu yukarı taşı"
            aria-label="Soruyu yukarı taşı"
          >
            ↑
          </button>
          <button
            type="button"
            className="builder-ikon-btn"
            onClick={() => onTasi(1)}
            disabled={sira >= toplam}
            title="Soruyu aşağı taşı"
            aria-label="Soruyu aşağı taşı"
          >
            ↓
          </button>
          <button
            type="button"
            className="builder-ikon-btn"
            onClick={onKopyala}
            title="Soruyu kopyala"
            aria-label="Soruyu kopyala"
          >
            ⧉
          </button>
          {silOnay ? (
            <>
              <button
                type="button"
                className="btn btn-red btn-sm"
                onClick={() => {
                  setSilOnay(false);
                  onSil();
                }}
              >
                Eminim, sil
              </button>
              <button
                type="button"
                className="btn ghost btn-sm"
                onClick={() => setSilOnay(false)}
              >
                Vazgeç
              </button>
            </>
          ) : (
            <button
              type="button"
              className="builder-ikon-btn sil"
              onClick={() => setSilOnay(true)}
              title="Soruyu sil"
              aria-label="Soruyu sil"
            >
              🗑
            </button>
          )}
        </div>
      </div>

      {acik && (
        <div className="builder-soru-govde" id={`soru-govde-${soru.id}`}>
          {hata && (
            <div className="auth-mesaj hata" role="alert">
              {hata}
            </div>
          )}

          <div className="builder-editor-grid">
            <div className="builder-editor-sol">
              <div className="builder-bolum">
                <span className="builder-etiket">Soru tipi</span>
                <div className="builder-tip-secim-grid" role="group" aria-label="Soru tipi seçimi">
                  {SORU_TIPLERI.map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={`builder-tip-secim ${soru.tip === t ? "on" : ""}`}
                      onClick={() => tipDegistir(t)}
                      aria-pressed={soru.tip === t}
                    >
                      {SORU_TIPI_ETIKETLERI[t]}
                    </button>
                  ))}
                </div>
                <p className="small muted" style={{ marginTop: 8 }}>
                  {SORU_TIPI_ACIKLAMALARI[soru.tip]}
                </p>
              </div>

              <div className="builder-bolum">
                <span className="builder-etiket">Soru kökü</span>
                <ZenginEditor
                  value={soru.metinHtml}
                  onChange={(html) => guncelle({ metinHtml: html })}
                  placeholder="Soruyu buraya yazın… Kalın, liste, başlık, renk ve görsel araçlarını kullanabilirsiniz."
                  etiket={`Soru ${sira} metni`}
                  minHeight={150}
                />
                <div className="builder-gorsel-satir">
                  <input
                    ref={gorselRef}
                    type="file"
                    accept="image/*"
                    className="zengin-dosya"
                    onChange={(e) => void gorselSec(e)}
                  />
                  <button
                    type="button"
                    className="btn btn-sm ghost"
                    onClick={() => gorselRef.current?.click()}
                    disabled={gorselYukleniyor}
                  >
                    {gorselYukleniyor
                      ? "Görsel işleniyor…"
                      : soru.gorselUrl
                        ? "🖼 Soru görselini değiştir"
                        : "🖼 Soruya görsel ekle"}
                  </button>
                  {soru.gorselUrl && (
                    <>
                      <button
                        type="button"
                        className="btn btn-sm ghost"
                        onClick={() => guncelle({ gorselUrl: undefined })}
                      >
                        Görseli kaldır
                      </button>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={soru.gorselUrl}
                        alt="Soru görseli önizlemesi"
                        className="builder-gorsel-mini"
                      />
                    </>
                  )}
                  {gorselHata && (
                    <span className="small" style={{ color: "var(--red-soft)" }} role="alert">
                      {gorselHata}
                    </span>
                  )}
                </div>
              </div>

              <div className="builder-bolum">
                <span className="builder-etiket">Cevap alanı</span>
                {cevapAlani()}
              </div>

              <div className="builder-bolum">
                <span className="builder-etiket">
                  Çözüm / Açıklama <small>(isteğe bağlı — öğrenci gönderimden sonra görür)</small>
                </span>
                <ZenginEditor
                  value={soru.aciklamaHtml || ""}
                  onChange={(html) => guncelle({ aciklamaHtml: html })}
                  placeholder="Kısa bir çözüm veya açıklama yazabilirsiniz…"
                  etiket={`Soru ${sira} çözüm açıklaması`}
                  minHeight={80}
                  kompakt
                />
              </div>

              <div className="builder-puan-satir">
                <label htmlFor={`puan-${soru.id}`}>Soru puanı</label>
                <input
                  id={`puan-${soru.id}`}
                  type="number"
                  min={1}
                  max={100}
                  value={puan}
                  onChange={(e) =>
                    guncelle({
                      puan: Math.min(100, Math.max(1, Math.round(Number(e.target.value) || 10))),
                    })
                  }
                />
                <span className="small muted">
                  Bilgi amaçlıdır; ödev puanı 100 üzerinden doğru cevap oranına göre
                  hesaplanır.
                </span>
              </div>
            </div>

            <aside className="builder-editor-sag">
              <div className="builder-onizleme-baslik">
                <span className="eyebrow ink">ÖĞRENCİ GÖRÜNÜMÜ</span>
                <span className="small muted">Canlı önizleme · doğru cevap işaretli</span>
              </div>
              <SoruOnizleme soru={soru} sira={sira} dogruGoster preview />
            </aside>
          </div>
        </div>
      )}
    </section>
  );
}
