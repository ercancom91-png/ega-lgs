"use client";

import {
  HARF_DIZISI,
  SORU_TIPI_ETIKETLERI,
  htmlDuzMetin,
  temizleHtml,
  type OgrenciSorusu,
} from "@/lib/ogretmenTipleri";

interface OgrenciSoruProps {
  soru: OgrenciSorusu;
  sira: number;
  cevap: unknown;
  onCevap: (cevap: unknown) => void;
}

/**
 * Öğrencinin ödev / sınav çözerken gördüğü etkileşimli soru kartı.
 * Görünüm öğretmen önizlemesiyle (SoruOnizleme) aynı sınıfları kullanır.
 */
export default function OgrenciSoru({ soru, sira, cevap, onCevap }: OgrenciSoruProps) {
  const metin = temizleHtml(soru.metinHtml || "");
  const puan = Number(soru.puan) > 0 ? Number(soru.puan) : 10;

  const govde = () => {
    if (soru.tip === "coktan_secmeli") {
      const secenekler = (soru.secenekler || []).filter(
        (s) => htmlDuzMetin(s.metin).length > 0
      );
      const seciliId = typeof cevap === "string" ? cevap : "";
      return (
        <>
          <div className="odev-secenek-liste" role="radiogroup" aria-label={`Soru ${sira} seçenekleri`}>
            {secenekler.map((sec, i) => {
              const secili = seciliId === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  role="radio"
                  aria-checked={secili}
                  className={`odev-secenek etkilesimli ${secili ? "secili" : ""}`}
                  onClick={() => onCevap(sec.id)}
                >
                  <span className="odev-secenek-harf">{HARF_DIZISI[i] || "?"}</span>
                  <span
                    className="odev-secenek-metin zengin-icerik"
                    dangerouslySetInnerHTML={{ __html: temizleHtml(sec.metin) }}
                  />
                </button>
              );
            })}
          </div>
          {seciliId && (
            <button
              type="button"
              className="odev-temizle-btn"
              onClick={() => onCevap("")}
            >
              ✕ Seçimi temizle
            </button>
          )}
        </>
      );
    }

    if (soru.tip === "dogru_yanlis") {
      const secili = typeof cevap === "string" ? cevap : "";
      const secenekler = [
        { id: "D", ad: "Doğru", ikon: "✓" },
        { id: "Y", ad: "Yanlış", ikon: "✗" },
      ];
      return (
        <div className="odev-dy-grid" role="radiogroup" aria-label={`Soru ${sira} doğru/yanlış seçimi`}>
          {secenekler.map((s) => {
            const buSecili = secili === s.id;
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={buSecili}
                className={`odev-secenek odev-dy-secenek etkilesimli ${buSecili ? "secili" : ""}`}
                onClick={() => onCevap(buSecili ? "" : s.id)}
              >
                <span className="odev-dy-ikon">{s.ikon}</span>
                <b>{s.ad}</b>
              </button>
            );
          })}
        </div>
      );
    }

    if (soru.tip === "bosluk_doldurma") {
      const sayi = soru.boslukSayisi ?? 0;
      const dizi = Array.isArray(cevap) ? (cevap as unknown[]) : [];
      if (sayi === 0) {
        return <p className="odev-bos-not">Bu soruda boşluk tanımlanmamış.</p>;
      }
      return (
        <>
          <p className="small muted" style={{ marginBottom: 10 }}>
            Soru metnindeki boşluk işaretlerine sırayla cevap yaz.
          </p>
          <div className="odev-bosluk-liste">
          {Array.from({ length: sayi }).map((_, i) => (
            <div key={i} className="odev-bosluk-satir">
              <span className="odev-bosluk-no">{i + 1}</span>
              <input
                type="text"
                className="odev-bosluk-input"
                value={String(dizi[i] ?? "")}
                placeholder={`Boşluk ${i + 1}`}
                aria-label={`Boşluk ${i + 1}`}
                autoComplete="off"
                onChange={(e) => {
                  const yeni = Array.from({ length: sayi }, (_, k) => String(dizi[k] ?? ""));
                  yeni[i] = e.target.value;
                  onCevap(yeni);
                }}
              />
            </div>
          ))}
          </div>
        </>
      );
    }

    if (soru.tip === "eslestirme") {
      const sol = soru.sol || [];
      const sag = soru.sag || [];
      if (sol.length === 0) {
        return <p className="odev-bos-not">Bu soruda eşleştirme maddesi bulunmuyor.</p>;
      }
      const harita =
        cevap && typeof cevap === "object" && !Array.isArray(cevap)
          ? (cevap as Record<string, unknown>)
          : {};
      return (
        <>
          <p className="small muted" style={{ marginBottom: 10 }}>
            Her ifadenin karşısındaki listeden doğru eşi seç.
          </p>
          <div className="odev-eslestirme-liste">
            {sol.map((s) => {
              const secili = String(harita[s.id] ?? "");
              const buMu = secili !== "";
              return (
                <div
                  key={s.id}
                  className={`odev-eslesme-satir ${buMu ? "secili" : ""}`}
                >
                  <span className="odev-eslesme-sol">{htmlDuzMetin(s.metin)}</span>
                  <span className="odev-eslesme-ok" aria-hidden>
                    →
                  </span>
                  <select
                    className="odev-eslesme-secim"
                    value={secili}
                    aria-label={`${htmlDuzMetin(s.metin)} için eş seçimi`}
                    onChange={(e) =>
                      onCevap({ ...harita, [s.id]: e.target.value })
                    }
                  >
                    <option value="">Seçiniz…</option>
                    {sag.map((r) => (
                      <option key={r.id} value={r.id}>
                        {htmlDuzMetin(r.metin)}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        </>
      );
    }

    if (soru.tip === "kisa_cevap") {
      const verilen = typeof cevap === "string" ? cevap : "";
      return (
        <div className="odev-kisa-satir">
          <input
            type="text"
            className="odev-kisa-input"
            value={verilen}
            placeholder="Cevabınızı yazın…"
            aria-label={`Soru ${sira} cevabı`}
            autoComplete="off"
            onChange={(e) => onCevap(e.target.value)}
          />
        </div>
      );
    }

    return null;
  };

  return (
    <article className="odev-soru-kart etkilesimli-kart">
      <div className="odev-soru-ust">
        <div className="row wrap" style={{ gap: 8 }}>
          <span className="odev-soru-no">{sira}</span>
          <span className="pill ink">{SORU_TIPI_ETIKETLERI[soru.tip]}</span>
          <span className="pill">{puan} P</span>
        </div>
      </div>

      {htmlDuzMetin(metin).length === 0 && !soru.gorselUrl ? (
        <p className="odev-bos-not">Bu sorunun metni boş.</p>
      ) : (
        <div
          className="odev-soru-metin zengin-icerik"
          dangerouslySetInnerHTML={{ __html: metin }}
        />
      )}

      {soru.gorselUrl && (
        <div className="odev-soru-gorsel">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={soru.gorselUrl} alt={`Soru ${sira} görseli`} />
        </div>
      )}

      <div className="odev-cevap-alani">{govde()}</div>
    </article>
  );
}
