/**
 * EGA Oracle Çekirdeği — platformdan bağımsız (Node + tarayıcı) veri modeli ve
 * öğrenci kimlik doğrulama/oturum mantığı. Aynı kaynak kodu hem Next.js API
 * route'larında hem de GitHub Pages için tarayıcı içi demo sunucusunda çalışır.
 */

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

/* ============================================================================
 * Platformdan bağımsız Oracle çekirdeği
 * Hem Node (lib/oracleServerDb.ts) hem tarayıcı (lib/oracleTarayici.ts) aynı
 * mantığı kullanır; depolama/kripto/rastgelelik işlemleri bağlamdan gelir.
 * ========================================================================== */

export interface OracleCekirdekBaglami {
  depoOku: () => OracleRelationalStore;
  depoKaydet: (db: OracleRelationalStore) => void;
  logOracleSql: (sql: string, params?: unknown) => void;
  rastgeleTuzUret: () => string;
  parolaHashle: (tuz: string, parola: string) => string;
  epostaGonder: (eposta: string, ad: string, kod: string) => boolean;
  rastgeleHex: (bayt: number) => string;
  rastgeleInt: (min: number, max: number) => number;
}

let _cekirdekBaglami: OracleCekirdekBaglami | null = null;

export function oracleCekirdekKur(b: OracleCekirdekBaglami) {
  _cekirdekBaglami = b;
}

function baglam(): OracleCekirdekBaglami {
  if (!_cekirdekBaglami) {
    throw new Error("Oracle çekirdek bağlamı kurulmadı.");
  }
  return _cekirdekBaglami;
}

export function bosDepo(): OracleRelationalStore {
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

function depoOku(): OracleRelationalStore {
  return baglam().depoOku();
}

function depoKaydet(db: OracleRelationalStore) {
  baglam().depoKaydet(db);
}

function logOracleSql(sql: string, params?: unknown) {
  baglam().logOracleSql(sql, params);
}

function rastgeleTuzUret(): string {
  return baglam().rastgeleTuzUret();
}

function parolaHashle(tuz: string, parola: string): string {
  return baglam().parolaHashle(tuz, parola);
}

function epostaVeBildirimGonder(eposta: string, ad: string, kod: string): boolean {
  return baglam().epostaGonder(eposta, ad, kod);
}

function rastgeleHex(bayt: number): string {
  return baglam().rastgeleHex(bayt);
}

function rastgeleInt(min: number, max: number): number {
  return baglam().rastgeleInt(min, max);
}

/* ----------------------------- ortak saf yardımcılar ----------------------------- */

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

  const kod = String(rastgeleInt(100000, 1000000));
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
      "USR-" + rastgeleHex(8).toUpperCase();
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
      "USR-" + rastgeleHex(8).toUpperCase();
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
    "ORA-TKN-" + rastgeleHex(24).toLowerCase();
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
    "ORA-TKN-" + rastgeleHex(24).toLowerCase();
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

/* ----------------------------- çekirdek erişimcileri ----------------------------- */

export {
  depoOku as cekirdekDepoOku,
  depoKaydet as cekirdekDepoKaydet,
  logOracleSql as cekirdekLogOracleSql,
  rastgeleTuzUret as cekirdekRastgeleTuzUret,
  parolaHashle as cekirdekParolaHashle,
  rastgeleHex as cekirdekRastgeleHex,
  rastgeleInt as cekirdekRastgeleInt,
};
