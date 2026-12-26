// Soru havuzundan (lib/soruHavuzu) soru çıkarma yardımcıları.
// Havuzdaki sorular seçmeli (A–D) sorulardan OdevSoru'ya çevrilir;
// rastgele ve seçim ile istenen sayıda soru eklemek için kullanılır.

import { HAVUZ } from "./soruHavuzu";
import type { OdevSoru } from "./ogretmenTipleri";
import type { HavuzSoru } from "./soruHavuzu";

/** Havuzdaki bir soruyu çoktan seçmeli OdevSoru'na çevirir; çalışan değilse null döner. */
export function havuzSoruOdevSoru(h: HavuzSoru): OdevSoru | null {
  if (!h || !h.metin || h.metin.trim().length < 2) return null;
  const secItems = Object.entries(h.secenekler || {}).filter(
    ([, metin]) => typeof metin === "string" && metin.trim().length > 0
  );
  if (secItems.length < 2) return null;
  return {
    id: h.id,
    tip: "coktan_secmeli",
    metinHtml: `<p>${h.metin.trim()}</p>`,
    puan: Math.min(100, Math.max(1, (h.zorluk || 1) * 10)),
    secenekler: secItems.map(([harf, metin]) => ({ id: harf, metin })),
    dogru: h.dogru,
  };
}

/** Listeyi karıştırıp ilk n tanesini döner (rastgele seçim). */
export function rastgeleHavuzSorum(havuz: HavuzSoru[], n: number): HavuzSoru[] {
  const kopya = [...havuz];
  for (let i = kopya.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [kopya[i], kopya[j]] = [kopya[j], kopya[i]];
  }
  return kopya.slice(0, Math.max(0, Math.min(n, kopya.length)));
}

/** Verilen id'lerin sorularını liste halinde döner (seçim). */
export function secHavuzSorum(havuz: HavuzSoru[], idler: string[]): HavuzSoru[] {
  const idSet = new Set(idler);
  return havuz.filter((h) => idSet.has(h.id));
}

/** Havuzdaki soruları OdevSoru listesine çevirir (çalışanlar).
 * Sonuçta null olanlar filtrelenir; orijinal sıra korunur. */
export function havuzSorumlarOdevSoru(havuz: HavuzSoru[]): OdevSoru[] {
  const sonuc: OdevSoru[] = [];
  for (const h of havuz) {
    const s = havuzSoruOdevSoru(h);
    if (s) sonuc.push(s);
  }
  return sonuc;
}
