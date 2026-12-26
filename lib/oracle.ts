import type { Veri } from "./store";
import type { DenemeSonuc } from "./scoring";

/**
 * Rider ASP.NET Core Oracle SQL Backend API adresi (varsayılan: http://localhost:5180/api)
 * ve Oracle ORDS bulut adresi.
 */
export const ORACLE_API_BASE =
  process.env.NEXT_PUBLIC_ORACLE_API_URL || "http://localhost:5180/api";
const ORACLE_ORDS_URL = process.env.NEXT_PUBLIC_ORACLE_ORDS_URL || "";
const ORACLE_SYNC_LOG_KEY = "ega.lgs.oracle.sync.v1";

function oracleApiAdayAdresleri(): string[] {
  const adaylar: string[] = [];
  if (process.env.NEXT_PUBLIC_ORACLE_API_URL) {
    adaylar.push(process.env.NEXT_PUBLIC_ORACLE_API_URL);
  }
  if (typeof window !== "undefined") {
    const { protocol, origin } = window.location;
    adaylar.push(`${origin}/api`);
    // http://localhost:5180 yalnızca sayfa http üzerinden açıldıysa denenir;
    // https sayfalarda (ör. GitHub Pages) tarayıcılar karma içeriği engeller.
    // Statik barındırmada ağ API'si yoksa tarayıcı içi demo sunucusu devreye girer.
    if (protocol === "http:") {
      adaylar.push("http://localhost:5180/api");
      adaylar.push("http://127.0.0.1:5180/api");
    }
  } else if (!adaylar.includes("http://localhost:5180/api")) {
    adaylar.push("http://localhost:5180/api");
  }
  return Array.from(new Set(adaylar));
}

/**
 * Ağ API'sine (Rider/Next) hiçbir aday üzerinden ulaşılamazsa — ör. GitHub Pages
 * gibi statik bir barındırmada — isteği tarayıcı içi demo sunucusuna yönlendirir.
 */
async function tarayiciDemoPost(
  yol: string,
  govde: unknown
): Promise<Response | null> {
  try {
    const { tarayiciApiIstek } = await import("./tarayiciSunucu");
    return await tarayiciApiIstek(yol, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(govde),
    });
  } catch {
    return null;
  }
}

async function oracleApiPost(
  yol: string,
  govde: unknown
): Promise<Response | null> {
  for (const taban of oracleApiAdayAdresleri()) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 2200);
      const res = await fetch(`${taban}${yol}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(govde),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      const icerikTuru = (res.headers.get("content-type") || "").toLowerCase();
      // 404/405 veya JSON olmayan yanıt (statik barındırmanın HTML 404 sayfası)
      // gerçek API değildir; sıradaki adayı / tarayıcı demo sunucusunu dene.
      if (
        res.status !== 404 &&
        res.status !== 405 &&
        icerikTuru.includes("application/json")
      ) {
        return res;
      }
    } catch {
      /* bir sonraki adayı dene */
    }
  }
  return tarayiciDemoPost(yol, govde);
}

export interface OracleDurum {
  aktif: boolean;
  mod: "rider-oracle-api" | "ords-cloud" | "yerel-oracle-sema";
  sonSenkronizasyon: string | null;
  toplamKayit: number;
}

export function oracleDurumAl(): OracleDurum {
  if (typeof window === "undefined") {
    return {
      aktif: true,
      mod: "rider-oracle-api",
      sonSenkronizasyon: null,
      toplamKayit: 0,
    };
  }
  try {
    const ham = window.localStorage.getItem(ORACLE_SYNC_LOG_KEY);
    const kayit = ham ? JSON.parse(ham) : {};
    return {
      aktif: true,
      mod: kayit.mod || "rider-oracle-api",
      sonSenkronizasyon: kayit.sonSenkronizasyon || null,
      toplamKayit: kayit.toplamKayit || 0,
    };
  } catch {
    return {
      aktif: true,
      mod: "rider-oracle-api",
      sonSenkronizasyon: null,
      toplamKayit: 0,
    };
  }
}

export function oracleSenkronKaydet(
  ekSayi = 1,
  mod: OracleDurum["mod"] = "rider-oracle-api"
) {
  if (typeof window === "undefined") return;
  try {
    const mevcut = oracleDurumAl();
    window.localStorage.setItem(
      ORACLE_SYNC_LOG_KEY,
      JSON.stringify({
        mod,
        sonSenkronizasyon: new Date().toISOString(),
        toplamKayit: (mevcut.toplamKayit || 0) + ekSayi,
      })
    );
  } catch {
    /* ignore */
  }
}

/**
 * Rider C# Oracle SQL API üzerinden e-posta doğrulama kodu (OTP) gönderir ve öğrenci kaydını hazırlar.
 */
export async function oracleApiDogrulamaKoduGonder(
  eposta: string,
  ad: string,
  soyad?: string,
  parola?: string,
  foto?: string
): Promise<{
  ulasildi: boolean;
  ok: boolean;
  mesaj?: string;
  kod?: string;
  smtpGonderildi?: boolean;
}> {
  try {
    const res = await oracleApiPost("/auth/send-code", {
      eposta,
      ad,
      soyad,
      parola,
      foto,
    });
    if (!res) return { ulasildi: false, ok: false };
    const data = await res.json();
    if (!res.ok) {
      return {
        ulasildi: true,
        ok: false,
        mesaj: data?.mesaj || "Doğrulama kodu gönderilemedi.",
      };
    }
    oracleSenkronKaydet(1, "rider-oracle-api");
    return {
      ulasildi: true,
      ok: true,
      mesaj: data?.mesaj,
      kod: data?.kod,
      smtpGonderildi: data?.smtpGonderildi,
    };
  } catch {
    return { ulasildi: false, ok: false };
  }
}

/**
 * Rider C# Oracle SQL API üzerinden yeni kullanıcı kaydı (EGA_KULLANICILAR tablosu).
 */
export async function oracleApiKayitOl(bilgi: {
  ad: string;
  soyad: string;
  eposta: string;
  parola: string;
  dogrulamaKodu?: string;
  foto?: string;
  hedefPuan?: number;
  hedefGunlukSoru?: number;
}): Promise<{
  ulasildi: boolean;
  ok: boolean;
  mesaj?: string;
  kullanici?: {
    id: string;
    ad: string;
    soyad: string;
    eposta: string;
    foto?: string;
    hedefPuan: number;
    hedefGunlukSoru: number;
    token: string;
  };
}> {
  try {
    const res = await oracleApiPost("/auth/register", bilgi);
    if (!res) return { ulasildi: false, ok: false };
    const data = await res.json();
    if (!res.ok) {
      return {
        ulasildi: true,
        ok: false,
        mesaj: data?.mesaj || "Oracle SQL kayıt işlemi başarısız oldu.",
      };
    }
    oracleSenkronKaydet(1, "rider-oracle-api");
    return {
      ulasildi: true,
      ok: true,
      mesaj: data?.mesaj,
      kullanici: data?.kullanici,
    };
  } catch {
    return { ulasildi: false, ok: false };
  }
}

/**
 * Rider C# Oracle SQL API üzerinden kullanıcı girişi (EGA_KULLANICILAR & EGA_OTURUMLAR).
 */
export async function oracleApiGirisYap(
  eposta: string,
  parola: string
): Promise<{
  ulasildi: boolean;
  ok: boolean;
  mesaj?: string;
  kullanici?: {
    id: string;
    ad: string;
    soyad: string;
    eposta: string;
    foto?: string;
    hedefPuan: number;
    hedefGunlukSoru: number;
    token: string;
  };
  veri?: Partial<Veri>;
}> {
  try {
    const res = await oracleApiPost("/auth/login", { eposta, parola });
    if (!res) return { ulasildi: false, ok: false };
    const data = await res.json();
    if (!res.ok) {
      return {
        ulasildi: true,
        ok: false,
        mesaj: data?.mesaj || "E-posta veya parola hatalı.",
      };
    }
    oracleSenkronKaydet(1, "rider-oracle-api");
    return {
      ulasildi: true,
      ok: true,
      mesaj: data?.mesaj,
      kullanici: data?.kullanici,
      veri: data?.veri,
    };
  } catch {
    return { ulasildi: false, ok: false };
  }
}

/**
 * Oracle SQL Veritabanı ile öğrenci profilini ve soru istatistiklerini senkronize eder.
 */
export async function oracleProfilSenkronizeEt(
  kullaniciId: string,
  veri: Veri
): Promise<boolean> {
  const payload = {
    kullaniciId: kullaniciId || veri.profil.eposta || "yerel-ogrenci",
    ad: veri.profil.ad,
    soyad: veri.profil.soyad,
    eposta: veri.profil.eposta,
    foto: veri.profil.foto || null,
    hedefPuan: veri.profil.hedefPuan,
    hedefGunlukSoru: veri.profil.hedefGunlukSoru,
    aktifGun: veri.aktifGun,
    uzunluk: veri.uzunluk,
    enUzun: veri.enUzun,
    rozetler: veri.rozetler,
    gunluk: veri.gunluk,
    sorular: veri.sorular,
  };

  try {
    const res = await oracleApiPost("/progress/sync", payload);
    if (res && res.ok) {
      oracleSenkronKaydet(1, "rider-oracle-api");
      return true;
    }
  } catch {
    /* Rider API kapalıysa ORDS veya yerel şema */
  }

  if (ORACLE_ORDS_URL && ORACLE_ORDS_URL.startsWith("https://")) {
    try {
      const res = await fetch(`${ORACLE_ORDS_URL}/profiller/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        oracleSenkronKaydet(1, "ords-cloud");
        return true;
      }
    } catch {
      /* ignore */
    }
  }

  oracleSenkronKaydet(1, "yerel-oracle-sema");
  return true;
}

/**
 * Çözülen deneme sınavı sonucunu Oracle EGA_DENEME_SONUCLARI tablosuna kaydeder.
 */
export async function oracleDenemeKaydet(
  kullaniciId: string,
  sonuc: DenemeSonuc
): Promise<boolean> {
  const payload = {
    id: sonuc.id,
    kullaniciId: kullaniciId || "yerel-ogrenci",
    ad: sonuc.ad,
    tur: sonuc.tur,
    toplamSoru: sonuc.toplamSoru,
    dogru: sonuc.dogru,
    yanlis: sonuc.yanlis,
    bos: sonuc.bos,
    net: sonuc.net,
    puan: sonuc.puan,
    sure: sonuc.sure,
    dersler: sonuc.dersler,
    baslangic: sonuc.baslangic || null,
    tarih: sonuc.tarih,
  };

  try {
    const res = await oracleApiPost("/exams", payload);
    if (res && res.ok) {
      oracleSenkronKaydet(1, "rider-oracle-api");
      return true;
    }
  } catch {
    /* fallback */
  }

  oracleSenkronKaydet(1, "yerel-oracle-sema");
  return true;
}
