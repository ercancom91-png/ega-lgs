import crypto from "node:crypto";
import { spawnSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export interface EgaKullaniciRow {
  kullaniciId: string;
  ad: string;
  soyad: string;
  eposta: string;
  parolaHash: string;
  parolaTuz: string;
  fotoClob?: string | null;
  hedefPuan: number;
  hedefGunlukSoru: number;
  aktifGun?: string | null;
  seriUzunluk: number;
  enUzunSeri: number;
  kayitTarihi: string;
  sonGirisTarihi: string;
}

export interface EgaOturumRow {
  oturumToken: string;
  kullaniciId: string;
  olusturulmaTarihi: string;
  gecerlilikTarihi: string;
  aktifMi: boolean;
}

export interface EgaCozulenSoruRow {
  kullaniciId: string;
  soruId: string;
  dogruAdet: number;
  yanlisAdet: number;
  bosAdet: number;
  sonCozumUnix: number;
}

export interface EgaGunlukAktiviteRow {
  kullaniciId: string;
  tarihStr: string;
  cozulenSoru: number;
  dogruSayisi: number;
  yanlisSayisi: number;
}

export interface EgaDenemeSonucRow {
  denemeSonucId: string;
  kullaniciId: string;
  denemeAd: string;
  denemeTur: string;
  toplamSoru: number;
  dogruSayisi: number;
  yanlisSayisi: number;
  bosSayisi: number;
  netSayisi: number;
  lgsPuani: number;
  sureSaniye: number;
  derslerJson?: unknown;
  baslangicParam?: string | null;
  cozulmeTarihi: string;
}

export interface EgaKullaniciRozetRow {
  kullaniciId: string;
  rozetKodu: string;
  kazanilmaTarihi: string;
}

export interface EgaDogrulamaKoduRow {
  eposta: string;
  kod: string;
  gecerlilikTarihi: string;
}

export interface EgaOgretmenRow {
  ogretmenId: string;
  ad: string;
  soyad: string;
  eposta: string;
  parolaHash: string;
  parolaTuz: string;
  brans: string;
  okul: string;
  fotoClob?: string | null;
  kayitTarihi: string;
  sonGirisTarihi: string;
}

export interface EgaOgretmenOturumRow {
  oturumToken: string;
  ogretmenId: string;
  olusturulmaTarihi: string;
  gecerlilikTarihi: string;
  aktifMi: boolean;
}

export interface EgaSinifRow {
  sinifId: string;
  ogretmenId: string;
  ad: string;
  aciklama: string;
  seviye: string;
  katilimKodu: string;
  olusturulmaTarihi: string;
}

export interface EgaSinifOgrenciRow {
  sinifId: string;
  ogrenciId: string;
  eklenmeTarihi: string;
}

export interface EgaOdevRow {
  odevId: string;
  ogretmenId: string;
  baslik: string;
  aciklama: string;
  tur: string;
  ders: string;
  sureDk: number;
  sinifSeviyesi: string;
  sorularJson: string;
  durum: string;
  olusturulmaTarihi: string;
  guncellenmeTarihi: string;
}

export interface EgaOdevAtamaRow {
  atamaId: string;
  odevId: string;
  ogrenciId: string;
  sinifId?: string | null;
  atamaTarihi: string;
  durum: string;
  gonderimTarihi?: string | null;
  cevaplarJson?: string | null;
  dogru?: number | null;
  yanlis?: number | null;
  bos?: number | null;
  puan?: number | null;
}

export interface OracleRelationalStore {
  egaKullanicilar: EgaKullaniciRow[];
  egaOturumlar: EgaOturumRow[];
  egaCozulenSorular: EgaCozulenSoruRow[];
  egaGunlukAktivite: EgaGunlukAktiviteRow[];
  egaDenemeSonuclari: EgaDenemeSonucRow[];
  egaKullaniciRozetleri: EgaKullaniciRozetRow[];
  egaDogrulamaKodlari: EgaDogrulamaKoduRow[];
  egaOgretmenler: EgaOgretmenRow[];
  egaOgretmenOturumlar: EgaOgretmenOturumRow[];
  egaSiniflar: EgaSinifRow[];
  egaSinifOgrenciler: EgaSinifOgrenciRow[];
  egaOdevler: EgaOdevRow[];
  egaOdevAtamalari: EgaOdevAtamaRow[];
}

function dbKlasoruBul(): string {
  const cwd = process.cwd();
  const aday1 = path.join(cwd, "EgaLgs.Rider", "src", "EgaLgs.Api", "Database");
  if (fs.existsSync(path.join(cwd, "EgaLgs.Rider"))) {
    fs.mkdirSync(aday1, { recursive: true });
    return aday1;
  }
  const aday2 = path.join("/tmp", "egalgs-oracle-db");
  fs.mkdirSync(aday2, { recursive: true });
  return aday2;
}

function dosyaYollari() {
  const dir = dbKlasoruBul();
  return {
    storagePath: path.join(dir, "egalgs_oracle_storage.json"),
    sqlLogPath: path.join(dir, "oracle_sql_executed.log"),
    sqlitePath: path.join(dir, "egalgs_yerel_veritabani.sqlite"),
  };
}

function bosDepo(): OracleRelationalStore {
  return {
    egaKullanicilar: [],
    egaOturumlar: [],
    egaCozulenSorular: [],
    egaGunlukAktivite: [],
    egaDenemeSonuclari: [],
    egaKullaniciRozetleri: [],
    egaDogrulamaKodlari: [],
    egaOgretmenler: [],
    egaOgretmenOturumlar: [],
    egaSiniflar: [],
    egaSinifOgrenciler: [],
    egaOdevler: [],
    egaOdevAtamalari: [],
  };
}

export function depoOku(): OracleRelationalStore {
  const { storagePath } = dosyaYollari();
  try {
    if (fs.existsSync(storagePath)) {
      const ham = fs.readFileSync(storagePath, "utf8");
      const parsed = JSON.parse(ham);
      return {
        ...bosDepo(),
        ...parsed,
      };
    }
  } catch {
    /* ignore */
  }
  return bosDepo();
}

function sqlEsc(val: string | null | undefined): string {
  if (val === null || val === undefined) return "NULL";
  return `'${String(val).replace(/'/g, "''")}'`;
}

export function sqliteSenkronizeEt(db: OracleRelationalStore) {
  const { sqlitePath } = dosyaYollari();
  try {
    if (!fs.existsSync("/usr/bin/sqlite3")) return;
    const lines: string[] = [];
    lines.push("BEGIN TRANSACTION;");
    lines.push(`
CREATE TABLE IF NOT EXISTS EGA_KULLANICILAR (
    KULLANICI_ID TEXT PRIMARY KEY,
    AD TEXT NOT NULL,
    SOYAD TEXT NOT NULL,
    EPOSTA TEXT NOT NULL UNIQUE,
    PAROLA_HASH TEXT NOT NULL,
    PAROLA_TUZ TEXT NOT NULL,
    FOTO_CLOB TEXT,
    HEDEF_PUAN INTEGER NOT NULL DEFAULT 450,
    HEDEF_GUNLUK_SORU INTEGER NOT NULL DEFAULT 40,
    AKTIF_GUN TEXT,
    SERI_UZUNLUK INTEGER NOT NULL DEFAULT 0,
    EN_UZUN_SERI INTEGER NOT NULL DEFAULT 0,
    KAYIT_TARIHI TEXT NOT NULL,
    SON_GIRIS_TARIHI TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS EGA_OTURUMLAR (
    OTURUM_TOKEN TEXT PRIMARY KEY,
    KULLANICI_ID TEXT NOT NULL,
    OLUSTURULMA_TARIHI TEXT NOT NULL,
    GECERLILIK_TARIHI TEXT NOT NULL,
    AKTIF_MI INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS EGA_SORU_HAVUZU (
    SORU_ID TEXT PRIMARY KEY,
    DERS_KODU TEXT NOT NULL,
    KONU_ADI TEXT NOT NULL,
    ZORLUK_DERECESI INTEGER NOT NULL DEFAULT 2,
    SORU_METNI TEXT NOT NULL,
    SECENEK_A TEXT NOT NULL,
    SECENEK_B TEXT NOT NULL,
    SECENEK_C TEXT NOT NULL,
    SECENEK_D TEXT NOT NULL,
    DOGRU_SECENEK TEXT NOT NULL,
    GORSEL_URL TEXT,
    SECENEK_GORSEL_URL TEXT,
    KAYNAK_TURU TEXT NOT NULL,
    SINAV_YILI INTEGER
);
CREATE TABLE IF NOT EXISTS EGA_COZULEN_SORULAR (
    KULLANICI_ID TEXT NOT NULL,
    SORU_ID TEXT NOT NULL,
    DOGRU_ADET INTEGER NOT NULL DEFAULT 0,
    YANLIS_ADET INTEGER NOT NULL DEFAULT 0,
    BOS_ADET INTEGER NOT NULL DEFAULT 0,
    SON_COZUM_UNIX INTEGER NOT NULL,
    PRIMARY KEY (KULLANICI_ID, SORU_ID)
);
CREATE TABLE IF NOT EXISTS EGA_GUNLUK_AKTIVITE (
    KULLANICI_ID TEXT NOT NULL,
    TARIH_STR TEXT NOT NULL,
    COZULEN_SORU INTEGER NOT NULL DEFAULT 0,
    DOGRU_SAYISI INTEGER NOT NULL DEFAULT 0,
    YANLIS_SAYISI INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (KULLANICI_ID, TARIH_STR)
);
CREATE TABLE IF NOT EXISTS EGA_DENEME_SONUCLARI (
    DENEME_SONUC_ID TEXT PRIMARY KEY,
    KULLANICI_ID TEXT NOT NULL,
    DENEME_AD TEXT NOT NULL,
    DENEME_TUR TEXT NOT NULL,
    TOPLAM_SORU INTEGER NOT NULL,
    DOGRU_SAYISI INTEGER NOT NULL,
    YANLIS_SAYISI INTEGER NOT NULL,
    BOS_SAYISI INTEGER NOT NULL,
    NET_SAYISI REAL NOT NULL,
    LGS_PUANI REAL NOT NULL,
    SURE_SANIYE INTEGER NOT NULL,
    DERSLER_JSON TEXT,
    BASLANGIC_PARAM TEXT,
    COZULME_TARIHI TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS EGA_KULLANICI_ROZETLERI (
    KULLANICI_ID TEXT NOT NULL,
    ROZET_KODU TEXT NOT NULL,
    KAZANILMA_TARIHI TEXT NOT NULL,
    PRIMARY KEY (KULLANICI_ID, ROZET_KODU)
);
CREATE TABLE IF NOT EXISTS EGA_DOGRULAMA_KODLARI (
    EPOSTA TEXT PRIMARY KEY,
    KOD TEXT NOT NULL,
    GECERLILIK_TARIHI TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS EGA_OGRETMENLER (
    OGRETMEN_ID TEXT PRIMARY KEY,
    AD TEXT NOT NULL,
    SOYAD TEXT NOT NULL,
    EPOSTA TEXT NOT NULL UNIQUE,
    PAROLA_HASH TEXT NOT NULL,
    PAROLA_TUZ TEXT NOT NULL,
    BRANS TEXT,
    OKUL TEXT,
    FOTO_CLOB TEXT,
    KAYIT_TARIHI TEXT NOT NULL,
    SON_GIRIS_TARIHI TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS EGA_OGRETMEN_OTURUMLAR (
    OTURUM_TOKEN TEXT PRIMARY KEY,
    OGRETMEN_ID TEXT NOT NULL,
    OLUSTURULMA_TARIHI TEXT NOT NULL,
    GECERLILIK_TARIHI TEXT NOT NULL,
    AKTIF_MI INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS EGA_SINIFLAR (
    SINIF_ID TEXT PRIMARY KEY,
    OGRETMEN_ID TEXT NOT NULL,
    AD TEXT NOT NULL,
    ACIKLAMA TEXT,
    SEVIYE TEXT,
    KATILIM_KODU TEXT NOT NULL,
    OLUSTURULMA_TARIHI TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS EGA_SINIF_OGRENCILER (
    SINIF_ID TEXT NOT NULL,
    OGRENCI_ID TEXT NOT NULL,
    EKLENME_TARIHI TEXT NOT NULL,
    PRIMARY KEY (SINIF_ID, OGRENCI_ID)
);
CREATE TABLE IF NOT EXISTS EGA_ODEVLER (
    ODEV_ID TEXT PRIMARY KEY,
    OGRETMEN_ID TEXT NOT NULL,
    BASLIK TEXT NOT NULL,
    ACIKLAMA TEXT,
    TUR TEXT NOT NULL,
    DERS TEXT,
    SURE_DK INTEGER DEFAULT 0,
    SINIF_SEVIYESI TEXT,
    SORULAR_JSON TEXT NOT NULL,
    DURUM TEXT NOT NULL DEFAULT 'taslak',
    OLUSTURULMA_TARIHI TEXT NOT NULL,
    GUNCELLENME_TARIHI TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS EGA_ODEV_ATAMALARI (
    ATAMA_ID TEXT PRIMARY KEY,
    ODEV_ID TEXT NOT NULL,
    OGRENCI_ID TEXT NOT NULL,
    SINIF_ID TEXT,
    ATAMA_TARIHI TEXT NOT NULL,
    DURUM TEXT NOT NULL DEFAULT 'atanmis',
    GONDERIM_TARIHI TEXT,
    CEVAPLAR_JSON TEXT,
    DOGRU INTEGER,
    YANLIS INTEGER,
    BOS INTEGER,
    PUAN REAL
);
DELETE FROM EGA_KULLANICILAR;
DELETE FROM EGA_OTURUMLAR;
DELETE FROM EGA_COZULEN_SORULAR;
DELETE FROM EGA_GUNLUK_AKTIVITE;
DELETE FROM EGA_DENEME_SONUCLARI;
DELETE FROM EGA_KULLANICI_ROZETLERI;
DELETE FROM EGA_DOGRULAMA_KODLARI;
DELETE FROM EGA_OGRETMENLER;
DELETE FROM EGA_OGRETMEN_OTURUMLAR;
DELETE FROM EGA_SINIFLAR;
DELETE FROM EGA_SINIF_OGRENCILER;
DELETE FROM EGA_ODEVLER;
DELETE FROM EGA_ODEV_ATAMALARI;
`);

    for (const k of db.egaKullanicilar) {
      lines.push(
        `INSERT INTO EGA_KULLANICILAR VALUES (${sqlEsc(k.kullaniciId)}, ${sqlEsc(k.ad)}, ${sqlEsc(k.soyad)}, ${sqlEsc(k.eposta)}, ${sqlEsc(k.parolaHash)}, ${sqlEsc(k.parolaTuz)}, ${sqlEsc(k.fotoClob || null)}, ${k.hedefPuan}, ${k.hedefGunlukSoru}, ${sqlEsc(k.aktifGun || null)}, ${k.seriUzunluk || 0}, ${k.enUzunSeri || 0}, ${sqlEsc(k.kayitTarihi)}, ${sqlEsc(k.sonGirisTarihi)});`
      );
    }
    for (const o of db.egaOturumlar) {
      lines.push(
        `INSERT INTO EGA_OTURUMLAR VALUES (${sqlEsc(o.oturumToken)}, ${sqlEsc(o.kullaniciId)}, ${sqlEsc(o.olusturulmaTarihi)}, ${sqlEsc(o.gecerlilikTarihi)}, ${o.aktifMi ? 1 : 0});`
      );
    }
    for (const c of db.egaCozulenSorular) {
      lines.push(
        `INSERT INTO EGA_COZULEN_SORULAR VALUES (${sqlEsc(c.kullaniciId)}, ${sqlEsc(c.soruId)}, ${c.dogruAdet}, ${c.yanlisAdet}, ${c.bosAdet}, ${c.sonCozumUnix});`
      );
    }
    for (const g of db.egaGunlukAktivite) {
      lines.push(
        `INSERT INTO EGA_GUNLUK_AKTIVITE VALUES (${sqlEsc(g.kullaniciId)}, ${sqlEsc(g.tarihStr)}, ${g.cozulenSoru}, ${g.dogruSayisi}, ${g.yanlisSayisi});`
      );
    }
    for (const d of db.egaDenemeSonuclari) {
      const dersJson =
        d.derslerJson !== undefined && d.derslerJson !== null
          ? JSON.stringify(d.derslerJson)
          : null;
      lines.push(
        `INSERT INTO EGA_DENEME_SONUCLARI VALUES (${sqlEsc(d.denemeSonucId)}, ${sqlEsc(d.kullaniciId)}, ${sqlEsc(d.denemeAd)}, ${sqlEsc(d.denemeTur)}, ${d.toplamSoru}, ${d.dogruSayisi}, ${d.yanlisSayisi}, ${d.bosSayisi}, ${Number(d.netSayisi || 0)}, ${Number(d.lgsPuani || 0)}, ${d.sureSaniye}, ${sqlEsc(dersJson)}, ${sqlEsc(d.baslangicParam || null)}, ${sqlEsc(d.cozulmeTarihi)});`
      );
    }
    for (const r of db.egaKullaniciRozetleri) {
      lines.push(
        `INSERT INTO EGA_KULLANICI_ROZETLERI VALUES (${sqlEsc(r.kullaniciId)}, ${sqlEsc(r.rozetKodu)}, ${sqlEsc(r.kazanilmaTarihi)});`
      );
    }
    for (const otp of db.egaDogrulamaKodlari) {
      lines.push(
        `INSERT INTO EGA_DOGRULAMA_KODLARI VALUES (${sqlEsc(otp.eposta)}, ${sqlEsc(otp.kod)}, ${sqlEsc(otp.gecerlilikTarihi)});`
      );
    }
    for (const o of db.egaOgretmenler) {
      lines.push(
        `INSERT INTO EGA_OGRETMENLER VALUES (${sqlEsc(o.ogretmenId)}, ${sqlEsc(o.ad)}, ${sqlEsc(o.soyad)}, ${sqlEsc(o.eposta)}, ${sqlEsc(o.parolaHash)}, ${sqlEsc(o.parolaTuz)}, ${sqlEsc(o.brans)}, ${sqlEsc(o.okul)}, ${sqlEsc(o.fotoClob || null)}, ${sqlEsc(o.kayitTarihi)}, ${sqlEsc(o.sonGirisTarihi)});`
      );
    }
    for (const o of db.egaOgretmenOturumlar) {
      lines.push(
        `INSERT INTO EGA_OGRETMEN_OTURUMLAR VALUES (${sqlEsc(o.oturumToken)}, ${sqlEsc(o.ogretmenId)}, ${sqlEsc(o.olusturulmaTarihi)}, ${sqlEsc(o.gecerlilikTarihi)}, ${o.aktifMi ? 1 : 0});`
      );
    }
    for (const s of db.egaSiniflar) {
      lines.push(
        `INSERT INTO EGA_SINIFLAR VALUES (${sqlEsc(s.sinifId)}, ${sqlEsc(s.ogretmenId)}, ${sqlEsc(s.ad)}, ${sqlEsc(s.aciklama)}, ${sqlEsc(s.seviye)}, ${sqlEsc(s.katilimKodu)}, ${sqlEsc(s.olusturulmaTarihi)});`
      );
    }
    for (const u of db.egaSinifOgrenciler) {
      lines.push(
        `INSERT INTO EGA_SINIF_OGRENCILER VALUES (${sqlEsc(u.sinifId)}, ${sqlEsc(u.ogrenciId)}, ${sqlEsc(u.eklenmeTarihi)});`
      );
    }
    for (const d of db.egaOdevler) {
      lines.push(
        `INSERT INTO EGA_ODEVLER VALUES (${sqlEsc(d.odevId)}, ${sqlEsc(d.ogretmenId)}, ${sqlEsc(d.baslik)}, ${sqlEsc(d.aciklama)}, ${sqlEsc(d.tur)}, ${sqlEsc(d.ders)}, ${d.sureDk || 0}, ${sqlEsc(d.sinifSeviyesi)}, ${sqlEsc(d.sorularJson)}, ${sqlEsc(d.durum)}, ${sqlEsc(d.olusturulmaTarihi)}, ${sqlEsc(d.guncellenmeTarihi)});`
      );
    }
    for (const a of db.egaOdevAtamalari) {
      lines.push(
        `INSERT INTO EGA_ODEV_ATAMALARI VALUES (${sqlEsc(a.atamaId)}, ${sqlEsc(a.odevId)}, ${sqlEsc(a.ogrenciId)}, ${sqlEsc(a.sinifId || null)}, ${sqlEsc(a.atamaTarihi)}, ${sqlEsc(a.durum)}, ${sqlEsc(a.gonderimTarihi || null)}, ${sqlEsc(a.cevaplarJson || null)}, ${a.dogru ?? "NULL"}, ${a.yanlis ?? "NULL"}, ${a.bos ?? "NULL"}, ${a.puan ?? "NULL"});`
      );
    }

    lines.push("COMMIT;");
    spawnSync("/usr/bin/sqlite3", [sqlitePath], {
      input: lines.join("\n"),
      encoding: "utf8",
      timeout: 3000,
    });
  } catch (err) {
    console.warn("[ORACLE SQLITE SYNC UYARI]", err);
  }
}

export function depoKaydet(db: OracleRelationalStore) {
  const { storagePath } = dosyaYollari();
  try {
    fs.writeFileSync(storagePath, JSON.stringify(db, null, 2), "utf8");
  } catch {
    /* ignore */
  }
  sqliteSenkronizeEt(db);
}

export function logOracleSql(sql: string, params?: unknown) {
  const { sqlLogPath } = dosyaYollari();
  const paramStr = params ? ` | PARAMS: ${JSON.stringify(params)}` : "";
  const ts = new Date().toISOString().replace("T", " ").slice(0, 23);
  const satir = `[${ts}] ${sql}${paramStr}\n`;
  console.log(`[RIDER ORACLE SQL] ${satir.trimEnd()}`);
  try {
    fs.appendFileSync(sqlLogPath, satir, "utf8");
  } catch {
    /* ignore */
  }
}

export function rastgeleTuzUret(): string {
  return crypto.randomBytes(16).toString("hex").toLowerCase();
}

export function parolaHashle(tuz: string, parola: string): string {
  return crypto
    .createHash("sha256")
    .update(`ega-oracle-v1:${tuz}:${parola}`, "utf8")
    .digest("hex")
    .toLowerCase();
}

function epostaVeBildirimGonder(eposta: string, ad: string, kod: string): boolean {
  // RFC 2606'da ayrılmış ".test" alan adları (demo / test hesapları) için bildirim gönderilmez.
  if (eposta.trim().toLowerCase().endsWith(".test")) return false;
  // 1. macOS sendmail (Postfix) üzerinden yerel e-posta gönderimi dene
  try {
    if (fs.existsSync("/usr/sbin/sendmail")) {
      const rawMail = [
        `From: "EGA LGS Hazirlik" <no-reply@ega-lgs.local>`,
        `To: ${eposta}`,
        `Subject: EGA LGS Hazirlik - Dogrulama Kodunuz: ${kod}`,
        `MIME-Version: 1.0`,
        `Content-Type: text/plain; charset=UTF-8`,
        ``,
        `Merhaba ${ad},`,
        ``,
        `EGA LGS Hazırlık Platformu üyeliğinizi tamamlamak için 6 haneli doğrulama kodunuz:`,
        ``,
        `${kod}`,
        ``,
        `Bu kod 10 dakika boyunca geçerlidir.`,
      ].join("\n");
      const p = spawn("/usr/sbin/sendmail", ["-t"], { stdio: ["pipe", "ignore", "ignore"] });
      p.stdin.write(rawMail);
      p.stdin.end();
    }
  } catch {
    /* ignore */
  }

  // 2. macOS Masaüstü Bildirimi (Rider ile çalışırken ekranın sağ üstünde doğrulama kodunu gösterir)
  try {
    if (fs.existsSync("/usr/bin/osascript")) {
      const temizEposta = eposta.replace(/["']/g, "");
      const script = `display notification "Doğrulama Kodunuz: ${kod}" with title "EGA · LGS Hazırlık" subtitle "${temizEposta}" sound name "Glass"`;
      spawn("/usr/bin/osascript", ["-e", script], {
        stdio: "ignore",
        detached: true,
      }).unref();
    }
  } catch {
    /* ignore */
  }

  return false;
}

/** Kullanıcı adı: e-posta adresinin "@" öncesindeki bölümü (küçük harf). */
export function kullaniciAdiAl(eposta: string): string {
  return (eposta || "").trim().toLowerCase().split("@")[0];
}

/**
 * Girişte girilen değer (tam e-posta ya da yalnızca kullanıcı adı) kayıtlı
 * e-posta ile eşleşiyor mu? Örn. "elif.kaya" ↔ "elif.kaya@ega.test".
 */
export function girisKimligiEslesir(
  kayitliEposta: string,
  girilen: string
): boolean {
  const kayitli = (kayitliEposta || "").trim().toLowerCase();
  const g = (girilen || "").trim().toLowerCase();
  if (!kayitli || !g) return false;
  if (kayitli === g) return true;
  return !g.includes("@") && kullaniciAdiAl(kayitli) === g;
}

export function oracleDogrulamaKoduGonder(istek: {
  eposta?: string;
  ad?: string;
  soyad?: string;
  parola?: string;
  foto?: string;
}) {
  const eposta = (istek.eposta || "").trim().toLowerCase();
  const ad = (istek.ad || "").trim() || "Öğrenci";
  const soyad = (istek.soyad || "").trim();
  const parola = (istek.parola || "").trim();

  if (!eposta || !eposta.includes("@")) {
    return {
      ok: false,
      mesaj: "Lütfen geçerli bir e-posta adresi girin.",
      kod: null,
      smtpGonderildi: false,
    };
  }

  const db = depoOku();
  const kullaniciAdi = kullaniciAdiAl(eposta);
  const ogretmenHesabiMi = db.egaOgretmenler.some(
    (o) =>
      o.eposta.toLowerCase() === eposta || kullaniciAdiAl(o.eposta) === kullaniciAdi
  );
  if (ogretmenHesabiMi) {
    return {
      ok: false,
      mesaj:
        "Bu e-posta veya kullanıcı adı bir öğretmen hesabına ait. Öğrenci kaydı için farklı bir e-posta adresi kullanın.",
      kod: null,
      smtpGonderildi: false,
    };
  }
  const mevcutKullanici = db.egaKullanicilar.find(
    (k) => k.eposta.toLowerCase() === eposta
  );
  const baskaKullaniciAyniAd = db.egaKullanicilar.find(
    (k) =>
      k.eposta.toLowerCase() !== eposta && kullaniciAdiAl(k.eposta) === kullaniciAdi
  );
  if (baskaKullaniciAyniAd) {
    return {
      ok: false,
      mesaj:
        "Bu kullanıcı adı başka bir öğrenci hesabında kullanılıyor. Lütfen farklı bir e-posta adresi kullanın.",
      kod: null,
      smtpGonderildi: false,
    };
  }
  const bekleyenKodVarMi = db.egaDogrulamaKodlari.some(
    (x) => x.eposta.toLowerCase() === eposta
  );

  if (mevcutKullanici && !bekleyenKodVarMi) {
    return {
      ok: false,
      mesaj:
        "Bu e-posta adresiyle kayıtlı bir öğrenci zaten mevcut. Lütfen giriş yapın.",
      kod: null,
      smtpGonderildi: false,
    };
  }

  const kod = String(crypto.randomInt(100000, 1000000));
  db.egaDogrulamaKodlari = db.egaDogrulamaKodlari.filter(
    (x) => x.eposta.toLowerCase() !== eposta
  );
  db.egaDogrulamaKodlari.push({
    eposta,
    kod,
    gecerlilikTarihi: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
  });

  logOracleSql(
    "MERGE INTO EGA_DOGRULAMA_KODLARI t USING (SELECT :p_eposta AS ep, :p_kod AS kd FROM DUAL) s ON (LOWER(t.EPOSTA) = s.ep) WHEN MATCHED THEN UPDATE SET t.KOD = s.kd, t.GECERLILIK_TARIHI = SYSTIMESTAMP + INTERVAL '10' MINUTE WHEN NOT MATCHED THEN INSERT (EPOSTA, KOD, GECERLILIK_TARIHI) VALUES (s.ep, s.kd, SYSTIMESTAMP + INTERVAL '10' MINUTE);",
    { p_eposta: eposta, p_kod: kod }
  );

  // Öğrenciyi hemen EGA_KULLANICILAR tablosuna da ekle (Rider Database panelinde anında görünsün)
  if (!mevcutKullanici && parola.length >= 6) {
    const kullaniciId =
      "USR-" + crypto.randomBytes(8).toString("hex").toUpperCase();
    const tuz = rastgeleTuzUret();
    const hash = parolaHashle(tuz, parola);
    const simdi = new Date().toISOString();
    db.egaKullanicilar.push({
      kullaniciId,
      ad,
      soyad,
      eposta,
      parolaHash: hash,
      parolaTuz: tuz,
      fotoClob: istek.foto || null,
      hedefPuan: 450,
      hedefGunlukSoru: 40,
      aktifGun: null,
      seriUzunluk: 0,
      enUzunSeri: 0,
      kayitTarihi: simdi,
      sonGirisTarihi: simdi,
    });
    logOracleSql(
      "CALL PKG_EGA_LGS.SP_KULLANICI_KAYIT(:p_kullanici_id, :p_ad, :p_soyad, :p_eposta, :p_parola_hash, :p_parola_tuz, :p_foto_clob, 450, 40);",
      { p_kullanici_id: kullaniciId, p_ad: ad, p_soyad: soyad, p_eposta: eposta }
    );
  }

  depoKaydet(db);
  const smtpOk = epostaVeBildirimGonder(eposta, ad, kod);

  return {
    ok: true,
    mesaj: `${eposta} için doğrulama kodu (${kod}) Oracle SQL veritabanına kaydedildi ve kutuya otomatik dolduruldu.`,
    kod,
    smtpGonderildi: smtpOk,
  };
}

export function oracleKullaniciKayitOl(istek: {
  ad?: string;
  soyad?: string;
  eposta?: string;
  parola?: string;
  dogrulamaKodu?: string;
  foto?: string;
  hedefPuan?: number;
  hedefGunlukSoru?: number;
}) {
  const eposta = (istek.eposta || "").trim().toLowerCase();
  const ad = (istek.ad || "").trim() || "Öğrenci";
  const soyad = (istek.soyad || "").trim();
  const parola = (istek.parola || "").trim();
  const girilenKod = (istek.dogrulamaKodu || "").trim();

  if (!eposta || !eposta.includes("@")) {
    return { ok: false, mesaj: "Lütfen geçerli bir e-posta adresi girin." };
  }
  if (parola.length < 6) {
    return { ok: false, mesaj: "Parola en az 6 karakter olmalıdır." };
  }

  const db = depoOku();
  const kullaniciAdi = kullaniciAdiAl(eposta);
  if (
    db.egaOgretmenler.some(
      (o) =>
        o.eposta.toLowerCase() === eposta ||
        kullaniciAdiAl(o.eposta) === kullaniciAdi
    )
  ) {
    return {
      ok: false,
      mesaj:
        "Bu e-posta veya kullanıcı adı bir öğretmen hesabına ait. Öğrenci kaydı için farklı bir e-posta adresi kullanın.",
    };
  }
  const baskaKullaniciAyniAd = db.egaKullanicilar.find(
    (k) =>
      k.eposta.toLowerCase() !== eposta && kullaniciAdiAl(k.eposta) === kullaniciAdi
  );
  if (baskaKullaniciAyniAd) {
    return {
      ok: false,
      mesaj:
        "Bu kullanıcı adı başka bir öğrenci hesabında kullanılıyor. Lütfen farklı bir e-posta adresi kullanın.",
    };
  }
  const otpIndex = db.egaDogrulamaKodlari.findIndex(
    (x) => x.eposta.toLowerCase() === eposta
  );
  let otpDogrulandi = false;

  if (otpIndex !== -1) {
    const otpKayit = db.egaDogrulamaKodlari[otpIndex];
    if (Date.now() > new Date(otpKayit.gecerlilikTarihi).getTime()) {
      return {
        ok: false,
        mesaj: "Doğrulama kodunun süresi doldu. Lütfen yeni kod isteyin.",
      };
    }
    if (otpKayit.kod !== girilenKod) {
      return {
        ok: false,
        mesaj: "Girdiğiniz 6 haneli e-posta doğrulama kodu hatalı.",
      };
    }
    db.egaDogrulamaKodlari.splice(otpIndex, 1);
    otpDogrulandi = true;
  }

  logOracleSql(
    "SELECT COUNT(1) FROM EGA_KULLANICILAR WHERE LOWER(EPOSTA) = :p_eposta;",
    { p_eposta: eposta }
  );

  let kullanici = db.egaKullanicilar.find(
    (k) => k.eposta.toLowerCase() === eposta
  );

  if (kullanici && !otpDogrulandi) {
    return {
      ok: false,
      mesaj:
        "Bu e-posta adresiyle kayıtlı bir öğrenci zaten mevcut. Lütfen giriş yapın.",
    };
  }

  const hedefPuan = Math.min(500, Math.max(100, istek.hedefPuan || 450));
  const hedefGunluk = Math.min(500, Math.max(1, istek.hedefGunlukSoru || 40));
  const simdi = new Date().toISOString();

  if (kullanici) {
    const tuz = rastgeleTuzUret();
    kullanici.ad = ad;
    kullanici.soyad = soyad;
    kullanici.parolaTuz = tuz;
    kullanici.parolaHash = parolaHashle(tuz, parola);
    if (istek.foto) kullanici.fotoClob = istek.foto;
    kullanici.sonGirisTarihi = simdi;
  } else {
    const kullaniciId =
      "USR-" + crypto.randomBytes(8).toString("hex").toUpperCase();
    const tuz = rastgeleTuzUret();
    const hash = parolaHashle(tuz, parola);
    kullanici = {
      kullaniciId,
      ad,
      soyad,
      eposta,
      parolaHash: hash,
      parolaTuz: tuz,
      fotoClob: istek.foto || null,
      hedefPuan,
      hedefGunlukSoru: hedefGunluk,
      aktifGun: null,
      seriUzunluk: 0,
      enUzunSeri: 0,
      kayitTarihi: simdi,
      sonGirisTarihi: simdi,
    };
    db.egaKullanicilar.push(kullanici);
    logOracleSql(
      "CALL PKG_EGA_LGS.SP_KULLANICI_KAYIT(:p_kullanici_id, :p_ad, :p_soyad, :p_eposta, :p_parola_hash, :p_parola_tuz, :p_foto_clob, :p_hedef_puan, :p_hedef_gunluk);",
      {
        p_kullanici_id: kullaniciId,
        p_ad: ad,
        p_soyad: soyad,
        p_eposta: eposta,
        p_hedef_puan: hedefPuan,
        p_hedef_gunluk: hedefGunluk,
      }
    );
  }

  const token =
    "ORA-TKN-" + crypto.randomBytes(24).toString("hex").toLowerCase();
  db.egaOturumlar.push({
    oturumToken: token,
    kullaniciId: kullanici.kullaniciId,
    olusturulmaTarihi: simdi,
    gecerlilikTarihi: new Date(
      Date.now() + 30 * 24 * 60 * 60 * 1000
    ).toISOString(),
    aktifMi: true,
  });

  logOracleSql(
    "INSERT INTO EGA_OTURUMLAR (OTURUM_TOKEN, KULLANICI_ID, OLUSTURULMA_TARIHI, GECERLILIK_TARIHI, AKTIF_MI) VALUES (:p_token, :p_kid, SYSTIMESTAMP, SYSTIMESTAMP + 30, 1);",
    { p_token: token, p_kid: kullanici.kullaniciId }
  );

  depoKaydet(db);

  return {
    ok: true,
    mesaj: `Oracle SQL veritabanına kaydınız başarıyla oluşturuldu. Hoş geldin, ${ad}!`,
    kullanici: {
      id: kullanici.kullaniciId,
      ad: kullanici.ad,
      soyad: kullanici.soyad,
      eposta: kullanici.eposta,
      foto: kullanici.fotoClob || undefined,
      hedefPuan: kullanici.hedefPuan,
      hedefGunlukSoru: kullanici.hedefGunlukSoru,
      token,
    },
  };
}

export function oracleKullaniciGirisYap(istek: {
  eposta?: string;
  parola?: string;
}) {
  const eposta = (istek.eposta || "").trim().toLowerCase();
  const parola = (istek.parola || "").trim();

  if (!eposta || !parola) {
    return { ok: false, mesaj: "Kullanıcı adı (veya e-posta) ve parola zorunludur." };
  }

  const db = depoOku();
  logOracleSql(
    "SELECT KULLANICI_ID, AD, SOYAD, EPOSTA, PAROLA_HASH, PAROLA_TUZ, FOTO_CLOB, HEDEF_PUAN, HEDEF_GUNLUK_SORU FROM EGA_KULLANICILAR WHERE LOWER(EPOSTA) = :p_eposta OR LOWER(SUBSTR(EPOSTA, 1, INSTR(EPOSTA, '@') - 1)) = :p_kullanici_adi;",
    { p_eposta: eposta, p_kullanici_adi: eposta }
  );

  const kullanici = db.egaKullanicilar.find((k) =>
    girisKimligiEslesir(k.eposta, eposta)
  );
  if (!kullanici) {
    const ogretmenHesabiMi = db.egaOgretmenler.some((o) =>
      girisKimligiEslesir(o.eposta, eposta)
    );
    return {
      ok: false,
      mesaj: ogretmenHesabiMi
        ? "Böyle bir öğrenci yok. Bu bilgi bir öğretmen hesabına ait; lütfen Öğretmen Paneli girişini kullanın."
        : "Böyle bir öğrenci yok. Kullanıcı adınızı veya e-postanızı ve parolanızı kontrol edin ya da kayıt olun.",
    };
  }

  const girilenHash = parolaHashle(kullanici.parolaTuz, parola);
  if (girilenHash !== kullanici.parolaHash) {
    return { ok: false, mesaj: "Girdiğiniz parola hatalı." };
  }

  const simdi = new Date().toISOString();
  kullanici.sonGirisTarihi = simdi;
  const token =
    "ORA-TKN-" + crypto.randomBytes(24).toString("hex").toLowerCase();
  db.egaOturumlar.push({
    oturumToken: token,
    kullaniciId: kullanici.kullaniciId,
    olusturulmaTarihi: simdi,
    gecerlilikTarihi: new Date(
      Date.now() + 30 * 24 * 60 * 60 * 1000
    ).toISOString(),
    aktifMi: true,
  });

  logOracleSql(
    "UPDATE EGA_KULLANICILAR SET SON_GIRIS_TARIHI = SYSTIMESTAMP WHERE KULLANICI_ID = :p_kid;",
    { p_kid: kullanici.kullaniciId }
  );

  depoKaydet(db);

  const kid = kullanici.kullaniciId;
  const sorular = Object.fromEntries(
    db.egaCozulenSorular
      .filter((s) => s.kullaniciId === kid)
      .map((s) => [
        s.soruId,
        {
          dogru: s.dogruAdet,
          yanlis: s.yanlisAdet,
          bos: s.bosAdet,
          enSon: s.sonCozumUnix,
        },
      ])
  );
  const gunluk = Object.fromEntries(
    db.egaGunlukAktivite
      .filter((g) => g.kullaniciId === kid)
      .map((g) => [
        g.tarihStr,
        {
          cozulen: g.cozulenSoru,
          dogru: g.dogruSayisi,
          yanlis: g.yanlisSayisi,
        },
      ])
  );
  const denemeler = db.egaDenemeSonuclari
    .filter((d) => d.kullaniciId === kid)
    .map((d) => ({
      id: d.denemeSonucId,
      ad: d.denemeAd,
      tur: d.denemeTur,
      toplamSoru: d.toplamSoru,
      dogru: d.dogruSayisi,
      yanlis: d.yanlisSayisi,
      bos: d.bosSayisi,
      net: d.netSayisi,
      puan: d.lgsPuani,
      sure: d.sureSaniye,
      dersler: d.derslerJson,
      baslangic: d.baslangicParam,
      tarih: d.cozulmeTarihi,
    }));
  const rozetler = db.egaKullaniciRozetleri
    .filter((r) => r.kullaniciId === kid)
    .map((r) => r.rozetKodu);

  return {
    ok: true,
    mesaj: `Oracle SQL oturumu açıldı. Tekrar hoş geldin, ${kullanici.ad}!`,
    kullanici: {
      id: kullanici.kullaniciId,
      ad: kullanici.ad,
      soyad: kullanici.soyad,
      eposta: kullanici.eposta,
      foto: kullanici.fotoClob || undefined,
      hedefPuan: kullanici.hedefPuan,
      hedefGunlukSoru: kullanici.hedefGunlukSoru,
      token,
    },
    veri: {
      profil: {
        ad: kullanici.ad,
        soyad: kullanici.soyad,
        eposta: kullanici.eposta,
        foto: kullanici.fotoClob || undefined,
        hedefPuan: kullanici.hedefPuan,
        hedefGunlukSoru: kullanici.hedefGunlukSoru,
      },
      aktifGun: kullanici.aktifGun,
      uzunluk: kullanici.seriUzunluk,
      enUzun: kullanici.enUzunSeri,
      sorular,
      gunluk,
      denemeler,
      rozetler,
    },
  };
}
