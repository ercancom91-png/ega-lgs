/**
 * EGA Öğretmen Paneli & Ödev/Sınav Oluşturucu — ortak tipler, doğrulama,
 * puanlama ve zengin metin güvenliği yardımcıları.
 * Hem sunucu (API route'ları) hem istemci (panel + öğrenci ekranı) kullanır.
 */

export type OdevSoruTipi =
  | "coktan_secmeli"
  | "dogru_yanlis"
  | "bosluk_doldurma"
  | "eslestirme"
  | "kisa_cevap";

export type OdevTuru = "odev" | "deneme" | "etkinlik" | "calisma";
export type OdevDurumu = "taslak" | "yayinda" | "arsiv";

export interface Secenek {
  id: string;
  metin: string;
}

export interface Bosluk {
  id: string;
  /** Virgül veya | ile ayrılmış kabul edilen cevaplar */
  cevaplar: string;
}

export interface EslesmeCifti {
  id: string;
  sol: string;
  sag: string;
}

export interface OdevSoru {
  id: string;
  tip: OdevSoruTipi;
  /** Soru kökü — zengin HTML (paragraf, madde listesi, tablo, görsel, font vb.) */
  metinHtml: string;
  /** Soruya ek görsel (veri URI'si veya https adresi) */
  gorselUrl?: string;
  /** Çoktan seçmeli seçenekler */
  secenekler?: Secenek[];
  /** Çoktan seçmeli: doğru seçeneğin id'si — Doğru/Yanlış: "D" | "Y" */
  dogru?: string;
  /** Boşluk doldurma boşlukları */
  bosluklar?: Bosluk[];
  /** Eşleştirme çiftleri */
  ciftler?: EslesmeCifti[];
  /** Kısa cevap: virgül / | ile ayrılmış kabul edilen cevaplar */
  kisaCevaplar?: string;
  /** Çözüm / açıklama (zengin HTML) */
  aciklamaHtml?: string;
  /** Soru puanı (varsayılan 10) */
  puan?: number;
}

export const SORU_TIPI_ETIKETLERI: Record<OdevSoruTipi, string> = {
  coktan_secmeli: "Çoktan Seçmeli",
  dogru_yanlis: "Doğru / Yanlış",
  bosluk_doldurma: "Boşluk Doldurma",
  eslestirme: "Eşleştirme",
  kisa_cevap: "Kısa Cevap",
};

export const SORU_TIPI_ACIKLAMALARI: Record<OdevSoruTipi, string> = {
  coktan_secmeli: "En fazla 5 seçenek (A–E); doğru seçeneği işaretle.",
  dogru_yanlis: "Öğrenci ifadeyi Doğru ya da Yanlış olarak işaretler.",
  bosluk_doldurma: "Soru metninde boşluk bırak; her boşluk için kabul edilen cevapları yaz.",
  eslestirme: "Sol ve sağ ifadeleri eşleştir; öğrenci doğru eşleri seçer.",
  kisa_cevap: "Öğrenci kısa bir metin yazar; kabul edilen cevaplar virgülle ayrılır.",
};

export const ODEV_TURLERI: Record<OdevTuru, string> = {
  odev: "Ödev",
  etkinlik: "Etkinlik",
  deneme: "Deneme Sınavı",
  calisma: "Çalışma Kağıdı",
};

export const ODEV_DURUMLARI: Record<OdevDurumu, string> = {
  taslak: "Taslak",
  yayinda: "Yayında",
  arsiv: "Arşiv",
};

export const DERS_LISTESI = [
  "Türkçe",
  "Matematik",
  "Fen Bilimleri",
  "T.C. İnkılap Tarihi ve Atatürkçülük",
  "Din Kültürü ve Ahlak Bilgisi",
  "İngilizce",
  "Diğer",
];

export const HARF_DIZISI = ["A", "B", "C", "D", "E"];

export function yeniKimlik(onek: string): string {
  return (
    onek +
    "-" +
    Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8)
  );
}

/* ----------------------------- boşluk doldurma yardımcıları ----------------------------- */

/** Soru metnindeki boşluk işaretler: ____ , _____, ...... , ... , … */
const BOSLUK_ISENLERI_RE = /_{2,}|={2,}|(?:\.{2,})|\u2026/g;

/** Metin düz metne çevrilmiş hâlinde kaç boşluk işareti var? */
export function metinIçindeBoslukIsareti(metin: string): number {
  return metin.split(BOSLUK_ISENLERI_RE).length - 1;
}

/** Metin düz metne çevrilmiş hâlinde boşluk işaretlerinin dizisi. */
export function boslukIsaretTokenlari(metin: string): string[] {
  return metin.split(BOSLUK_ISENLERI_RE).filter((p) => p !== "");
}

/**
 * Boşluk doldurma sorusunda soru metni ve boşluk tanımları aynı sıraya
 * eşlenir: metindeki her boşluk işareti, sırayla bir Bosluk kaydına karşılık
 * gelir. Bu sayede cevaplar (cevap dizisi) kelime/konum sırasıyla doğru
 * boşluklara atanır.
 */
export function bosluklarMetneUyar(
  mevcut: Bosluk[] | undefined,
  metinHtml: string
): Bosluk[] {
  const sayi = metinIçindeBoslukIsareti(htmlDuzMetin(metinHtml || ""));
  const eski = mevcut || [];
  if (eski.length >= sayi) return eski.slice(0, sayi);
  return Array.from({ length: sayi }, (_, i) => eski[i] ?? { id: yeniKimlik("b"), cevaplar: "" });
}

export function bosSoru(tip: OdevSoruTipi = "coktan_secmeli"): OdevSoru {
  const temel: OdevSoru = {
    id: yeniKimlik("s"),
    tip,
    metinHtml: "",
    puan: 10,
    aciklamaHtml: "",
  };
  if (tip === "coktan_secmeli") {
    temel.secenekler = [
      { id: yeniKimlik("o"), metin: "" },
      { id: yeniKimlik("o"), metin: "" },
      { id: yeniKimlik("o"), metin: "" },
      { id: yeniKimlik("o"), metin: "" },
    ];
    temel.dogru = temel.secenekler[0].id;
  } else if (tip === "dogru_yanlis") {
    temel.dogru = "D";
  } else if (tip === "bosluk_doldurma") {
    temel.bosluklar = [
      { id: yeniKimlik("b"), cevaplar: "" },
      { id: yeniKimlik("b"), cevaplar: "" },
    ];
  } else if (tip === "eslestirme") {
    temel.ciftler = [
      { id: yeniKimlik("e"), sol: "", sag: "" },
      { id: yeniKimlik("e"), sol: "", sag: "" },
      { id: yeniKimlik("e"), sol: "", sag: "" },
    ];
  } else if (tip === "kisa_cevap") {
    temel.kisaCevaplar = "";
  }
  return temel;
}

/* ----------------------------- güvenli HTML ----------------------------- */

const YASAKLI_ETIKET =
  /<\/?(script|style|iframe|object|embed|link|meta|base|form|input|button|textarea|select|svg|math|audio|video|source)[^>]*>/gi;

/**
 * Öğretmenin zengin metin editöründe ürettiği / kaydettiği HTML'i temizler.
 * Zararlı etiketleri, olay yöneticilerini ve javascript: adreslerini ayıklar.
 */
export function temizleHtml(html: unknown): string {
  if (typeof html !== "string" || !html) return "";
  let s = html;
  s = s.replace(/<!--[\s\S]*?-->/g, "");
  s = s.replace(YASAKLI_ETIKET, "");
  s = s.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  s = s.replace(
    /(href|src|xlink:href)\s*=\s*(["'])\s*(?:javascript|vbscript|data:text\/html)[^"']*\2/gi,
    '$1="#"'
  );
  s = s.replace(/javascript\s*:/gi, "");
  s = s.replace(
    /\sstyle\s*=\s*("[^"]*"|'[^']*')/gi,
    (_m, deger: string) => {
      const tirnak = deger[0];
      const icerik = deger
        .slice(1, -1)
        .replace(/expression\s*\(/gi, "")
        .replace(/url\s*\(/gi, "")
        .replace(/javascript\s*:/gi, "");
      return ` style=${tirnak}${icerik}${tirnak}`;
    }
  );
  return s.trim();
}

/** Güvenli görsel adresi: yalnızca https, http, data:image veya göreli yol. */
export function guvenliGorselUrl(url: unknown): string | undefined {
  if (typeof url !== "string") return undefined;
  const u = url.trim();
  if (!u) return undefined;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(u)) return u;
  if (/^https?:\/\//i.test(u)) return u;
  if (/^\/(?!\/)/.test(u)) return u;
  return undefined;
}

export function htmlDuzMetin(html: string): string {
  return String(html || "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6])>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

/* ----------------------------- puanlama ----------------------------- */

export function trKucuk(metin: unknown): string {
  return String(metin ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("tr-TR");
}

export function kabulListesi(metin: unknown): string[] {
  const ham = String(metin ?? "").trim();
  if (!ham) return [];
  const parcalar = ham.includes("|")
    ? ham.split("|")
    : ham.split(/[,\n;]/);
  return parcalar.map((p) => trKucuk(p)).filter(Boolean);
}

export function cevapDerecelendir(soru: OdevSoru, cevap: unknown): boolean {
  switch (soru.tip) {
    case "coktan_secmeli":
      return Boolean(cevap) && String(cevap) === String(soru.dogru);
    case "dogru_yanlis":
      return (
        (cevap === "D" || cevap === "Y") && String(cevap) === String(soru.dogru)
      );
    case "bosluk_doldurma": {
      const bosluklar = soru.bosluklar || [];
      if (!bosluklar.length || !Array.isArray(cevap)) return false;
      return bosluklar.every((b, i) => {
        const kabul = kabulListesi(b.cevaplar);
        return kabul.includes(trKucuk((cevap as unknown[])[i]));
      });
    }
    case "kisa_cevap": {
      const kabul = kabulListesi(soru.kisaCevaplar);
      return kabul.includes(trKucuk(cevap));
    }
    case "eslestirme": {
      const ciftler = soru.ciftler || [];
      if (!ciftler.length || !cevap || typeof cevap !== "object") return false;
      const harita = cevap as Record<string, unknown>;
      return ciftler.every((c) => String(harita[c.id] ?? "") === c.id);
    }
    default:
      return false;
  }
}

/** Öğrenci cevabı boş mu? (boş = cevaplanmadı sayılır) */
export function cevapBosMu(soru: OdevSoru, cevap: unknown): boolean {
  if (cevap === undefined || cevap === null) return true;
  if (typeof cevap === "string") return cevap.trim() === "";
  if (Array.isArray(cevap)) return cevap.every((c) => String(c ?? "").trim() === "");
  if (typeof cevap === "object") {
    const degerler = Object.values(cevap as Record<string, unknown>);
    return degerler.length === 0 || degerler.every((d) => String(d ?? "").trim() === "");
  }
  return false;
}

export function dogruCevapMetni(soru: OdevSoru): string {
  switch (soru.tip) {
    case "coktan_secmeli": {
      const idx = (soru.secenekler || []).findIndex((s) => s.id === soru.dogru);
      const sec = idx >= 0 ? soru.secenekler![idx] : null;
      return sec
        ? `${HARF_DIZISI[idx] || "?"}) ${htmlDuzMetin(sec.metin)}`
        : "—";
    }
    case "dogru_yanlis":
      return soru.dogru === "Y" ? "Yanlış" : "Doğru";
    case "bosluk_doldurma":
      return (soru.bosluklar || [])
        .map((b, i) => {
          const ilk = String(b.cevaplar || "").split(/[|,]/)[0]?.trim() || "—";
          return `boşluk ${i + 1}: ${ilk}`;
        })
        .join(" · ");
    case "eslestirme":
      return (soru.ciftler || [])
        .map((c) => `${c.sol || "—"} → ${c.sag || "—"}`)
        .join(" · ");
    case "kisa_cevap":
      return String(soru.kisaCevaplar || "").split(/[|,]/)[0]?.trim() || "—";
    default:
      return "—";
  }
}

/** Soru kaydedilmeden önce doğrulanır. Hata yoksa null döner. */
export function soruDogrula(soru: OdevSoru, sira: number): string | null {
  const etiket = `Soru ${sira}`;
  if (!soru || !SORU_TIPI_ETIKETLERI[soru.tip]) return `${etiket}: geçersiz soru tipi.`;
  const kok = htmlDuzMetin(soru.metinHtml || "");
  if (kok.length < 2 && !soru.gorselUrl) {
    return `${etiket}: soru metni boş olamaz.`;
  }
  switch (soru.tip) {
    case "coktan_secmeli": {
      const secenekler = (soru.secenekler || []).filter(
        (s) => htmlDuzMetin(s.metin).length > 0
      );
      if (secenekler.length < 2) return `${etiket}: en az 2 seçenek yazılmalı.`;
      if (!secenekler.some((s) => s.id === soru.dogru)) {
        return `${etiket}: doğru seçeneği işaretle.`;
      }
      return null;
    }
    case "dogru_yanlis":
      return soru.dogru === "D" || soru.dogru === "Y"
        ? null
        : `${etiket}: doğru yanıtı (Doğru/Yanlış) seç.`;
    case "bosluk_doldurma": {
      const bosluklar = soru.bosluklar || [];
      if (bosluklar.length < 1) return `${etiket}: en az 1 boşluk tanımla.`;
      const sayiMetin = metinIçindeBoslukIsareti(htmlDuzMetin(soru.metinHtml || ""));
      if (sayiMetin !== bosluklar.length) {
        return `${etiket}: soru metnindeki boşluk işaretleri ile boşluk tanımları uyuşmuyor.`;
      }
      if (bosluklar.some((b) => kabulListesi(b.cevaplar).length === 0)) {
        return `${etiket}: her boşluk için en az 1 kabul edilen cevap yaz.`;
      }
      return null;
    }
    case "eslestirme": {
      const ciftler = soru.ciftler || [];
      if (ciftler.length < 2) return `${etiket}: en az 2 eşleştirme çifti yaz.`;
      if (ciftler.some((c) => !c.sol.trim() || !c.sag.trim())) {
        return `${etiket}: tüm eşleştirme çiftlerinin sol ve sağ alanlarını doldur.`;
      }
      return null;
    }
    case "kisa_cevap":
      return kabulListesi(soru.kisaCevaplar).length > 0
        ? null
        : `${etiket}: en az 1 kabul edilen cevap yaz.`;
    default:
      return `${etiket}: bilinmeyen soru tipi.`;
  }
}

/** Sunucudan öğrenciye giden soru kopyası: doğru cevaplar ve açıklama çıkarılır. */
export interface OgrenciSorusu {
  id: string;
  tip: OdevSoruTipi;
  metinHtml: string;
  gorselUrl?: string;
  puan: number;
  secenekler?: Secenek[];
  boslukSayisi?: number;
  sol?: { id: string; metin: string }[];
  sag?: { id: string; metin: string }[];
}

export function ogrenciSorusuYap(soru: OdevSoru): OgrenciSorusu {
  const temel: OgrenciSorusu = {
    id: soru.id,
    tip: soru.tip,
    metinHtml: temizleHtml(soru.metinHtml),
    gorselUrl: guvenliGorselUrl(soru.gorselUrl),
    puan: Number(soru.puan) > 0 ? Number(soru.puan) : 10,
  };
  if (soru.tip === "coktan_secmeli") {
    temel.secenekler = (soru.secenekler || []).map((s) => ({
      id: s.id,
      metin: temizleHtml(s.metin),
    }));
  } else if (soru.tip === "bosluk_doldurma") {
    temel.boslukSayisi = (soru.bosluklar || []).length;
  } else if (soru.tip === "eslestirme") {
    const ciftler = soru.ciftler || [];
    temel.sol = ciftler.map((c) => ({ id: c.id, metin: c.sol }));
    temel.sag = ciftler
      .map((c) => ({ id: c.id, metin: c.sag }))
      .sort(() => Math.random() - 0.5);
  }
  return temel;
}

/**
 * Ekranda gösterilebilen soru görünümü: hem öğretmen önizlemesi (OdevSoru),
 * hem öğrenci çözme ekranı (OgrenciSorusu), hem de gönderim sonrası inceleme
 * satırlarının soru kısmı bu ortak biçimi kullanır.
 */
export interface SoruGorunum {
  id: string;
  tip: OdevSoruTipi;
  metinHtml: string;
  gorselUrl?: string;
  puan?: number;
  secenekler?: Secenek[];
  /** Yalnızca öğretmen önizlemesi / inceleme: doğru cevap */
  dogru?: string;
  /** Yalnızca öğretmen önizlemesi / inceleme */
  bosluklar?: Bosluk[];
  ciftler?: EslesmeCifti[];
  kisaCevaplar?: string;
  /** Öğrenciye giden biçim */
  boslukSayisi?: number;
  sol?: { id: string; metin: string }[];
  sag?: { id: string; metin: string }[];
  /** Yalnızca inceleme: çözüm açıklaması */
  aciklamaHtml?: string;
}

/** Gönderilmiş bir ödevin sorusu + öğrencinin cevabı + değerlendirmesi. */
export interface OdevIncelemeSatiri {
  soru: SoruGorunum;
  cevap: unknown;
  dogruMu: boolean;
  bosMu: boolean;
  dogruCevap: string;
}

/* ----------------------------- kayıt tipleri ----------------------------- */

export interface OdevKayit {
  id?: string;
  baslik: string;
  aciklama?: string;
  tur: OdevTuru;
  ders?: string;
  sureDk?: number;
  sinifSeviyesi?: string;
  sorular: OdevSoru[];
}

export interface OdevOzet {
  id: string;
  baslik: string;
  aciklama: string;
  tur: OdevTuru;
  ders: string;
  sureDk: number;
  sinifSeviyesi: string;
  soruSayisi: number;
  durum: OdevDurumu;
  olusturulmaTarihi: string;
  guncellenmeTarihi: string;
  atamaSayisi: number;
  tamamlayanSayisi: number;
  sinifIdleri: string[];
}

export interface SinifOzet {
  id: string;
  ad: string;
  aciklama: string;
  seviye: string;
  katilimKodu: string;
  olusturulmaTarihi: string;
  ogrenciSayisi: number;
  uyeler: {
    id: string;
    ad: string;
    soyad: string;
    eposta: string;
    foto?: string;
    eklenmeTarihi: string;
  }[];
}

export interface OgrenciTakip {
  id: string;
  ad: string;
  soyad: string;
  eposta: string;
  foto?: string;
  kayitTarihi: string;
  sonGirisTarihi: string;
  aktifGun: string | null;
  seri: number;
  cozulenSoru: number;
  dogru: number;
  yanlis: number;
  bos: number;
  net: number;
  basariYuzde: number;
  denemeSayisi: number;
  enIyiPuan: number;
  sonDenemePuani: number | null;
  atananOdev: number;
  tamamlananOdev: number;
  sonAktivite: string | null;
  siniflar: { id: string; ad: string }[];
  sinifIdleri: string[];
}

export interface OgrenciOdevKaydi {
  atamaId: string;
  odevId: string;
  baslik: string;
  aciklama: string;
  tur: OdevTuru;
  ders: string;
  sureDk: number;
  ogretmenAd: string;
  sinifAd: string;
  soruSayisi: number;
  durum: "atanmis" | "tamamlandi";
  atamaTarihi: string;
  gonderimTarihi?: string;
  dogru?: number;
  yanlis?: number;
  bos?: number;
  puan?: number;
  sorular?: OgrenciSorusu[];
  /** Tamamlanan ödevlerde soru + öğrenci cevabı + doğru cevap incelemesi */
  inceleme?: OdevIncelemeSatiri[];
}

export interface OdevSonucSatiri {
  atamaId: string;
  ogrenciId: string;
  ad: string;
  soyad: string;
  eposta: string;
  sinifAd: string;
  durum: "atanmis" | "tamamlandi";
  atamaTarihi: string;
  gonderimTarihi?: string;
  dogru?: number;
  yanlis?: number;
  bos?: number;
  puan?: number;
}
