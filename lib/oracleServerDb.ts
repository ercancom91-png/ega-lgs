/**
 * EGA Oracle SQL — SUNUCU (Node.js) depolama bağlamı.
 * JSON dosyası + SQLite aynası + SQL log dosyasına yazar. Çekirdek mantık
 * lib/oracleCekirdek.ts içindedir; tarayıcı da aynı çekirdeği kullanır.
 */
import crypto from "node:crypto";
import { spawnSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  bosDepo,
  oracleCekirdekKur,
  type OracleRelationalStore,
} from "./oracleCekirdek";

export * from "./oracleCekirdek";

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

function sunucuDepoOku(): OracleRelationalStore {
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

function sunucuDepoKaydet(db: OracleRelationalStore) {
  const { storagePath } = dosyaYollari();
  try {
    fs.writeFileSync(storagePath, JSON.stringify(db, null, 2), "utf8");
  } catch {
    /* ignore */
  }
  sqliteSenkronizeEt(db);
}

function sunucuLogOracleSql(sql: string, params?: unknown) {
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

function rastgeleTuzUretSunucu(): string {
  return crypto.randomBytes(16).toString("hex").toLowerCase();
}

function parolaHashleSunucu(tuz: string, parola: string): string {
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

oracleCekirdekKur({
  depoOku: sunucuDepoOku,
  depoKaydet: sunucuDepoKaydet,
  logOracleSql: sunucuLogOracleSql,
  rastgeleTuzUret: rastgeleTuzUretSunucu,
  parolaHashle: parolaHashleSunucu,
  epostaGonder: epostaVeBildirimGonder,
  rastgeleHex: (bayt) => crypto.randomBytes(bayt).toString("hex"),
  rastgeleInt: (min, max) => crypto.randomInt(min, max),
});

export {
  sunucuDepoOku as depoOku,
  sunucuDepoKaydet as depoKaydet,
  sunucuLogOracleSql as logOracleSql,
  rastgeleTuzUretSunucu as rastgeleTuzUret,
  parolaHashleSunucu as parolaHashle,
};
