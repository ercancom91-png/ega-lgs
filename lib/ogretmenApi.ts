import { aktifOturumAl } from "./supabase";

const TABAN = process.env.NEXT_PUBLIC_BASE_PATH || "";
const OTURUM_ANAHTAR = "ega.lgs.ogretmen.oturum.v1";

export interface OgretmenProfili {
  id: string;
  ad: string;
  soyad: string;
  eposta: string;
  brans: string;
  okul: string;
  foto?: string;
}

export interface OgretmenOturumu {
  token: string;
  ogretmen: OgretmenProfili;
  girisTarihi: string;
}

export type ApiYanit<T = Record<string, unknown>> =
  | ({ ok: true; mesaj?: string; durum?: number; cevrimdisi?: boolean } & T)
  | { ok: false; mesaj?: string; durum?: number; cevrimdisi?: boolean };

export function ogretmenOturumAl(): OgretmenOturumu | null {
  if (typeof window === "undefined") return null;
  try {
    const ham = window.localStorage.getItem(OTURUM_ANAHTAR);
    if (!ham) return null;
    const o = JSON.parse(ham) as OgretmenOturumu;
    if (!o?.token || !o?.ogretmen?.id) return null;
    return o;
  } catch {
    return null;
  }
}

export function ogretmenOturumYaz(oturum: OgretmenOturumu | null) {
  if (typeof window === "undefined") return;
  try {
    if (!oturum) window.localStorage.removeItem(OTURUM_ANAHTAR);
    else window.localStorage.setItem(OTURUM_ANAHTAR, JSON.stringify(oturum));
  } catch {
    /* depolama engelli */
  }
}

/**
 * Ağ API'si yoksa (ör. GitHub Pages statik barındırma) isteği tarayıcı içi demo
 * sunucusuna yönlendirir. Rider/Next sunucu modu çalışırken bu yol kullanılmaz.
 */
async function tarayiciDemoIstek<T>(
  url: string,
  init: RequestInit
): Promise<ApiYanit<T> | null> {
  try {
    const { tarayiciApiIstek } = await import("./tarayiciSunucu");
    const res = await tarayiciApiIstek(url, init);
    const metin = await res.text();
    let veri: Record<string, unknown> = {};
    try {
      veri = metin ? JSON.parse(metin) : {};
    } catch {
      return null;
    }
    return { ...(veri as ApiYanit<T>), durum: res.status };
  } catch {
    return null;
  }
}

async function istek<T = Record<string, unknown>>(
  url: string,
  init: RequestInit
): Promise<ApiYanit<T>> {
  try {
    const res = await fetch(url, { cache: "no-store", ...init });
    const metin = await res.text();
    let veri: Record<string, unknown> = {};
    try {
      veri = metin ? JSON.parse(metin) : {};
    } catch {
      // Sunucu JSON yerine HTML döndürdü (ör. statik barındırma / 404):
      // tarayıcı içi demo sunucusunu dene.
      const demo = await tarayiciDemoIstek<T>(url, init);
      if (demo) return demo;
      return {
        ok: false,
        cevrimdisi: true,
        durum: res.status,
        mesaj:
          "Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin veya proje klasöründe `npm run dev` komutuyla sunucuyu başlatın.",
      };
    }
    return { ...(veri as ApiYanit<T>), durum: res.status };
  } catch {
    const demo = await tarayiciDemoIstek<T>(url, init);
    if (demo) return demo;
    return {
      ok: false,
      cevrimdisi: true,
      mesaj:
        "Sunucuya bağlanılamadı. İnternet bağlantınızı kontrol edin veya proje klasöründe `npm run dev` komutuyla sunucuyu başlatın.",
    };
  }
}

/** Öğretmen paneli API isteği (Authorization: Bearer <öğretmen token>). */
export async function ogretmenIstek<T = Record<string, unknown>>(
  yol: string,
  secenekler?: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
  }
): Promise<ApiYanit<T>> {
  const oturum = ogretmenOturumAl();
  const basliklar: Record<string, string> = {};
  if (secenekler?.body !== undefined) basliklar["Content-Type"] = "application/json";
  if (oturum?.token) basliklar.Authorization = `Bearer ${oturum.token}`;
  return istek<T>(`${TABAN}/api/ogretmen${yol}`, {
    method: secenekler?.method || "GET",
    headers: basliklar,
    body:
      secenekler?.body !== undefined ? JSON.stringify(secenekler.body) : undefined,
  });
}

/** Öğrenci oturumuyla yapılan API istekleri (ödevler, sınıf katılımı). */
export async function ogrenciIstek<T = Record<string, unknown>>(
  yol: string,
  secenekler?: { method?: "GET" | "POST"; body?: unknown }
): Promise<ApiYanit<T>> {
  const oturum = aktifOturumAl();
  const basliklar: Record<string, string> = {};
  if (secenekler?.body !== undefined) basliklar["Content-Type"] = "application/json";
  if (oturum?.accessToken) basliklar.Authorization = `Bearer ${oturum.accessToken}`;
  return istek<T>(`${TABAN}/api/ogrenci${yol}`, {
    method: secenekler?.method || "GET",
    headers: basliklar,
    body:
      secenekler?.body !== undefined ? JSON.stringify(secenekler.body) : undefined,
  });
}

export async function ogretmenGirisIstek(
  eposta: string,
  parola: string
): Promise<ApiYanit<{ token: string; ogretmen: OgretmenProfili }>> {
  const yanit = await istek<{ token: string; ogretmen: OgretmenProfili }>(
    `${TABAN}/api/ogretmen/giris`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eposta, parola }),
    }
  );
  if (yanit.ok && yanit.token && yanit.ogretmen) {
    ogretmenOturumYaz({
      token: yanit.token,
      ogretmen: yanit.ogretmen,
      girisTarihi: new Date().toISOString(),
    });
  }
  return yanit;
}

export async function ogretmenKayitIstek(bilgi: {
  ad: string;
  soyad: string;
  eposta: string;
  parola: string;
  brans: string;
  okul: string;
}): Promise<ApiYanit<{ token: string; ogretmen: OgretmenProfili }>> {
  const yanit = await istek<{ token: string; ogretmen: OgretmenProfili }>(
    `${TABAN}/api/ogretmen/kayit`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bilgi),
    }
  );
  if (yanit.ok && yanit.token && yanit.ogretmen) {
    ogretmenOturumYaz({
      token: yanit.token,
      ogretmen: yanit.ogretmen,
      girisTarihi: new Date().toISOString(),
    });
  }
  return yanit;
}

export async function ogretmenCikisIstek(): Promise<void> {
  const oturum = ogretmenOturumAl();
  if (oturum?.token) {
    const init: RequestInit = {
      method: "DELETE",
      headers: { Authorization: `Bearer ${oturum.token}` },
    };
    try {
      const res = await fetch(`${TABAN}/api/ogretmen/ben`, init);
      if (!res.ok) {
        // Statik barındırmada ağ API'si yerine tarayıcı demo sunucusuna düş.
        const demo = await tarayiciDemoIstek(
          `${TABAN}/api/ogretmen/ben`,
          init
        );
        void demo;
      }
    } catch {
      try {
        const demo = await tarayiciDemoIstek(
          `${TABAN}/api/ogretmen/ben`,
          init
        );
        void demo;
      } catch {
        /* sunucu erişilemese bile yerel oturum silinir */
      }
    }
  }
  ogretmenOturumYaz(null);
}

export function tarihKisa(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function tarihSaat(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "short",
  }) + " · " + d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
}

export function goreceliZaman(iso?: string | null): string {
  if (!iso) return "Henüz yok";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const fark = Date.now() - d.getTime();
  if (fark < 0) return tarihKisa(iso);
  const dk = Math.floor(fark / 60000);
  if (dk < 1) return "Az önce";
  if (dk < 60) return `${dk} dk önce`;
  const saat = Math.floor(dk / 60);
  if (saat < 24) return `${saat} saat önce`;
  const gun = Math.floor(saat / 24);
  if (gun < 7) return `${gun} gün önce`;
  return tarihKisa(iso);
}
