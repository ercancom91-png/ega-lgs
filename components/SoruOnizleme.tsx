"use client";

import {
  HARF_DIZISI,
  SORU_TIPI_ETIKETLERI,
  htmlDuzMetin,
  kabulListesi,
  temizleHtml,
  trKucuk,
  type SoruGorunum,
} from "@/lib/ogretmenTipleri";

interface SoruOnizlemeProps {
  soru: SoruGorunum;
  sira?: number;
  /** Doğru cevabı ve çözümü işaretle (öğretmen önizlemesi + gönderim sonrası inceleme) */
  dogruGoster?: boolean;
  /** Öğrencinin verdiği cevap (inceleme modunda işaretlemek için) */
  ogrenciCevabi?: unknown;
  /** İnceleme modunda sorunun durumu */
  durum?: "dogru" | "yanlis" | "bos";
  preview?: boolean;
}

function durumEtiketi(durum?: "dogru" | "yanlis" | "bos") {
  if (!durum) return null;
  if (durum === "dogru") return <span className="pill green">✓ Doğru</span>;
  if (durum === "yanlis") return <span className="pill red">✗ Yanlış</span>;
  return <span className="pill">○ Boş</span>;
}

/**
 * Soruyu öğrencinin çözerken göreceği biçimde gösterir. Öğretmen önizlemesi,
 * canlı soru editörü ve öğrencinin gönderim sonrası inceleme ekranı aynı
 * bileşeni kullanır; böylece "aynı sistem" görünümü korunur.
 */
export default function SoruOnizleme({
  soru,
  sira,
  dogruGoster = false,
  ogrenciCevabi,
  durum,
  preview = false,
}: SoruOnizlemeProps) {
  const metin = temizleHtml(soru.metinHtml || "");
  const metinBos = htmlDuzMetin(metin).length === 0;
  const gorsel = soru.gorselUrl;
  const puan = Number(soru.puan) > 0 ? Number(soru.puan) : 10;
  /** İnceleme modu: öğrencinin cevabı da verilmiş (önizlemeden farkı bu). */
  const incelemeModu = dogruGoster && ogrenciCevabi !== undefined;

  const govde = () => {
    if (soru.tip === "coktan_secmeli") {
      const secenekler = (soru.secenekler || []).filter(
        (s) => htmlDuzMetin(s.metin).length > 0
      );
      if (secenekler.length === 0) {
        return (
          <p className="odev-bos-not">
            {preview
              ? "Seçenekler yazıldıkça burada görünecek."
              : "Bu soruda seçenek bulunmuyor."}
          </p>
        );
      }
      const seciliId = typeof ogrenciCevabi === "string" ? ogrenciCevabi : "";
      return (
        <div className="odev-secenek-liste">
          {secenekler.map((sec, i) => {
            const secili = seciliId === sec.id;
            const dogruMu = Boolean(dogruGoster && soru.dogru === sec.id);
            const yanlisMi = secili && Boolean(dogruGoster) && soru.dogru !== sec.id;
            return (
              <div
                key={sec.id}
                className={`odev-secenek ${dogruMu ? "dogru" : ""} ${
                  yanlisMi ? "yanlis" : ""
                } ${secili ? "secili" : ""}`}
              >
                <span className="odev-secenek-harf">{HARF_DIZISI[i] || "?"}</span>
                <span
                  className="odev-secenek-metin zengin-icerik"
                  dangerouslySetInnerHTML={{ __html: temizleHtml(sec.metin) }}
                />
                {secili && (
                  <span className="odev-isaret">
                    {dogruGoster ? (dogruMu ? "✓ Senin cevabın" : "✗ Senin cevabın") : "Senin cevabın"}
                  </span>
                )}
                {dogruMu && !secili && <span className="odev-isaret">✓ Doğru cevap</span>}
              </div>
            );
          })}
        </div>
      );
    }

    if (soru.tip === "dogru_yanlis") {
      const secili = typeof ogrenciCevabi === "string" ? ogrenciCevabi : "";
      const secenekler = [
        { id: "D", ad: "Doğru", ikon: "✓" },
        { id: "Y", ad: "Yanlış", ikon: "✗" },
      ];
      return (
        <div className="odev-dy-grid">
          {secenekler.map((s) => {
            const buSecili = secili === s.id;
            const dogruMu = Boolean(dogruGoster && soru.dogru === s.id);
            const yanlisMi = buSecili && Boolean(dogruGoster) && soru.dogru !== s.id;
            return (
              <div
                key={s.id}
                className={`odev-secenek odev-dy-secenek ${dogruMu ? "dogru" : ""} ${
                  yanlisMi ? "yanlis" : ""
                } ${buSecili ? "secili" : ""}`}
              >
                <span className="odev-dy-ikon">{s.ikon}</span>
                <b>{s.ad}</b>
                {buSecili && (
                  <span className="odev-isaret">
                    {dogruGoster ? (dogruMu ? "✓ Senin cevabın" : "✗ Senin cevabın") : "Seçimin"}
                  </span>
                )}
                {dogruMu && !buSecili && <span className="odev-isaret">✓ Doğru cevap</span>}
              </div>
            );
          })}
        </div>
      );
    }

    if (soru.tip === "bosluk_doldurma") {
      const sayi = soru.bosluklar?.length ?? soru.boslukSayisi ?? 0;
      const dizi = Array.isArray(ogrenciCevabi) ? (ogrenciCevabi as unknown[]) : [];
      if (sayi === 0) {
        return (
          <p className="odev-bos-not">
            {preview ? "Boşluklar tanımlandıkça burada görünecek." : "Bu soruda boşluk tanımlanmamış."}
          </p>
        );
      }
      return (
        <>
          <div className="odev-bosluk-liste">
            {Array.from({ length: sayi }).map((_, i) => {
              const kabul = soru.bosluklar?.[i]
                ? kabulListesi(soru.bosluklar[i].cevaplar)
                : null;
              const verilen = String(dizi[i] ?? "");
              const d: "dogru" | "yanlis" | "bos" | "" =
                dogruGoster && kabul && kabul.length > 0
                  ? verilen.trim() === ""
                    ? "bos"
                    : kabul.includes(trKucuk(verilen))
                      ? "dogru"
                      : "yanlis"
                  : "";
              return (
                <div key={i} className={`odev-bosluk-satir ${d}`}>
                  <span className="odev-bosluk-no">{i + 1}</span>
                  <input
                    type="text"
                    className="odev-bosluk-input"
                    disabled
                    value={verilen}
                    placeholder={`Boşluk ${i + 1}`}
                    aria-label={`Boşluk ${i + 1}`}
                  />
                  {d && (
                    <span className="odev-bosluk-durum" aria-hidden>
                      {d === "dogru" ? "✓" : d === "yanlis" ? "✗" : "○"}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          {dogruGoster && soru.bosluklar && soru.bosluklar.length > 0 && (
            <div className="odev-cevap-alt">
              <b>Kabul edilen cevaplar:</b>{" "}
              {soru.bosluklar.map((b, i) => (
                <span key={b.id || i} className="odev-kabul-parca">
                  <em>Boşluk {i + 1}:</em> {kabulListesi(b.cevaplar).join(" / ") || "—"}
                </span>
              ))}
            </div>
          )}
        </>
      );
    }

    if (soru.tip === "eslestirme") {
      const ciftler = soru.ciftler || [];
      const sol = soru.sol || ciftler.map((c) => ({ id: c.id, metin: c.sol }));
      const sag = soru.sag || ciftler.map((c) => ({ id: c.id, metin: c.sag }));
      if (sol.length === 0) {
        return (
          <p className="odev-bos-not">
            {preview
              ? "Eşleştirme çiftleri yazıldıkça burada görünecek."
              : "Bu soruda eşleştirme çifti bulunmuyor."}
          </p>
        );
      }
      const harita =
        ogrenciCevabi && typeof ogrenciCevabi === "object" && !Array.isArray(ogrenciCevabi)
          ? (ogrenciCevabi as Record<string, unknown>)
          : null;
      return (
        <div className="odev-eslestirme-liste">
          {sol.map((s) => {
            // Önizlemede doğru eşi göster; incelemede öğrencinin seçimini göster.
            const secili = incelemeModu
              ? harita
                ? String(harita[s.id] ?? "")
                : ""
              : harita
                ? String(harita[s.id] ?? "")
                : dogruGoster
                  ? s.id
                  : "";
            const d = dogruGoster
              ? incelemeModu
                ? secili === s.id
                  ? "dogru"
                  : secili
                    ? "yanlis"
                    : "bos"
                : "dogru"
              : "";
            const dogruEs = incelemeModu && d !== "dogru" ? sag.find((r) => r.id === s.id) : null;
            return (
              <div key={s.id} className={`odev-eslesme-satir ${d}`}>
                <span className="odev-eslesme-sol">{htmlDuzMetin(s.metin)}</span>
                <span className="odev-eslesme-ok" aria-hidden>
                  →
                </span>
                <select
                  className="odev-eslesme-secim"
                  disabled
                  value={secili}
                  aria-label={`${htmlDuzMetin(s.metin)} eşleştirmesi`}
                >
                  <option value="">Seçiniz…</option>
                  {sag.map((r) => (
                    <option key={r.id} value={r.id}>
                      {htmlDuzMetin(r.metin)}
                    </option>
                  ))}
                </select>
                {d && (
                  <span className="odev-bosluk-durum" aria-hidden>
                    {d === "dogru" ? "✓" : d === "yanlis" ? "✗" : "○"}
                  </span>
                )}
                {dogruEs && (
                  <span className="odev-eslesme-dogru">
                    Doğru eş: <b>{htmlDuzMetin(dogruEs.metin)}</b>
                  </span>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    if (soru.tip === "kisa_cevap") {
      const verilen = typeof ogrenciCevabi === "string" ? ogrenciCevabi : "";
      const kabul = kabulListesi(soru.kisaCevaplar);
      const d: "dogru" | "yanlis" | "bos" | "" =
        dogruGoster && kabul.length > 0
          ? verilen.trim() === ""
            ? "bos"
            : kabul.includes(trKucuk(verilen))
              ? "dogru"
              : "yanlis"
          : "";
      return (
        <>
          <div className={`odev-kisa-satir ${d}`}>
            <input
              type="text"
              className="odev-kisa-input"
              disabled
              value={verilen}
              placeholder="Cevabınızı yazın…"
              aria-label="Kısa cevap"
            />
            {d && (
              <span className="odev-bosluk-durum" aria-hidden>
                {d === "dogru" ? "✓" : d === "yanlis" ? "✗" : "○"}
              </span>
            )}
          </div>
          {dogruGoster && kabul.length > 0 && (
            <div className="odev-cevap-alt">
              <b>Kabul edilen cevaplar:</b> {kabul.join(" / ")}
            </div>
          )}
        </>
      );
    }

    return null;
  };

  const aciklama = soru.aciklamaHtml ? temizleHtml(soru.aciklamaHtml) : "";
  const aciklamaVar = htmlDuzMetin(aciklama).length > 0;

  return (
    <article
      className={`odev-soru-kart ${durum ? `durum-${durum}` : ""} ${preview ? "onizleme" : ""}`}
    >
      <div className="odev-soru-ust">
        <div className="row wrap" style={{ gap: 8 }}>
          {typeof sira === "number" && (
            <span className="odev-soru-no" title="Soru numarası">
              {sira}
            </span>
          )}
          <span className="pill ink">{SORU_TIPI_ETIKETLERI[soru.tip]}</span>
          <span className="pill">{puan} P</span>
        </div>
        {durumEtiketi(durum)}
      </div>

      {metinBos && !gorsel ? (
        <p className="odev-bos-not">
          {preview
            ? "Soru metni yazıldıkça burada canlı olarak görünecek…"
            : "Bu sorunun metni boş."}
        </p>
      ) : (
        <div
          className="odev-soru-metin zengin-icerik"
          dangerouslySetInnerHTML={{ __html: metin }}
        />
      )}

      {gorsel && (
        <div className="odev-soru-gorsel">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={gorsel} alt={typeof sira === "number" ? `Soru ${sira} görseli` : "Soru görseli"} />
        </div>
      )}

      <div className="odev-cevap-alani">{govde()}</div>

      {dogruGoster && aciklamaVar && (
        <div className="odev-cozum">
          <div className="odev-cozum-baslik">Çözüm / Açıklama</div>
          <div
            className="zengin-icerik"
            dangerouslySetInnerHTML={{ __html: aciklama }}
          />
        </div>
      )}
    </article>
  );
}
