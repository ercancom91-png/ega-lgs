import crypto from "node:crypto";
import {
  depoKaydet,
  depoOku,
  girisKimligiEslesir,
  kullaniciAdiAl,
  logOracleSql,
  parolaHashle,
  rastgeleTuzUret,
  type EgaOgretmenRow,
  type EgaOdevAtamaRow,
  type EgaOdevRow,
  type EgaSinifRow,
  type OracleRelationalStore,
} from "./oracleServerDb";
import {
  DERS_LISTESI,
  ODEV_DURUMLARI,
  ODEV_TURLERI,
  SORU_TIPI_ETIKETLERI,
  cevapBosMu,
  cevapDerecelendir,
  dogruCevapMetni,
  guvenliGorselUrl,
  htmlDuzMetin,
  kabulListesi,
  ogrenciSorusuYap,
  soruDogrula,
  temizleHtml,
  type OgrenciOdevKaydi,
  type OgrenciTakip,
  type OdevDurumu,
  type OdevIncelemeSatiri,
  type SoruGorunum,
  type OdevKayit,
  type OdevOzet,
  type OdevSoru,
  type OdevSonucSatiri,
  type OdevTuru,
  type SinifOzet,
} from "./ogretmenTipleri";

const OTURUM_GUN = 30;
const EPOSTA_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function simdi(): string {
  return new Date().toISOString();
}

function yeniToken(onek: string): string {
  return onek + "-" + crypto.randomBytes(24).toString("hex");
}

function yeniId(onek: string): string {
  return onek + "-" + crypto.randomBytes(8).toString("hex").toUpperCase();
}

function kodUret(db: OracleRelationalStore): string {
  const harfler = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let deneme = 0; deneme < 40; deneme++) {
    let kod = "";
    for (let i = 0; i < 6; i++) {
      kod += harfler[crypto.randomInt(0, harfler.length)];
    }
    if (!db.egaSiniflar.some((s) => s.katilimKodu === kod)) return kod;
  }
  return "EGA" + crypto.randomInt(100, 999);
}

/* ----------------------------- öğretmen oturumu ----------------------------- */

export function ogretmenOturumBul(
  db: OracleRelationalStore,
  tokenHam: string | null | undefined
): { ogretmen: EgaOgretmenRow; token: string } | null {
  const token = String(tokenHam || "").trim();
  if (!token) return null;
  const oturum = db.egaOgretmenOturumlar.find(
    (o) => o.oturumToken === token && o.aktifMi
  );
  if (!oturum) return null;
  if (new Date(oturum.gecerlilikTarihi).getTime() < Date.now()) return null;
  const ogretmen = db.egaOgretmenler.find(
    (o) => o.ogretmenId === oturum.ogretmenId
  );
  if (!ogretmen) return null;
  return { ogretmen, token };
}

function ogretmenDto(o: EgaOgretmenRow) {
  return {
    id: o.ogretmenId,
    ad: o.ad,
    soyad: o.soyad,
    eposta: o.eposta,
    brans: o.brans || "",
    okul: o.okul || "",
    foto: o.fotoClob || undefined,
  };
}

export function ogretmenKayitOl(istek: {
  ad?: string;
  soyad?: string;
  eposta?: string;
  parola?: string;
  brans?: string;
  okul?: string;
  foto?: string;
}) {
  const ad = (istek.ad || "").trim();
  const soyad = (istek.soyad || "").trim();
  const eposta = (istek.eposta || "").trim().toLowerCase();
  const parola = (istek.parola || "").trim();
  const brans = (istek.brans || "").trim();
  const okul = (istek.okul || "").trim();

  if (ad.length < 2) return { ok: false as const, mesaj: "Lütfen adınızı girin." };
  if (soyad.length < 2) return { ok: false as const, mesaj: "Lütfen soyadınızı girin." };
  if (!EPOSTA_RE.test(eposta)) {
    return { ok: false as const, mesaj: "Lütfen geçerli bir e-posta adresi girin." };
  }
  if (parola.length < 6) {
    return { ok: false as const, mesaj: "Parola en az 6 karakter olmalıdır." };
  }

  const db = depoOku();
  const kullaniciAdi = kullaniciAdiAl(eposta);
  if (
    db.egaKullanicilar.some(
      (k) =>
        k.eposta.toLowerCase() === eposta ||
        kullaniciAdiAl(k.eposta) === kullaniciAdi
    )
  ) {
    return {
      ok: false as const,
      mesaj:
        "Bu e-posta veya kullanıcı adı bir öğrenci hesabına ait. Öğretmen kaydı için farklı bir e-posta adresi kullanın.",
    };
  }
  if (
    db.egaOgretmenler.some(
      (o) =>
        o.eposta.toLowerCase() === eposta ||
        kullaniciAdiAl(o.eposta) === kullaniciAdi
    )
  ) {
    return {
      ok: false as const,
      mesaj:
        "Bu e-posta veya kullanıcı adıyla kayıtlı bir öğretmen hesabı zaten var. Lütfen giriş yapın.",
    };
  }

  const tuz = rastgeleTuzUret();
  const zaman = simdi();
  const ogretmen: EgaOgretmenRow = {
    ogretmenId: yeniId("OGT"),
    ad,
    soyad,
    eposta,
    parolaHash: parolaHashle(tuz, parola),
    parolaTuz: tuz,
    brans,
    okul,
    fotoClob: guvenliGorselUrl(istek.foto) || null,
    kayitTarihi: zaman,
    sonGirisTarihi: zaman,
  };
  db.egaOgretmenler.push(ogretmen);

  const token = yeniToken("OGT-TKN");
  db.egaOgretmenOturumlar.push({
    oturumToken: token,
    ogretmenId: ogretmen.ogretmenId,
    olusturulmaTarihi: zaman,
    gecerlilikTarihi: new Date(Date.now() + OTURUM_GUN * 86400000).toISOString(),
    aktifMi: true,
  });

  logOracleSql(
    "CALL PKG_EGA_LGS.SP_OGRETMEN_KAYIT(:p_ogretmen_id, :p_ad, :p_soyad, :p_eposta, :p_parola_hash, :p_parola_tuz, :p_brans, :p_okul);",
    { p_ogretmen_id: ogretmen.ogretmenId, p_eposta: eposta }
  );
  logOracleSql(
    "INSERT INTO EGA_OGRETMEN_OTURUMLAR (OTURUM_TOKEN, OGRETMEN_ID, OLUSTURULMA_TARIHI, GECERLILIK_TARIHI, AKTIF_MI) VALUES (:p_token, :p_ogretmen_id, SYSTIMESTAMP, SYSTIMESTAMP + 30, 1);",
    { p_ogretmen_id: ogretmen.ogretmenId }
  );
  depoKaydet(db);

  return {
    ok: true as const,
    mesaj: `Öğretmen hesabınız oluşturuldu. Hoş geldiniz, ${ad} ${soyad}!`,
    ogretmen: ogretmenDto(ogretmen),
    token,
  };
}

export function ogretmenGirisYap(istek: { eposta?: string; parola?: string }) {
  const eposta = (istek.eposta || "").trim().toLowerCase();
  const parola = (istek.parola || "").trim();
  if (!eposta || !parola) {
    return { ok: false as const, mesaj: "Kullanıcı adı (veya e-posta) ve parola zorunludur." };
  }
  const db = depoOku();
  logOracleSql(
    "SELECT OGRETMEN_ID, AD, SOYAD, EPOSTA, PAROLA_HASH, PAROLA_TUZ, BRANS, OKUL FROM EGA_OGRETMENLER WHERE LOWER(EPOSTA) = :p_eposta OR LOWER(SUBSTR(EPOSTA, 1, INSTR(EPOSTA, '@') - 1)) = :p_kullanici_adi;",
    { p_eposta: eposta, p_kullanici_adi: eposta }
  );
  const ogretmen = db.egaOgretmenler.find((o) =>
    girisKimligiEslesir(o.eposta, eposta)
  );
  if (!ogretmen) {
    const ogrenciMi = db.egaKullanicilar.some((k) =>
      girisKimligiEslesir(k.eposta, eposta)
    );
    return {
      ok: false as const,
      mesaj: ogrenciMi
        ? "Böyle bir öğretmen hesabı yok. Bu bilgi bir öğrenci hesabına ait; lütfen öğrenci girişini kullanın."
        : "Böyle bir öğretmen hesabı yok. Lütfen önce öğretmen kaydı oluşturun.",
    };
  }
  if (parolaHashle(ogretmen.parolaTuz, parola) !== ogretmen.parolaHash) {
    return { ok: false as const, mesaj: "Girdiğiniz parola hatalı." };
  }

  const zaman = simdi();
  ogretmen.sonGirisTarihi = zaman;
  const token = yeniToken("OGT-TKN");
  db.egaOgretmenOturumlar.push({
    oturumToken: token,
    ogretmenId: ogretmen.ogretmenId,
    olusturulmaTarihi: zaman,
    gecerlilikTarihi: new Date(Date.now() + OTURUM_GUN * 86400000).toISOString(),
    aktifMi: true,
  });
  logOracleSql(
    "UPDATE EGA_OGRETMENLER SET SON_GIRIS_TARIHI = SYSTIMESTAMP WHERE OGRETMEN_ID = :p_id;",
    { p_id: ogretmen.ogretmenId }
  );
  depoKaydet(db);

  return {
    ok: true as const,
    mesaj: `Öğretmen oturumu açıldı. Hoş geldiniz, ${ogretmen.ad} ${ogretmen.soyad}!`,
    ogretmen: ogretmenDto(ogretmen),
    token,
  };
}

export function ogretmenCikisYap(token: string | null | undefined) {
  const db = depoOku();
  const t = String(token || "").trim();
  const oturum = db.egaOgretmenOturumlar.find((o) => o.oturumToken === t);
  if (oturum) {
    oturum.aktifMi = false;
    logOracleSql(
      "UPDATE EGA_OGRETMEN_OTURUMLAR SET AKTIF_MI = 0 WHERE OTURUM_TOKEN = :p_token;",
      { p_token: t }
    );
    depoKaydet(db);
  }
  return { ok: true as const };
}

/* ----------------------------- sınıflar / gruplar ----------------------------- */

export function siniflariGetir(ogretmenId: string): SinifOzet[] {
  const db = depoOku();
  return db.egaSiniflar
    .filter((s) => s.ogretmenId === ogretmenId)
    .sort((a, b) => b.olusturulmaTarihi.localeCompare(a.olusturulmaTarihi))
    .map((s) => sinifOzetYap(db, s));
}

function sinifOzetYap(db: OracleRelationalStore, s: EgaSinifRow): SinifOzet {
  const uyeler = db.egaSinifOgrenciler
    .filter((u) => u.sinifId === s.sinifId)
    .map((u) => {
      const k = db.egaKullanicilar.find((x) => x.kullaniciId === u.ogrenciId);
      if (!k) return null;
      return {
        id: k.kullaniciId,
        ad: k.ad,
        soyad: k.soyad,
        eposta: k.eposta,
        foto: k.fotoClob || undefined,
        eklenmeTarihi: u.eklenmeTarihi,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .sort((a, b) => `${a.ad} ${a.soyad}`.localeCompare(`${b.ad} ${b.soyad}`, "tr"));

  return {
    id: s.sinifId,
    ad: s.ad,
    aciklama: s.aciklama || "",
    seviye: s.seviye || "",
    katilimKodu: s.katilimKodu,
    olusturulmaTarihi: s.olusturulmaTarihi,
    ogrenciSayisi: uyeler.length,
    uyeler,
  };
}

export function sinifOlustur(
  ogretmenId: string,
  istek: { ad?: string; aciklama?: string; seviye?: string }
) {
  const ad = (istek.ad || "").trim();
  if (ad.length < 2) {
    return { ok: false as const, mesaj: "Sınıf / grup adı en az 2 karakter olmalıdır." };
  }
  const db = depoOku();
  const sinif: EgaSinifRow = {
    sinifId: yeniId("SNF"),
    ogretmenId,
    ad: ad.slice(0, 80),
    aciklama: (istek.aciklama || "").trim().slice(0, 240),
    seviye: (istek.seviye || "8").trim().slice(0, 12),
    katilimKodu: kodUret(db),
    olusturulmaTarihi: simdi(),
  };
  db.egaSiniflar.push(sinif);
  logOracleSql(
    "INSERT INTO EGA_SINIFLAR (SINIF_ID, OGRETMEN_ID, AD, ACIKLAMA, SEVIYE, KATILIM_KODU, OLUSTURULMA_TARIHI) VALUES (:p_id, :p_ogretmen, :p_ad, :p_aciklama, :p_seviye, :p_kod, SYSTIMESTAMP);",
    { p_id: sinif.sinifId, p_ad: sinif.ad, p_kod: sinif.katilimKodu }
  );
  depoKaydet(db);
  return {
    ok: true as const,
    mesaj: `"${sinif.ad}" sınıfı oluşturuldu. Katılım kodu: ${sinif.katilimKodu}`,
    sinif: sinifOzetYap(db, sinif),
  };
}

export function sinifGuncelle(
  ogretmenId: string,
  istek: { id?: string; ad?: string; aciklama?: string; seviye?: string }
) {
  const db = depoOku();
  const sinif = db.egaSiniflar.find(
    (s) => s.sinifId === istek.id && s.ogretmenId === ogretmenId
  );
  if (!sinif) return { ok: false as const, mesaj: "Sınıf bulunamadı." };
  const ad = (istek.ad ?? sinif.ad).trim();
  if (ad.length < 2) {
    return { ok: false as const, mesaj: "Sınıf adı en az 2 karakter olmalıdır." };
  }
  sinif.ad = ad.slice(0, 80);
  if (istek.aciklama !== undefined) sinif.aciklama = istek.aciklama.trim().slice(0, 240);
  if (istek.seviye !== undefined) sinif.seviye = istek.seviye.trim().slice(0, 12);
  logOracleSql(
    "UPDATE EGA_SINIFLAR SET AD = :p_ad, ACIKLAMA = :p_aciklama, SEVIYE = :p_seviye WHERE SINIF_ID = :p_id AND OGRETMEN_ID = :p_ogretmen;",
    { p_id: sinif.sinifId, p_ad: sinif.ad }
  );
  depoKaydet(db);
  return { ok: true as const, mesaj: "Sınıf bilgileri güncellendi.", sinif: sinifOzetYap(db, sinif) };
}

export function sinifSil(ogretmenId: string, sinifId: string) {
  const db = depoOku();
  const sinif = db.egaSiniflar.find(
    (s) => s.sinifId === sinifId && s.ogretmenId === ogretmenId
  );
  if (!sinif) return { ok: false as const, mesaj: "Sınıf bulunamadı." };
  db.egaSiniflar = db.egaSiniflar.filter((s) => s.sinifId !== sinifId);
  db.egaSinifOgrenciler = db.egaSinifOgrenciler.filter((u) => u.sinifId !== sinifId);
  logOracleSql(
    "DELETE FROM EGA_SINIFLAR WHERE SINIF_ID = :p_id AND OGRETMEN_ID = :p_ogretmen;CASCADE EGA_SINIF_OGRENCILER",
    { p_id: sinifId }
  );
  depoKaydet(db);
  return { ok: true as const, mesaj: `"${sinif.ad}" sınıfı ve üyelikleri silindi.` };
}

export function sinifaOgrenciEkle(
  ogretmenId: string,
  istek: { sinifId?: string; eposta?: string }
) {
  const eposta = (istek.eposta || "").trim().toLowerCase();
  if (!eposta) return { ok: false as const, mesaj: "Öğrencinin e-posta adresini girin." };
  const db = depoOku();
  const sinif = db.egaSiniflar.find(
    (s) => s.sinifId === istek.sinifId && s.ogretmenId === ogretmenId
  );
  if (!sinif) return { ok: false as const, mesaj: "Sınıf bulunamadı." };
  if (db.egaOgretmenler.some((o) => o.eposta.toLowerCase() === eposta)) {
    return {
      ok: false as const,
      mesaj: "Bu e-posta bir öğretmen hesabına ait; öğretmenler sınıfa öğrenci olarak eklenemez.",
    };
  }
  const ogrenci = db.egaKullanicilar.find(
    (k) => k.eposta.toLowerCase() === eposta
  );
  if (!ogrenci) {
    return {
      ok: false as const,
      mesaj:
        "Bu e-posta adresiyle kayıtlı bir öğrenci bulunamadı. Öğrencinin önce EGA'ya kayıt olması veya sınıf katılım kodunu kullanması gerekir.",
    };
  }
  if (
    db.egaSinifOgrenciler.some(
      (u) => u.sinifId === sinif.sinifId && u.ogrenciId === ogrenci.kullaniciId
    )
  ) {
    return {
      ok: false as const,
      mesaj: `${ogrenci.ad} ${ogrenci.soyad} zaten "${sinif.ad}" sınıfında kayıtlı.`,
    };
  }
  db.egaSinifOgrenciler.push({
    sinifId: sinif.sinifId,
    ogrenciId: ogrenci.kullaniciId,
    eklenmeTarihi: simdi(),
  });
  logOracleSql(
    "INSERT INTO EGA_SINIF_OGRENCILER (SINIF_ID, OGRENCI_ID, EKLENME_TARIHI) VALUES (:p_sinif, :p_ogrenci, SYSTIMESTAMP);",
    { p_sinif: sinif.sinifId, p_ogrenci: ogrenci.kullaniciId }
  );
  depoKaydet(db);
  return {
    ok: true as const,
    mesaj: `${ogrenci.ad} ${ogrenci.soyad} "${sinif.ad}" sınıfına eklendi.`,
    sinif: sinifOzetYap(db, sinif),
  };
}

export function siniftanOgrenciCikar(
  ogretmenId: string,
  istek: { sinifId?: string; ogrenciId?: string }
) {
  const db = depoOku();
  const sinif = db.egaSiniflar.find(
    (s) => s.sinifId === istek.sinifId && s.ogretmenId === ogretmenId
  );
  if (!sinif) return { ok: false as const, mesaj: "Sınıf bulunamadı." };
  const once = db.egaSinifOgrenciler.length;
  db.egaSinifOgrenciler = db.egaSinifOgrenciler.filter(
    (u) => !(u.sinifId === sinif.sinifId && u.ogrenciId === istek.ogrenciId)
  );
  if (db.egaSinifOgrenciler.length === once) {
    return { ok: false as const, mesaj: "Öğrenci bu sınıfta bulunamadı." };
  }
  logOracleSql(
    "DELETE FROM EGA_SINIF_OGRENCILER WHERE SINIF_ID = :p_sinif AND OGRENCI_ID = :p_ogrenci;",
    { p_sinif: sinif.sinifId, p_ogrenci: istek.ogrenciId }
  );
  depoKaydet(db);
  return { ok: true as const, mesaj: "Öğrenci sınıftan çıkarıldı.", sinif: sinifOzetYap(db, sinif) };
}

export function ogrenciSinifaKatil(token: string | null | undefined, kodHam: string) {
  const kod = String(kodHam || "").trim().toUpperCase();
  if (!kod) return { ok: false as const, mesaj: "Katılım kodunu girin." };
  const db = depoOku();
  const oturum = ogrenciOturumBul(db, token);
  if (!oturum) {
    return {
      ok: false as const,
      mesaj: "Bu işlem için öğrenci girişi yapmalısınız.",
    };
  }
  const sinif = db.egaSiniflar.find((s) => s.katilimKodu === kod);
  if (!sinif) {
    return { ok: false as const, mesaj: "Bu katılım koduna ait bir sınıf bulunamadı." };
  }
  const varMi = db.egaSinifOgrenciler.some(
    (u) => u.sinifId === sinif.sinifId && u.ogrenciId === oturum.kullanici.kullaniciId
  );
  if (varMi) {
    return {
      ok: true as const,
      mesaj: `"${sinif.ad}" sınıfına zaten üyesiniz.`,
      sinifAd: sinif.ad,
    };
  }
  db.egaSinifOgrenciler.push({
    sinifId: sinif.sinifId,
    ogrenciId: oturum.kullanici.kullaniciId,
    eklenmeTarihi: simdi(),
  });
  const ogretmen = db.egaOgretmenler.find((o) => o.ogretmenId === sinif.ogretmenId);
  logOracleSql(
    "INSERT INTO EGA_SINIF_OGRENCILER (SINIF_ID, OGRENCI_ID, EKLENME_TARIHI) VALUES (:p_sinif, :p_ogrenci, SYSTIMESTAMP);",
    { p_sinif: sinif.sinifId, p_ogrenci: oturum.kullanici.kullaniciId }
  );
  depoKaydet(db);
  return {
    ok: true as const,
    mesaj: `"${sinif.ad}" sınıfına katıldınız.${
      ogretmen ? ` Öğretmen: ${ogretmen.ad} ${ogretmen.soyad}.` : ""
    }`,
    sinifAd: sinif.ad,
  };
}

/* ----------------------------- öğrenci takibi ----------------------------- */

function ogrenciOturumBul(db: OracleRelationalStore, tokenHam: string | null | undefined) {
  const token = String(tokenHam || "").trim();
  if (!token) return null;
  const oturum = db.egaOturumlar.find(
    (o) => o.oturumToken === token && o.aktifMi
  );
  if (!oturum) return null;
  if (new Date(oturum.gecerlilikTarihi).getTime() < Date.now()) return null;
  const kullanici = db.egaKullanicilar.find(
    (k) => k.kullaniciId === oturum.kullaniciId
  );
  if (!kullanici) return null;
  return { kullanici, oturum };
}

function ogretmenOgrenciIdleri(db: OracleRelationalStore, ogretmenId: string) {
  const siniflar = db.egaSiniflar.filter((s) => s.ogretmenId === ogretmenId);
  const sinifIdSet = new Set(siniflar.map((s) => s.sinifId));
  const uyeler = db.egaSinifOgrenciler.filter((u) => sinifIdSet.has(u.sinifId));
  return { siniflar, uyeler };
}

function ogrenciTakipYap(
  db: OracleRelationalStore,
  kullaniciId: string,
  ogretmenId: string,
  ogretmenSinifIdleri: Set<string>,
  ogretmenOdevIdleri: Set<string>
): OgrenciTakip | null {
  const k = db.egaKullanicilar.find((x) => x.kullaniciId === kullaniciId);
  if (!k) return null;

  const cozulenler = db.egaCozulenSorular.filter(
    (s) => s.kullaniciId === kullaniciId
  );
  let dogru = 0,
    yanlis = 0,
    bos = 0,
    sonCozum = 0;
  cozulenler.forEach((s) => {
    dogru += s.dogruAdet;
    yanlis += s.yanlisAdet;
    bos += s.bosAdet;
    if (s.sonCozumUnix > sonCozum) sonCozum = s.sonCozumUnix;
  });
  const cozulenSoru = dogru + yanlis + bos;
  const net = Math.round((dogru - yanlis / 3) * 100) / 100;

  const denemeler = db.egaDenemeSonuclari
    .filter((d) => d.kullaniciId === kullaniciId)
    .sort((a, b) => b.cozulmeTarihi.localeCompare(a.cozulmeTarihi));
  const enIyiPuan = denemeler.reduce((m, d) => Math.max(m, d.lgsPuani), 0);

  const atamalar = db.egaOdevAtamalari.filter(
    (a) => a.ogrenciId === kullaniciId && ogretmenOdevIdleri.has(a.odevId)
  );
  const tamamlanan = atamalar.filter((a) => a.durum === "tamamlandi");

  const siniflar = db.egaSinifOgrenciler
    .filter(
      (u) =>
        u.ogrenciId === kullaniciId && ogretmenSinifIdleri.has(u.sinifId)
    )
    .map((u) => {
      const s = db.egaSiniflar.find((x) => x.sinifId === u.sinifId);
      return s ? { id: s.sinifId, ad: s.ad } : null;
    })
    .filter((x): x is { id: string; ad: string } => Boolean(x));

  const aktiviteAdaylari: string[] = [];
  if (sonCozum > 0) aktiviteAdaylari.push(new Date(sonCozum).toISOString());
  if (denemeler[0]) aktiviteAdaylari.push(denemeler[0].cozulmeTarihi);
  if (tamamlanan[0]?.gonderimTarihi) aktiviteAdaylari.push(tamamlanan[0].gonderimTarihi!);
  const sonAktivite =
    aktiviteAdaylari.filter((t) => !Number.isNaN(new Date(t).getTime())).sort().pop() ||
    null;

  return {
    id: k.kullaniciId,
    ad: k.ad,
    soyad: k.soyad,
    eposta: k.eposta,
    foto: k.fotoClob || undefined,
    kayitTarihi: k.kayitTarihi,
    sonGirisTarihi: k.sonGirisTarihi,
    aktifGun: k.aktifGun || null,
    seri: k.seriUzunluk || 0,
    cozulenSoru,
    dogru,
    yanlis,
    bos,
    net,
    basariYuzde: cozulenSoru ? Math.round((dogru / cozulenSoru) * 100) : 0,
    denemeSayisi: denemeler.length,
    enIyiPuan: Math.round(enIyiPuan * 100) / 100,
    sonDenemePuani: denemeler[0] ? Math.round(denemeler[0].lgsPuani * 100) / 100 : null,
    atananOdev: atamalar.length,
    tamamlananOdev: tamamlanan.length,
    sonAktivite,
    siniflar,
    sinifIdleri: siniflar.map((s) => s.id),
  };
}

export function ogrencileriGetir(
  ogretmenId: string,
  filtre?: { sinifId?: string; q?: string }
): OgrenciTakip[] {
  const db = depoOku();
  const { siniflar, uyeler } = ogretmenOgrenciIdleri(db, ogretmenId);
  const ogretmenSinifIdleri = new Set(siniflar.map((s) => s.sinifId));
  const ogretmenOdevIdleri = new Set(
    db.egaOdevler.filter((d) => d.ogretmenId === ogretmenId).map((d) => d.odevId)
  );

  const idSet = new Set<string>();
  uyeler.forEach((u) => {
    if (!filtre?.sinifId || u.sinifId === filtre.sinifId) idSet.add(u.ogrenciId);
  });

  const q = (filtre?.q || "").trim().toLocaleLowerCase("tr-TR");
  const liste = Array.from(idSet)
    .map((id) =>
      ogrenciTakipYap(db, id, ogretmenId, ogretmenSinifIdleri, ogretmenOdevIdleri)
    )
    .filter((x): x is OgrenciTakip => Boolean(x))
    .filter((o) => {
      if (!q) return true;
      return `${o.ad} ${o.soyad} ${o.eposta}`.toLocaleLowerCase("tr-TR").includes(q);
    });

  liste.sort((a, b) => (b.sonAktivite || "").localeCompare(a.sonAktivite || "") || a.ad.localeCompare(b.ad, "tr"));
  return liste;
}

export function ogrenciDetayGetir(ogretmenId: string, ogrenciId: string) {
  const db = depoOku();
  const { siniflar } = ogretmenOgrenciIdleri(db, ogretmenId);
  const ogretmenSinifIdleri = new Set(siniflar.map((s) => s.sinifId));
  const ogretmenOdevleri = db.egaOdevler.filter((d) => d.ogretmenId === ogretmenId);
  const ogretmenOdevIdleri = new Set(ogretmenOdevleri.map((d) => d.odevId));

  const ozet = ogrenciTakipYap(
    db,
    ogrenciId,
    ogretmenId,
    ogretmenSinifIdleri,
    ogretmenOdevIdleri
  );
  if (!ozet) return null;

  // Öğrenci bu öğretmenin sınıflarında mı?
  if (!ozet.sinifIdleri.some((id) => ogretmenSinifIdleri.has(id))) {
    return null;
  }

  const denemeler = db.egaDenemeSonuclari
    .filter((d) => d.kullaniciId === ogrenciId)
    .sort((a, b) => b.cozulmeTarihi.localeCompare(a.cozulmeTarihi))
    .slice(0, 8)
    .map((d) => ({
      ad: d.denemeAd,
      tur: d.denemeTur,
      dogru: d.dogruSayisi,
      yanlis: d.yanlisSayisi,
      bos: d.bosSayisi,
      net: d.netSayisi,
      puan: d.lgsPuani,
      tarih: d.cozulmeTarihi,
    }));

  const odevler = db.egaOdevAtamalari
    .filter((a) => a.ogrenciId === ogrenciId && ogretmenOdevIdleri.has(a.odevId))
    .map((a) => {
      const d = ogretmenOdevleri.find((x) => x.odevId === a.odevId)!;
      return {
        atamaId: a.atamaId,
        baslik: d.baslik,
        tur: d.tur,
        durum: a.durum,
        puan: a.puan ?? null,
        dogru: a.dogru ?? null,
        yanlis: a.yanlis ?? null,
        bos: a.bos ?? null,
        atamaTarihi: a.atamaTarihi,
        gonderimTarihi: a.gonderimTarihi || null,
      };
    })
    .sort((a, b) => b.atamaTarihi.localeCompare(a.atamaTarihi));

  return { ozet, denemeler, odevler };
}

/* ----------------------------- ödevler ----------------------------- */

function odevOzetYap(db: OracleRelationalStore, d: EgaOdevRow): OdevOzet {
  let soruSayisi = 0;
  try {
    const s = JSON.parse(d.sorularJson);
    if (Array.isArray(s)) soruSayisi = s.length;
  } catch {
    soruSayisi = 0;
  }
  const atamalar = db.egaOdevAtamalari.filter((a) => a.odevId === d.odevId);
  return {
    id: d.odevId,
    baslik: d.baslik,
    aciklama: d.aciklama || "",
    tur: (ODEV_TURLERI[d.tur as OdevTuru] ? d.tur : "odev") as OdevTuru,
    ders: d.ders || "",
    sureDk: d.sureDk || 0,
    sinifSeviyesi: d.sinifSeviyesi || "",
    soruSayisi,
    durum: d.durum as OdevDurumu,
    olusturulmaTarihi: d.olusturulmaTarihi,
    guncellenmeTarihi: d.guncellenmeTarihi,
    atamaSayisi: atamalar.length,
    tamamlayanSayisi: atamalar.filter((a) => a.durum === "tamamlandi").length,
    sinifIdleri: Array.from(
      new Set(atamalar.map((a) => a.sinifId).filter((x): x is string => Boolean(x)))
    ),
  };
}

export function odevleriGetir(ogretmenId: string): OdevOzet[] {
  const db = depoOku();
  return db.egaOdevler
    .filter((d) => d.ogretmenId === ogretmenId)
    .sort((a, b) => b.guncellenmeTarihi.localeCompare(a.guncellenmeTarihi))
    .map((d) => odevOzetYap(db, d));
}

export function odevGetir(ogretmenId: string, odevId: string) {
  const db = depoOku();
  const d = db.egaOdevler.find(
    (x) => x.odevId === odevId && x.ogretmenId === ogretmenId
  );
  if (!d) return null;
  let sorular: OdevSoru[] = [];
  try {
    const parsed = JSON.parse(d.sorularJson);
    if (Array.isArray(parsed)) sorular = parsed as OdevSoru[];
  } catch {
    sorular = [];
  }
  return {
    id: d.odevId,
    baslik: d.baslik,
    aciklama: d.aciklama || "",
    tur: d.tur as OdevTuru,
    ders: d.ders || "",
    sureDk: d.sureDk || 0,
    sinifSeviyesi: d.sinifSeviyesi || "",
    durum: d.durum as OdevDurumu,
    sorular,
    atamaSayisi: db.egaOdevAtamalari.filter((a) => a.odevId === d.odevId).length,
  };
}

function soruTemizle(soru: OdevSoru): OdevSoru {
  const temel: OdevSoru = {
    id: String(soru.id || "").trim() || "s-" + crypto.randomBytes(4).toString("hex"),
    tip: soru.tip,
    metinHtml: temizleHtml(soru.metinHtml),
    puan: Math.min(100, Math.max(1, Number(soru.puan) || 10)),
  };
  const gorsel = guvenliGorselUrl(soru.gorselUrl);
  if (gorsel) temel.gorselUrl = gorsel;
  const aciklama = temizleHtml(soru.aciklamaHtml);
  if (aciklama) temel.aciklamaHtml = aciklama;

  if (soru.tip === "coktan_secmeli") {
    const secenekler = (soru.secenekler || [])
      .map((s) => ({
        id: String(s.id || "").trim() || "o-" + crypto.randomBytes(3).toString("hex"),
        metin: temizleHtml(s.metin).slice(0, 2000),
      }))
      .filter((s) => htmlDuzMetin(s.metin).length > 0)
      .slice(0, 5);
    temel.secenekler = secenekler;
    temel.dogru = secenekler.some((s) => s.id === soru.dogru)
      ? soru.dogru
      : secenekler[0]?.id;
  } else if (soru.tip === "dogru_yanlis") {
    temel.dogru = soru.dogru === "Y" ? "Y" : "D";
  } else if (soru.tip === "bosluk_doldurma") {
    temel.bosluklar = (soru.bosluklar || [])
      .map((b) => ({
        id: String(b.id || "").trim() || "b-" + crypto.randomBytes(3).toString("hex"),
        cevaplar: kabulListesi(b.cevaplar).length
          ? String(b.cevaplar || "").trim().slice(0, 400)
          : "",
      }))
      .slice(0, 12);
  } else if (soru.tip === "eslestirme") {
    temel.ciftler = (soru.ciftler || [])
      .map((c) => ({
        id: String(c.id || "").trim() || "e-" + crypto.randomBytes(3).toString("hex"),
        sol: String(c.sol || "").trim().slice(0, 300),
        sag: String(c.sag || "").trim().slice(0, 300),
      }))
      .slice(0, 12);
  } else if (soru.tip === "kisa_cevap") {
    temel.kisaCevaplar = String(soru.kisaCevaplar || "").trim().slice(0, 600);
  }
  return temel;
}

export function odevKaydet(ogretmenId: string, istek: OdevKayit) {
  const baslik = (istek.baslik || "").trim();
  if (baslik.length < 2) {
    return { ok: false as const, mesaj: "Ödev / sınav başlığı en az 2 karakter olmalıdır." };
  }
  const tur: OdevTuru = ODEV_TURLERI[istek.tur] ? istek.tur : "odev";
  const ders = DERS_LISTESI.includes(istek.ders || "") ? istek.ders! : (istek.ders || "").trim().slice(0, 60);
  const sureDk = Math.min(600, Math.max(0, Math.round(Number(istek.sureDk) || 0)));
  const sinifSeviyesi = (istek.sinifSeviyesi || "").trim().slice(0, 20);
  const aciklama = (istek.aciklama || "").trim().slice(0, 1000);

  const hamSorular = Array.isArray(istek.sorular) ? istek.sorular : [];
  if (hamSorular.length === 0) {
    return { ok: false as const, mesaj: "En az 1 soru eklemelisiniz." };
  }
  if (hamSorular.length > 100) {
    return { ok: false as const, mesaj: "Bir ödevde en fazla 100 soru olabilir." };
  }

  const hatalar: string[] = [];
  const sorular: OdevSoru[] = [];
  hamSorular.forEach((s, i) => {
    const hata = soruDogrula(s, i + 1);
    if (hata) hatalar.push(hata);
    else sorular.push(soruTemizle(s));
  });
  if (hatalar.length) {
    return { ok: false as const, mesaj: hatalar.slice(0, 4).join(" "), hatalar };
  }

  // Soru id'leri benzersiz olsun
  const gorulen = new Set<string>();
  sorular.forEach((s, i) => {
    if (gorulen.has(s.id)) s.id = `s${i + 1}-${crypto.randomBytes(3).toString("hex")}`;
    gorulen.add(s.id);
  });

  const db = depoOku();
  const zaman = simdi();
  const mevcut = istek.id
    ? db.egaOdevler.find(
        (d) => d.odevId === istek.id && d.ogretmenId === ogretmenId
      )
    : undefined;

  if (istek.id && !mevcut) {
    return { ok: false as const, mesaj: "Düzenlenecek ödev bulunamadı." };
  }

  let kayit: EgaOdevRow;
  if (mevcut) {
    mevcut.baslik = baslik.slice(0, 140);
    mevcut.aciklama = aciklama;
    mevcut.tur = tur;
    mevcut.ders = ders;
    mevcut.sureDk = sureDk;
    mevcut.sinifSeviyesi = sinifSeviyesi;
    mevcut.sorularJson = JSON.stringify(sorular);
    mevcut.guncellenmeTarihi = zaman;
    kayit = mevcut;
    logOracleSql(
      "UPDATE EGA_ODEVLER SET BASLIK = :p_baslik, TUR = :p_tur, DERS = :p_ders, SURE_DK = :p_sure, SORULAR_JSON = :p_sorular, GUNCELLENME_TARIHI = SYSTIMESTAMP WHERE ODEV_ID = :p_id AND OGRETMEN_ID = :p_ogretmen;",
      { p_id: kayit.odevId, p_baslik: kayit.baslik, p_tur: tur }
    );
  } else {
    kayit = {
      odevId: yeniId("ODV"),
      ogretmenId,
      baslik: baslik.slice(0, 140),
      aciklama,
      tur,
      ders,
      sureDk,
      sinifSeviyesi,
      sorularJson: JSON.stringify(sorular),
      durum: "taslak",
      olusturulmaTarihi: zaman,
      guncellenmeTarihi: zaman,
    };
    db.egaOdevler.push(kayit);
    logOracleSql(
      "INSERT INTO EGA_ODEVLER (ODEV_ID, OGRETMEN_ID, BASLIK, ACIKLAMA, TUR, DERS, SURE_DK, SINIF_SEVIYESI, SORULAR_JSON, DURUM, OLUSTURULMA_TARIHI, GUNCELLENME_TARIHI) VALUES (:p_id, :p_ogretmen, :p_baslik, :p_aciklama, :p_tur, :p_ders, :p_sure, :p_seviye, :p_sorular, 'taslak', SYSTIMESTAMP, SYSTIMESTAMP);",
      { p_id: kayit.odevId, p_baslik: kayit.baslik, p_tur: tur }
    );
  }
  depoKaydet(db);

  return {
    ok: true as const,
    mesaj: mevcut
      ? "Ödev / sınav güncellendi."
      : `"${kayit.baslik}" taslak olarak kaydedildi. Şimdi sınıf veya öğrenci seçerek atayabilirsiniz.`,
    odev: odevOzetYap(db, kayit),
  };
}

export function odevDurumGuncelle(
  ogretmenId: string,
  istek: { id?: string; durum?: string }
) {
  const durum = istek.durum as OdevDurumu;
  if (!ODEV_DURUMLARI[durum]) {
    return { ok: false as const, mesaj: "Geçersiz durum." };
  }
  const db = depoOku();
  const d = db.egaOdevler.find(
    (x) => x.odevId === istek.id && x.ogretmenId === ogretmenId
  );
  if (!d) return { ok: false as const, mesaj: "Ödev bulunamadı." };
  if (durum === "yayinda" && !db.egaOdevAtamalari.some((a) => a.odevId === d.odevId)) {
    return {
      ok: false as const,
      mesaj: "Yayınlamak için önce ödevi en az bir sınıfa veya öğrenciye atamalısınız.",
    };
  }
  d.durum = durum;
  d.guncellenmeTarihi = simdi();
  logOracleSql(
    "UPDATE EGA_ODEVLER SET DURUM = :p_durum, GUNCELLENME_TARIHI = SYSTIMESTAMP WHERE ODEV_ID = :p_id;",
    { p_id: d.odevId, p_durum: durum }
  );
  depoKaydet(db);
  return {
    ok: true as const,
    mesaj:
      durum === "yayinda"
        ? "Ödev yayınlandı; atanan öğrenciler artık görebilir."
        : durum === "arsiv"
          ? "Ödev arşivlendi; öğrencilerin listesinden kalktı."
          : "Ödev taslağa alındı.",
    odev: odevOzetYap(db, d),
  };
}

export function odevSil(ogretmenId: string, odevId: string) {
  const db = depoOku();
  const d = db.egaOdevler.find(
    (x) => x.odevId === odevId && x.ogretmenId === ogretmenId
  );
  if (!d) return { ok: false as const, mesaj: "Ödev bulunamadı." };
  db.egaOdevler = db.egaOdevler.filter((x) => x.odevId !== odevId);
  db.egaOdevAtamalari = db.egaOdevAtamalari.filter((a) => a.odevId !== odevId);
  logOracleSql(
    "DELETE FROM EGA_ODEVLER WHERE ODEV_ID = :p_id AND OGRETMEN_ID = :p_ogretmen;CASCADE EGA_ODEV_ATAMALARI",
    { p_id: odevId }
  );
  depoKaydet(db);
  return { ok: true as const, mesaj: `"${d.baslik}" ve ilgili atamalar silindi.` };
}

export function odevAta(
  ogretmenId: string,
  istek: { odevId?: string; sinifIdler?: string[]; ogrenciIdler?: string[] }
) {
  const db = depoOku();
  const odev = db.egaOdevler.find(
    (d) => d.odevId === istek.odevId && d.ogretmenId === ogretmenId
  );
  if (!odev) return { ok: false as const, mesaj: "Ödev bulunamadı." };
  if (odev.durum === "arsiv") {
    return { ok: false as const, mesaj: "Arşivdeki ödev atanamaz; önce taslağa alın." };
  }

  const ogretmenSiniflari = db.egaSiniflar.filter((s) => s.ogretmenId === ogretmenId);
  const gecerliSinifIdler = new Set(ogretmenSiniflari.map((s) => s.sinifId));
  const secilenSiniflar = (istek.sinifIdler || []).filter((id) => gecerliSinifIdler.has(id));

  // Hedef öğrenciler: { ogrenciId -> sinifId | null }
  const hedefler = new Map<string, string | null>();
  secilenSiniflar.forEach((sinifId) => {
    db.egaSinifOgrenciler
      .filter((u) => u.sinifId === sinifId)
      .forEach((u) => {
        if (!hedefler.has(u.ogrenciId)) hedefler.set(u.ogrenciId, sinifId);
      });
  });
  (istek.ogrenciIdler || []).forEach((oid) => {
    if (hedefler.has(oid)) return;
    if (db.egaKullanicilar.some((k) => k.kullaniciId === oid)) {
      hedefler.set(oid, null);
    }
  });

  if (hedefler.size === 0) {
    return {
      ok: false as const,
      mesaj: "Atama yapmak için en az bir sınıf veya öğrenci seçmelisiniz.",
    };
  }

  const mevcutAtamalar = db.egaOdevAtamalari.filter((a) => a.odevId === odev.odevId);
  const mevcutHarita = new Map(mevcutAtamalar.map((a) => [a.ogrenciId, a]));
  const yeniAtamalar: EgaOdevAtamaRow[] = [];
  let eklenen = 0,
    korunan = 0;

  hedefler.forEach((sinifId, ogrenciId) => {
    const mevcut = mevcutHarita.get(ogrenciId);
    if (mevcut) {
      if (sinifId && !mevcut.sinifId) mevcut.sinifId = sinifId;
      else if (sinifId) mevcut.sinifId = sinifId;
      yeniAtamalar.push(mevcut);
      korunan++;
    } else {
      yeniAtamalar.push({
        atamaId: yeniId("ATA"),
        odevId: odev.odevId,
        ogrenciId,
        sinifId,
        atamaTarihi: simdi(),
        durum: "atanmis",
        gonderimTarihi: null,
        cevaplarJson: null,
        dogru: null,
        yanlis: null,
        bos: null,
        puan: null,
      });
      eklenen++;
    }
  });

  // Bu ödeve ait olmayan diğer ödevlerin atamaları korunur
  db.egaOdevAtamalari = [
    ...db.egaOdevAtamalari.filter((a) => a.odevId !== odev.odevId),
    ...yeniAtamalar,
  ];
  odev.durum = "yayinda";
  odev.guncellenmeTarihi = simdi();

  logOracleSql(
    "BEGIN PKG_EGA_LGS.SP_ODEV_ATA(:p_odev, :p_ogretmen, :p_siniflar, :p_ogrenciler); END;",
    { p_odev: odev.odevId, sinifSayisi: secilenSiniflar.length, ogrenciSayisi: hedefler.size }
  );
  depoKaydet(db);

  return {
    ok: true as const,
    mesaj: `"${odev.baslik}" yayınlandı: ${hedefler.size} öğrenciye atandı (${eklenen} yeni, ${korunan} mevcut).`,
    atamaSayisi: hedefler.size,
    odev: odevOzetYap(db, odev),
  };
}

export function odevSonuclari(ogretmenId: string, odevId: string): OdevSonucSatiri[] | null {
  const db = depoOku();
  const odev = db.egaOdevler.find(
    (d) => d.odevId === odevId && d.ogretmenId === ogretmenId
  );
  if (!odev) return null;
  const satirlar: OdevSonucSatiri[] = [];
  db.egaOdevAtamalari
    .filter((a) => a.odevId === odevId)
    .forEach((a) => {
      const k = db.egaKullanicilar.find((x) => x.kullaniciId === a.ogrenciId);
      if (!k) return;
      const sinif = a.sinifId
        ? db.egaSiniflar.find((s) => s.sinifId === a.sinifId)
        : undefined;
      satirlar.push({
        atamaId: a.atamaId,
        ogrenciId: k.kullaniciId,
        ad: k.ad,
        soyad: k.soyad,
        eposta: k.eposta,
        sinifAd: sinif?.ad || "Bireysel",
        durum: a.durum === "tamamlandi" ? "tamamlandi" : "atanmis",
        atamaTarihi: a.atamaTarihi,
        gonderimTarihi: a.gonderimTarihi || undefined,
        dogru: a.dogru ?? undefined,
        yanlis: a.yanlis ?? undefined,
        bos: a.bos ?? undefined,
        puan: a.puan ?? undefined,
      });
    });
  satirlar.sort((a, b) => {
    if (a.durum !== b.durum) return a.durum === "tamamlandi" ? -1 : 1;
    return `${a.ad} ${a.soyad}`.localeCompare(`${b.ad} ${b.soyad}`, "tr");
  });
  return satirlar;
}

/* ----------------------------- öğretmen özeti ----------------------------- */

export function ogretmenOzet(ogretmenId: string) {
  const db = depoOku();
  const { siniflar, uyeler } = ogretmenOgrenciIdleri(db, ogretmenId);
  const ogrenciIdSet = new Set(uyeler.map((u) => u.ogrenciId));
  const odevler = db.egaOdevler.filter((d) => d.ogretmenId === ogretmenId);
  const odevIdSet = new Set(odevler.map((d) => d.odevId));
  const atamalar = db.egaOdevAtamalari.filter((a) => odevIdSet.has(a.odevId));
  const tamamlanan = atamalar.filter((a) => a.durum === "tamamlandi");
  const ogretmenSinifIdleri = new Set(siniflar.map((s) => s.sinifId));

  const sonGonderimler = tamamlanan
    .slice()
    .sort((a, b) => (b.gonderimTarihi || "").localeCompare(a.gonderimTarihi || ""))
    .slice(0, 7)
    .map((a) => {
      const k = db.egaKullanicilar.find((x) => x.kullaniciId === a.ogrenciId);
      const d = odevler.find((x) => x.odevId === a.odevId);
      return {
        atamaId: a.atamaId,
        ogrenciAd: k ? `${k.ad} ${k.soyad}`.trim() : "Öğrenci",
        odevBaslik: d?.baslik || "Ödev",
        odevTur: d?.tur || "odev",
        puan: a.puan ?? 0,
        dogru: a.dogru ?? 0,
        yanlis: a.yanlis ?? 0,
        bos: a.bos ?? 0,
        tarih: a.gonderimTarihi || a.atamaTarihi,
      };
    });

  const ogrenciler = Array.from(ogrenciIdSet)
    .map((id) =>
      ogrenciTakipYap(db, id, ogretmenId, ogretmenSinifIdleri, odevIdSet)
    )
    .filter((x): x is OgrenciTakip => Boolean(x));

  const enIyiOgrenciler = ogrenciler
    .slice()
    .sort((a, b) => b.dogru - a.dogru || b.net - a.net)
    .slice(0, 5)
    .map((o) => ({
      id: o.id,
      ad: o.ad,
      soyad: o.soyad,
      foto: o.foto,
      cozulenSoru: o.cozulenSoru,
      dogru: o.dogru,
      net: o.net,
      basariYuzde: o.basariYuzde,
      tamamlananOdev: o.tamamlananOdev,
    }));

  return {
    ogretmenSayilari: {
      ogrenciSayisi: ogrenciIdSet.size,
      sinifSayisi: siniflar.length,
      odevSayisi: odevler.length,
      yayindaSayisi: odevler.filter((d) => d.durum === "yayinda").length,
      atamaSayisi: atamalar.length,
      tamamlananSayisi: tamamlanan.length,
      tamamlanmaYuzde: atamalar.length
        ? Math.round((tamamlanan.length / atamalar.length) * 100)
        : 0,
    },
    siniflar: siniflar.map((s) => sinifOzetYap(db, s)),
    sonGonderimler,
    enIyiOgrenciler,
  };
}

/* ----------------------------- öğrenci tarafı ----------------------------- */

function incelemeOlustur(
  sorular: OdevSoru[],
  cevaplar: Record<string, unknown>
): { inceleme: OdevIncelemeSatiri[]; dogru: number; yanlis: number; bos: number } {
  let dogru = 0,
    yanlis = 0,
    bos = 0;
  const inceleme: OdevIncelemeSatiri[] = sorular.map((soru) => {
    const cevap = cevaplar[soru.id];
    const bosMu = cevapBosMu(soru, cevap);
    const dogruMu = !bosMu && cevapDerecelendir(soru, cevap);
    if (bosMu) bos++;
    else if (dogruMu) dogru++;
    else yanlis++;
    const gorunum: SoruGorunum = {
      id: soru.id,
      tip: soru.tip,
      metinHtml: temizleHtml(soru.metinHtml),
      gorselUrl: guvenliGorselUrl(soru.gorselUrl),
      puan: Number(soru.puan) > 0 ? Number(soru.puan) : 10,
      secenekler: (soru.secenekler || []).map((s) => ({
        id: s.id,
        metin: temizleHtml(s.metin),
      })),
      dogru: soru.dogru,
      bosluklar: soru.bosluklar,
      ciftler: soru.ciftler,
      kisaCevaplar: soru.kisaCevaplar,
      aciklamaHtml: temizleHtml(soru.aciklamaHtml || ""),
    };
    return {
      soru: gorunum,
      cevap: cevap ?? null,
      dogruMu,
      bosMu,
      dogruCevap: dogruCevapMetni(soru),
    };
  });
  return { inceleme, dogru, yanlis, bos };
}

export function ogrenciOdevleri(
  token: string | null | undefined
): { ok: true; atamalar: OgrenciOdevKaydi[] } | { ok: false; mesaj: string } {
  const db = depoOku();
  const oturum = ogrenciOturumBul(db, token);
  if (!oturum) {
    return {
      ok: false,
      mesaj: "Ödevlerinizi görmek için öğrenci hesabınızla giriş yapmalısınız.",
    };
  }
  const kid = oturum.kullanici.kullaniciId;
  const atamalar = db.egaOdevAtamalari.filter((a) => a.ogrenciId === kid);
  const liste: OgrenciOdevKaydi[] = [];

  atamalar.forEach((a) => {
    const odev = db.egaOdevler.find((d) => d.odevId === a.odevId);
    if (!odev || odev.durum !== "yayinda") return;
    const ogretmen = db.egaOgretmenler.find((o) => o.ogretmenId === odev.ogretmenId);
    const sinif = a.sinifId
      ? db.egaSiniflar.find((s) => s.sinifId === a.sinifId)
      : undefined;
    let sorular: OdevSoru[] = [];
    try {
      const parsed = JSON.parse(odev.sorularJson);
      if (Array.isArray(parsed)) sorular = parsed as OdevSoru[];
    } catch {
      sorular = [];
    }
    const kayit: OgrenciOdevKaydi = {
      atamaId: a.atamaId,
      odevId: odev.odevId,
      baslik: odev.baslik,
      aciklama: odev.aciklama || "",
      tur: odev.tur as OdevTuru,
      ders: odev.ders || "",
      sureDk: odev.sureDk || 0,
      ogretmenAd: ogretmen ? `${ogretmen.ad} ${ogretmen.soyad}`.trim() : "Öğretmen",
      sinifAd: sinif?.ad || "",
      soruSayisi: sorular.length,
      durum: a.durum === "tamamlandi" ? "tamamlandi" : "atanmis",
      atamaTarihi: a.atamaTarihi,
      gonderimTarihi: a.gonderimTarihi || undefined,
      dogru: a.dogru ?? undefined,
      yanlis: a.yanlis ?? undefined,
      bos: a.bos ?? undefined,
      puan: a.puan ?? undefined,
    };
    // Bekleyen ödevlerde sorular cevap anahtarı olmadan gönderilir
    if (kayit.durum === "atanmis") {
      kayit.sorular = sorular.map((s) => ogrenciSorusuYap(s));
    } else {
      // Tamamlanan ödevde öğrenci kendi cevabı ve doğru cevapla inceleyebilir
      let cevaplar: Record<string, unknown> = {};
      try {
        const parsed = a.cevaplarJson ? JSON.parse(a.cevaplarJson) : {};
        if (parsed && typeof parsed === "object") {
          cevaplar = parsed as Record<string, unknown>;
        }
      } catch {
        cevaplar = {};
      }
      kayit.inceleme = incelemeOlustur(sorular, cevaplar).inceleme;
    }
    liste.push(kayit);
  });

  liste.sort((a, b) => {
    if (a.durum !== b.durum) return a.durum === "atanmis" ? -1 : 1;
    return b.atamaTarihi.localeCompare(a.atamaTarihi);
  });

  return { ok: true, atamalar: liste };
}

export function ogrenciOdevGonder(
  token: string | null | undefined,
  istek: { atamaId?: string; cevaplar?: Record<string, unknown> }
) {
  const db = depoOku();
  const oturum = ogrenciOturumBul(db, token);
  if (!oturum) {
    return { ok: false as const, mesaj: "Ödev göndermek için öğrenci girişi yapmalısınız." };
  }
  const kid = oturum.kullanici.kullaniciId;
  const atama = db.egaOdevAtamalari.find(
    (a) => a.atamaId === istek.atamaId && a.ogrenciId === kid
  );
  if (!atama) {
    return { ok: false as const, mesaj: "Ödev bulunamadı veya size atanmamış." };
  }
  if (atama.durum === "tamamlandi") {
    return { ok: false as const, mesaj: "Bu ödevi zaten tamamladınız; yeniden gönderilemez." };
  }
  const odev = db.egaOdevler.find((d) => d.odevId === atama.odevId);
  if (!odev || odev.durum !== "yayinda") {
    return { ok: false as const, mesaj: "Bu ödev şu anda yayında değil." };
  }

  let sorular: OdevSoru[] = [];
  try {
    const parsed = JSON.parse(odev.sorularJson);
    if (Array.isArray(parsed)) sorular = parsed as OdevSoru[];
  } catch {
    sorular = [];
  }
  if (!sorular.length) {
    return { ok: false as const, mesaj: "Bu ödevde soru bulunmuyor." };
  }

  const cevaplar = istek.cevaplar && typeof istek.cevaplar === "object" ? istek.cevaplar : {};
  const { inceleme, dogru, yanlis, bos } = incelemeOlustur(sorular, cevaplar);

  const toplam = sorular.length;
  const puan = Math.round((dogru / toplam) * 100);
  const zaman = simdi();
  atama.durum = "tamamlandi";
  atama.gonderimTarihi = zaman;
  atama.cevaplarJson = JSON.stringify(cevaplar);
  atama.dogru = dogru;
  atama.yanlis = yanlis;
  atama.bos = bos;
  atama.puan = puan;

  // Öğretmen panelindeki öğrenci takibi için: ödev/sınav gönderimindeki her
  // soru çözülen sorular tablosuna işlenir ve günlük aktiviteye eklenir.
  // Anahtar "odev:<odevId>:<soruId>" biçimindedir; böylece normal soru
  // bankası istatistikleriyle çakışmaz.
  const cozumUnix = Math.floor(Date.parse(zaman) / 1000) || Math.floor(Date.now() / 1000);
  const gunStr = zaman.slice(0, 10);
  inceleme.forEach((satir) => {
    db.egaCozulenSorular.push({
      kullaniciId: kid,
      soruId: `odev:${odev.odevId}:${satir.soru.id}`.slice(0, 160),
      dogruAdet: satir.dogruMu ? 1 : 0,
      yanlisAdet: !satir.bosMu && !satir.dogruMu ? 1 : 0,
      bosAdet: satir.bosMu ? 1 : 0,
      sonCozumUnix: cozumUnix,
    });
  });
  const gunluk = db.egaGunlukAktivite.find(
    (g) => g.kullaniciId === kid && g.tarihStr === gunStr
  );
  if (gunluk) {
    gunluk.cozulenSoru += toplam;
    gunluk.dogruSayisi += dogru;
    gunluk.yanlisSayisi += yanlis;
  } else {
    db.egaGunlukAktivite.push({
      kullaniciId: kid,
      tarihStr: gunStr,
      cozulenSoru: toplam,
      dogruSayisi: dogru,
      yanlisSayisi: yanlis,
    });
  }

  logOracleSql(
    "UPDATE EGA_ODEV_ATAMALARI SET DURUM = 'tamamlandi', GONDERIM_TARIHI = SYSTIMESTAMP, DOGRU = :p_dogru, YANLIS = :p_yanlis, BOS = :p_bos, PUAN = :p_puan, CEVAPLAR_JSON = :p_cevap WHERE ATAMA_ID = :p_atama;",
    { p_atama: atama.atamaId, p_dogru: dogru, p_yanlis: yanlis, p_bos: bos, p_puan: puan }
  );
  logOracleSql(
    "INSERT INTO EGA_COZULEN_SORULAR (KULLANICI_ID, SORU_ID, DOGRU_ADET, YANLIS_ADET, BOS_ADET, SON_COZUM_UNIX) VALUES (:p_kid, :p_soru, :p_dogru, :p_yanlis, :p_bos, :p_unix);",
    { p_kid: kid, p_soru: `odev:${odev.odevId}`, p_dogru: dogru, p_yanlis: yanlis, p_bos: bos, p_unix: cozumUnix }
  );
  depoKaydet(db);

  return {
    ok: true as const,
    mesaj: `Ödev gönderildi: ${dogru} doğru, ${yanlis} yanlış, ${bos} boş. Puan: ${puan}`,
    sonuc: {
      atamaId: atama.atamaId,
      baslik: odev.baslik,
      toplam,
      dogru,
      yanlis,
      bos,
      puan,
      gonderimTarihi: zaman,
      inceleme,
    },
  };
}
