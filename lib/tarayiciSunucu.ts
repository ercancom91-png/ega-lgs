/**
 * Tarayıcı içi API yönlendiricisi (GitHub Pages statik demo sunucusu).
 *
 * Rider/Next sunucu modu çalışırken bu dosya hiç çağrılmaz. GitHub Pages'te
 * `/api/health` bulunamadığında `/api/**` istekleri buraya yönlenir ve Next.js
 * route handler'larıyla aynı yollar, durum kodları ve JSON biçimleriyle
 * yanıtlanır. Veri kaynağı: localStorage üzerindeki demo deposu
 * (lib/oracleTarayici.ts); iş mantığı sunucuyla ortak çekirdektir.
 */
import "./oracleTarayici";
import * as ogretmen from "./ogretmenDbCekirdek";
import {
  cekirdekDepoKaydet,
  cekirdekDepoOku,
  cekirdekLogOracleSql,
  oracleDogrulamaKoduGonder,
  oracleKullaniciGirisYap,
  oracleKullaniciKayitOl,
  type EgaDenemeSonucRow,
  type OracleRelationalStore,
} from "./oracleCekirdek";

const TABAN = process.env.NEXT_PUBLIC_BASE_PATH || "";

const OTURUM_YOK = {
  ok: false,
  mesaj:
    "Öğretmen oturumu bulunamadı veya süresi doldu. Lütfen tekrar giriş yapın.",
};

function yanit(govde: unknown, durum = 200): Response {
  return new Response(JSON.stringify(govde), {
    status: durum,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function hata(mesaj: string, durum = 400): Response {
  return yanit({ ok: false, mesaj }, durum);
}

function tokenOku(headers: Headers): string {
  return (headers.get("authorization") || "")
    .replace(/^Bearer\s+/i, "")
    .trim();
}

function ogretmenDogrula(
  token: string
): { ogretmenId: string; token: string } | null {
  const oturum = ogretmen.ogretmenOturumBul(cekirdekDepoOku(), token);
  if (!oturum) return null;
  return { ogretmenId: oturum.ogretmen.ogretmenId, token };
}

interface IlerlemeIstek {
  kullaniciId?: string;
  eposta?: string;
  ad?: string;
  soyad?: string;
  foto?: string | null;
  hedefPuan?: number;
  hedefGunlukSoru?: number;
  aktifGun?: string | null;
  uzunluk?: number;
  enUzun?: number;
  rozetler?: string[];
  gunluk?: Record<
    string,
    { cozulen?: number; dogru?: number; yanlis?: number }
  >;
  sorular?: Record<
    string,
    { dogru?: number; yanlis?: number; bos?: number; enSon?: number }
  >;
}

/* ----------------------------- rota işleyicileri ----------------------------- */

function authLogin(govde: Record<string, unknown>): Response {
  try {
    const sonuc = oracleKullaniciGirisYap(
      govde as Parameters<typeof oracleKullaniciGirisYap>[0]
    );
    if (!sonuc.ok) return hata(sonuc.mesaj || "E-posta veya parola hatalı.");
    return yanit({
      ok: true,
      mesaj: sonuc.mesaj,
      kullanici: sonuc.kullanici,
      veri: sonuc.veri,
    });
  } catch {
    return hata("Giriş işlemi sırasında hata oluştu.", 500);
  }
}

function authRegister(govde: Record<string, unknown>): Response {
  try {
    const sonuc = oracleKullaniciKayitOl(
      govde as Parameters<typeof oracleKullaniciKayitOl>[0]
    );
    if (!sonuc.ok) return hata(sonuc.mesaj || "Kayıt yapılamadı.");
    return yanit({ ok: true, mesaj: sonuc.mesaj, kullanici: sonuc.kullanici });
  } catch {
    return hata("Kayıt işlemi sırasında hata oluştu.", 500);
  }
}

function authSendCode(govde: Record<string, unknown>): Response {
  try {
    const sonuc = oracleDogrulamaKoduGonder(
      govde as Parameters<typeof oracleDogrulamaKoduGonder>[0]
    );
    if (!sonuc.ok) return hata(sonuc.mesaj || "Doğrulama kodu gönderilemedi.");
    return yanit({
      ok: true,
      mesaj: sonuc.mesaj,
      kod: sonuc.kod,
      smtpGonderildi: sonuc.smtpGonderildi,
    });
  } catch {
    return hata("Doğrulama kodu gönderilirken hata oluştu.", 500);
  }
}

function denemeKaydet(govde: Record<string, unknown>): Response {
  try {
    const istek = govde as {
      id?: string;
      kullaniciId?: string;
      ad?: string;
      tur?: string;
      toplamSoru?: number;
      dogru?: number;
      yanlis?: number;
      bos?: number;
      net?: number;
      puan?: number;
      sure?: number;
      dersler?: unknown;
      baslangic?: string | null;
      tarih?: string;
    };
    const db = cekirdekDepoOku();
    const id = istek.id || "DNM-" + Date.now();
    const kid = istek.kullaniciId || "yerel-ogrenci";
    db.egaDenemeSonuclari = db.egaDenemeSonuclari.filter(
      (d) => d.denemeSonucId !== id
    );
    const kayit: EgaDenemeSonucRow = {
      denemeSonucId: id,
      kullaniciId: kid,
      denemeAd: istek.ad || "LGS Denemesi",
      denemeTur: istek.tur || "cikmis",
      toplamSoru: istek.toplamSoru || 90,
      dogruSayisi: istek.dogru || 0,
      yanlisSayisi: istek.yanlis || 0,
      bosSayisi: istek.bos || 0,
      netSayisi: istek.net || 0,
      lgsPuani: istek.puan || 0,
      sureSaniye: istek.sure || 0,
      derslerJson: istek.dersler,
      baslangicParam: istek.baslangic || null,
      cozulmeTarihi: istek.tarih || new Date().toISOString(),
    };
    db.egaDenemeSonuclari.unshift(kayit);
    cekirdekLogOracleSql(
      "CALL PKG_EGA_LGS.SP_DENEME_SONUC_KAYDET(:p_id, :p_kid, :p_ad, :p_tur, :p_toplam, :p_dogru, :p_yanlis, :p_bos, :p_net, :p_puan, :p_sure, :p_dersler, :p_baslangic);",
      { p_id: id, p_kid: kid, p_puan: istek.puan }
    );
    cekirdekDepoKaydet(db);
    return yanit({
      ok: true,
      mesaj: "Deneme sonucu EGA_DENEME_SONUCLARI tablosuna kaydedildi.",
    });
  } catch {
    return hata("Deneme kaydedilemedi.", 500);
  }
}

function ilerlemeSenkronizeEt(govde: Record<string, unknown>): Response {
  try {
    const istek = govde as IlerlemeIstek;
    const kid = istek.kullaniciId || istek.eposta || "yerel-ogrenci";
    const db: OracleRelationalStore = cekirdekDepoOku();
    const kullanici = db.egaKullanicilar.find(
      (k) =>
        k.kullaniciId === kid ||
        (istek.eposta &&
          k.eposta.toLowerCase() === String(istek.eposta).toLowerCase())
    );
    if (kullanici) {
      kullanici.ad = istek.ad || kullanici.ad;
      kullanici.soyad = istek.soyad ?? kullanici.soyad;
      if (istek.eposta) kullanici.eposta = istek.eposta;
      kullanici.fotoClob = istek.foto ?? kullanici.fotoClob;
      kullanici.hedefPuan = Math.min(500, Math.max(100, istek.hedefPuan || 450));
      kullanici.hedefGunlukSoru = Math.min(
        500,
        Math.max(1, istek.hedefGunlukSoru || 40)
      );
      kullanici.aktifGun = istek.aktifGun ?? kullanici.aktifGun;
      kullanici.seriUzunluk = istek.uzunluk || 0;
      kullanici.enUzunSeri = istek.enUzun || 0;

      const sid = kullanici.kullaniciId;
      if (istek.sorular && typeof istek.sorular === "object") {
        const satirlar = Object.entries(istek.sorular)
          .slice(0, 20000)
          .map(([soruId, s]) => ({
            kullaniciId: sid,
            soruId: String(soruId).slice(0, 160),
            dogruAdet: Math.max(0, Math.round(Number(s?.dogru) || 0)),
            yanlisAdet: Math.max(0, Math.round(Number(s?.yanlis) || 0)),
            bosAdet: Math.max(0, Math.round(Number(s?.bos) || 0)),
            sonCozumUnix: Math.max(0, Number(s?.enSon) || 0),
          }));
        db.egaCozulenSorular = db.egaCozulenSorular
          .filter((x) => x.kullaniciId !== sid)
          .concat(satirlar);
      }
      if (istek.gunluk && typeof istek.gunluk === "object") {
        const satirlar = Object.entries(istek.gunluk)
          .slice(0, 2000)
          .map(([tarih, g]) => ({
            kullaniciId: sid,
            tarihStr: String(tarih).slice(0, 10),
            cozulenSoru: Math.max(0, Math.round(Number(g?.cozulen) || 0)),
            dogruSayisi: Math.max(0, Math.round(Number(g?.dogru) || 0)),
            yanlisSayisi: Math.max(0, Math.round(Number(g?.yanlis) || 0)),
          }));
        db.egaGunlukAktivite = db.egaGunlukAktivite
          .filter((x) => x.kullaniciId !== sid)
          .concat(satirlar);
      }
      if (Array.isArray(istek.rozetler)) {
        const mevcut = new Set(
          db.egaKullaniciRozetleri
            .filter((x) => x.kullaniciId === sid)
            .map((x) => x.rozetKodu)
        );
        const simdi = new Date().toISOString();
        istek.rozetler.forEach((kod) => {
          if (typeof kod === "string" && !mevcut.has(kod)) {
            db.egaKullaniciRozetleri.push({
              kullaniciId: sid,
              rozetKodu: kod.slice(0, 60),
              kazanilmaTarihi: simdi,
            });
          }
        });
      }
    }
    cekirdekLogOracleSql(
      "CALL PKG_EGA_LGS.SP_PROFIL_GUNCELLE(:p_kid, :p_ad, :p_soyad, :p_eposta, :p_foto, :p_hpuan, :p_hgunluk, :p_agun, :p_seri, :p_enseri);",
      { p_kid: kid, p_ad: istek.ad, p_hpuan: istek.hedefPuan }
    );
    cekirdekLogOracleSql(
      "MERGE INTO EGA_COZULEN_SORULAR / EGA_GUNLUK_AKTIVITE / EGA_KULLANICI_ROZETLERI USING :p_kullanici_id;",
      { p_kullanici_id: kullanici?.kullaniciId || kid }
    );
    cekirdekDepoKaydet(db);
    return yanit({ ok: true, mesaj: "Oracle SQL senkronizasyonu tamamlandı." });
  } catch {
    return hata("Senkronizasyon hatası.", 500);
  }
}

function health(): Response {
  const db = cekirdekDepoOku();
  return yanit({
    ok: true,
    tarayiciDemo: true,
    tabloIstatistikleri: {
      EGA_KULLANICILAR: db.egaKullanicilar.length,
      EGA_OTURUMLAR: db.egaOturumlar.length,
      EGA_COZULEN_SORULAR: db.egaCozulenSorular.length,
      EGA_GUNLUK_AKTIVITE: db.egaGunlukAktivite.length,
      EGA_DENEME_SONUCLARI: db.egaDenemeSonuclari.length,
      EGA_KULLANICI_ROZETLERI: db.egaKullaniciRozetleri.length,
      EGA_DOGRULAMA_KODLARI: db.egaDogrulamaKodlari.length,
      EGA_OGRETMENLER: db.egaOgretmenler.length,
      EGA_OGRETMEN_OTURUMLAR: db.egaOgretmenOturumlar.length,
      EGA_SINIFLAR: db.egaSiniflar.length,
      EGA_SINIF_OGRENCILER: db.egaSinifOgrenciler.length,
      EGA_ODEVLER: db.egaOdevler.length,
      EGA_ODEV_ATAMALARI: db.egaOdevAtamalari.length,
    },
  });
}

/* ----------------------------- istek yönlendirme ----------------------------- */

export async function tarayiciApiIstek(
  hamYol: string,
  init?: RequestInit
): Promise<Response> {
  let yol = hamYol;
  if (/^https?:\/\//i.test(yol)) {
    try {
      const u = new URL(yol);
      yol = u.pathname + u.search;
    } catch {
      /* olduğu gibi dene */
    }
  }
  if (TABAN && (yol === TABAN || yol.startsWith(TABAN + "/"))) {
    yol = yol.slice(TABAN.length) || "/";
  }
  if (!yol.startsWith("/api/")) {
    yol = "/api" + (yol.startsWith("/") ? yol : "/" + yol);
  }
  const url = new URL(yol, "http://ega.tarayici");
  const method = (init?.method || "GET").toUpperCase();
  const headers = new Headers(init?.headers as HeadersInit | undefined);
  let govde: Record<string, unknown> = {};
  if (typeof init?.body === "string" && init.body.trim()) {
    try {
      const parsed = JSON.parse(init.body);
      govde =
        parsed && typeof parsed === "object"
          ? (parsed as Record<string, unknown>)
          : {};
    } catch {
      return hata("Geçersiz istek gövdesi.", 400);
    }
  }
  const token = tokenOku(headers);
  const yol2 = url.pathname.replace(/\/+$/, "");
  const q = url.searchParams;

  try {
    /* --- auth + senkronizasyon --- */
    if (method === "POST" && yol2 === "/api/auth/login") return authLogin(govde);
    if (method === "POST" && yol2 === "/api/auth/register")
      return authRegister(govde);
    if (method === "POST" && yol2 === "/api/auth/send-code")
      return authSendCode(govde);
    if (method === "POST" && yol2 === "/api/exams") return denemeKaydet(govde);
    if (method === "POST" && yol2 === "/api/progress/sync")
      return ilerlemeSenkronizeEt(govde);
    if (method === "GET" && yol2 === "/api/health") return health();

    /* --- öğretmen oturumu --- */
    if (method === "POST" && yol2 === "/api/ogretmen/kayit") {
      const sonuc = ogretmen.ogretmenKayitOl(
        govde as Parameters<typeof ogretmen.ogretmenKayitOl>[0]
      );
      if (!sonuc.ok) return hata(sonuc.mesaj || "Kayıt yapılamadı.");
      return yanit(sonuc);
    }
    if (method === "POST" && yol2 === "/api/ogretmen/giris") {
      const sonuc = ogretmen.ogretmenGirisYap(
        govde as Parameters<typeof ogretmen.ogretmenGirisYap>[0]
      );
      if (!sonuc.ok) return hata(sonuc.mesaj || "Giriş yapılamadı.");
      return yanit(sonuc);
    }
    if (method === "POST" && yol2 === "/api/ogretmen/cikis") {
      ogretmen.ogretmenCikisYap(token);
      return yanit({ ok: true, mesaj: "Öğretmen oturumu kapatıldı." });
    }
    if (method === "GET" && yol2 === "/api/ogretmen/ben") {
      const db = cekirdekDepoOku();
      const oturum = ogretmen.ogretmenOturumBul(db, token);
      if (!oturum) {
        return hata(
          "Öğretmen oturumu bulunamadı veya süresi doldu.",
          401
        );
      }
      const o = oturum.ogretmen;
      return yanit({
        ok: true,
        ogretmen: {
          id: o.ogretmenId,
          ad: o.ad,
          soyad: o.soyad,
          eposta: o.eposta,
          brans: o.brans || "",
          okul: o.okul || "",
          foto: o.fotoClob || undefined,
        },
      });
    }
    if (method === "DELETE" && yol2 === "/api/ogretmen/ben") {
      ogretmen.ogretmenCikisYap(token);
      return yanit({ ok: true });
    }
    if (method === "GET" && yol2 === "/api/ogretmen/ozet") {
      const db = cekirdekDepoOku();
      const oturum = ogretmen.ogretmenOturumBul(db, token);
      if (!oturum) {
        return hata("Öğretmen oturumu bulunamadı.", 401);
      }
      return yanit({
        ok: true,
        ...ogretmen.ogretmenOzet(oturum.ogretmen.ogretmenId),
      });
    }

    /* --- öğretmen: ödevler --- */
    if (yol2 === "/api/ogretmen/odevler") {
      const oturum = ogretmenDogrula(token);
      if (!oturum) return yanit(OTURUM_YOK, 401);
      if (method === "GET") {
        const id = q.get("id");
        if (id) {
          const odev = ogretmen.odevGetir(oturum.ogretmenId, id);
          if (!odev) return hata("Ödev bulunamadı.", 404);
          return yanit({ ok: true, odev });
        }
        return yanit({
          ok: true,
          odevler: ogretmen.odevleriGetir(oturum.ogretmenId),
        });
      }
      if (method === "POST") {
        const sonuc = ogretmen.odevKaydet(
          oturum.ogretmenId,
          govde as unknown as Parameters<typeof ogretmen.odevKaydet>[1]
        );
        return yanit(sonuc, sonuc.ok ? 200 : 400);
      }
      if (method === "PATCH") {
        const sonuc = ogretmen.odevDurumGuncelle(
          oturum.ogretmenId,
          govde as Parameters<typeof ogretmen.odevDurumGuncelle>[1]
        );
        return yanit(sonuc, sonuc.ok ? 200 : 400);
      }
      if (method === "DELETE") {
        const sonuc = ogretmen.odevSil(oturum.ogretmenId, q.get("id") || "");
        return yanit(sonuc, sonuc.ok ? 200 : 400);
      }
    }
    if (method === "POST" && yol2 === "/api/ogretmen/odevler/ata") {
      const oturum = ogretmenDogrula(token);
      if (!oturum) return yanit(OTURUM_YOK, 401);
      const sonuc = ogretmen.odevAta(
        oturum.ogretmenId,
        govde as Parameters<typeof ogretmen.odevAta>[1]
      );
      return yanit(sonuc, sonuc.ok ? 200 : 400);
    }
    if (method === "GET" && yol2 === "/api/ogretmen/odevler/sonuclar") {
      const oturum = ogretmenDogrula(token);
      if (!oturum) return yanit(OTURUM_YOK, 401);
      const odevId = q.get("odevId") || "";
      const sonuclar = ogretmen.odevSonuclari(oturum.ogretmenId, odevId);
      if (sonuclar === null) return hata("Ödev bulunamadı.", 404);
      return yanit({ ok: true, sonuclar });
    }

    /* --- öğretmen: öğrenciler --- */
    if (method === "GET" && yol2 === "/api/ogretmen/ogrenciler") {
      const oturum = ogretmenDogrula(token);
      if (!oturum) return yanit(OTURUM_YOK, 401);
      const id = q.get("id");
      if (id) {
        const detay = ogretmen.ogrenciDetayGetir(oturum.ogretmenId, id);
        if (!detay) {
          return hata("Öğrenci bulunamadı veya sınıflarınızda değil.", 404);
        }
        return yanit({ ok: true, ...detay });
      }
      return yanit({
        ok: true,
        ogrenciler: ogretmen.ogrencileriGetir(oturum.ogretmenId, {
          sinifId: q.get("sinifId") || undefined,
          q: q.get("q") || undefined,
        }),
      });
    }

    /* --- öğretmen: sınıflar --- */
    if (yol2 === "/api/ogretmen/siniflar") {
      const oturum = ogretmenDogrula(token);
      if (!oturum) return yanit(OTURUM_YOK, 401);
      if (method === "GET") {
        return yanit({
          ok: true,
          siniflar: ogretmen.siniflariGetir(oturum.ogretmenId),
        });
      }
      if (method === "POST") {
        const sonuc = ogretmen.sinifOlustur(
          oturum.ogretmenId,
          govde as Parameters<typeof ogretmen.sinifOlustur>[1]
        );
        return yanit(sonuc, sonuc.ok ? 200 : 400);
      }
      if (method === "PATCH") {
        const sonuc = ogretmen.sinifGuncelle(
          oturum.ogretmenId,
          govde as Parameters<typeof ogretmen.sinifGuncelle>[1]
        );
        return yanit(sonuc, sonuc.ok ? 200 : 400);
      }
      if (method === "DELETE") {
        const sonuc = ogretmen.sinifSil(oturum.ogretmenId, q.get("id") || "");
        return yanit(sonuc, sonuc.ok ? 200 : 400);
      }
    }
    if (yol2 === "/api/ogretmen/siniflar/uyeler") {
      const oturum = ogretmenDogrula(token);
      if (!oturum) return yanit(OTURUM_YOK, 401);
      if (method === "POST") {
        const sonuc = ogretmen.sinifaOgrenciEkle(
          oturum.ogretmenId,
          govde as Parameters<typeof ogretmen.sinifaOgrenciEkle>[1]
        );
        return yanit(sonuc, sonuc.ok ? 200 : 400);
      }
      if (method === "DELETE") {
        const sonuc = ogretmen.siniftanOgrenciCikar(
          oturum.ogretmenId,
          govde as Parameters<typeof ogretmen.siniftanOgrenciCikar>[1]
        );
        return yanit(sonuc, sonuc.ok ? 200 : 400);
      }
    }

    /* --- öğrenci: ödevler + sınıf katılımı --- */
    if (method === "GET" && yol2 === "/api/ogrenci/odevler") {
      const sonuc = ogretmen.ogrenciOdevleri(token);
      if (!sonuc.ok) return hata(sonuc.mesaj, 401);
      return yanit({ ok: true, atamalar: sonuc.atamalar });
    }
    if (method === "POST" && yol2 === "/api/ogrenci/odevler/gonder") {
      const sonuc = ogretmen.ogrenciOdevGonder(
        token,
        govde as Parameters<typeof ogretmen.ogrenciOdevGonder>[1]
      );
      if (!sonuc.ok) {
        return hata(sonuc.mesaj, sonuc.mesaj.includes("giriş") ? 401 : 400);
      }
      return yanit(sonuc);
    }
    if (method === "POST" && yol2 === "/api/ogrenci/sinif/katil") {
      const sonuc = ogretmen.ogrenciSinifaKatil(
        token,
        typeof govde.kod === "string" ? govde.kod : ""
      );
      if (!sonuc.ok) {
        return hata(sonuc.mesaj, sonuc.mesaj.includes("giriş") ? 401 : 400);
      }
      return yanit(sonuc);
    }

    return hata("Sunucu uç noktası bulunamadı (statik demo).", 404);
  } catch {
    return hata("Tarayıcı demo sunucusunda beklenmeyen bir hata oluştu.", 500);
  }
}
