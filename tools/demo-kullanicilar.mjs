#!/usr/bin/env node
/**
 * EGA · Hazır test (demo) kullanıcılarını oluşturur.
 *
 * - Önce veritabanındaki eski "@ega.test" demo kayıtlarını temizler
 *   (gerçek hesaplara dokunmaz).
 * - Öğretmenleri, öğrencileri, sınıfları/grupları, ödev ve denemeleri
 *   gerçek API uçları üzerinden oluşturur (Oracle akışıyla aynı).
 * - Örnek teslimler ekler; özet dosyasını build/test-kullanicilari-ozet.json yazar.
 *
 * Kullanım:  node tools/demo-kullanicilar.mjs
 * (Uygulama sunucusu açık olmalı: npm run dev → http://localhost:3000)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TABAN = (process.env.EGA_BASE_URL || "http://localhost:3000").replace(/\/+$/, "");
const DB_YOLU = path.join(
  kok,
  "EgaLgs.Rider",
  "src",
  "EgaLgs.Api",
  "Database",
  "egalgs_oracle_storage.json"
);
const OZET_YOLU = path.join(kok, "build", "test-kullanicilari-ozet.json");
const DEMO_ALAN = "@ega.test";

/* ----------------------------- demo verileri ----------------------------- */

const OGRETMEN_PAROLA = "Ogretmen2026!";
const OGRENCI_PAROLA = "Ogrenci2026!";

const OGRETMENLER = [
  {
    ad: "Ayşe",
    soyad: "Yılmaz",
    eposta: "ayse.yilmaz@ega.test",
    parola: OGRETMEN_PAROLA,
    brans: "Matematik",
    okul: "Atatürk Ortaokulu",
  },
  {
    ad: "Mehmet",
    soyad: "Kaya",
    eposta: "mehmet.kaya@ega.test",
    parola: OGRETMEN_PAROLA,
    brans: "Türkçe",
    okul: "Cumhuriyet Ortaokulu",
  },
];

const OGRENCILER = [
  { ad: "Elif", soyad: "Kaya", eposta: "elif.kaya@ega.test", parola: OGRENCI_PAROLA },
  { ad: "Emre", soyad: "Demir", eposta: "emre.demir@ega.test", parola: OGRENCI_PAROLA },
  { ad: "Zeynep", soyad: "Şahin", eposta: "zeynep.sahin@ega.test", parola: OGRENCI_PAROLA },
  { ad: "Mert", soyad: "Çelik", eposta: "mert.celik@ega.test", parola: OGRENCI_PAROLA },
  { ad: "Selin", soyad: "Arslan", eposta: "selin.arslan@ega.test", parola: OGRENCI_PAROLA },
  { ad: "Can", soyad: "Aydın", eposta: "can.aydin@ega.test", parola: OGRENCI_PAROLA },
];

function kullaniciAdi(eposta) {
  return eposta.split("@")[0];
}

/* ----------------------------- yardımcılar ----------------------------- */

let sayac = 0;
function kimlik(onek) {
  return `${onek}-${Date.now().toString(36)}-${(sayac++).toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

async function istek(yol, { method = "GET", body, token } = {}) {
  const basliklar = {};
  if (body !== undefined) basliklar["Content-Type"] = "application/json";
  if (token) basliklar.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(`${TABAN}${yol}`, {
      method,
      headers: basliklar,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    throw new Error(
      `Sunucuya bağlanılamadı (${TABAN}${yol}). Önce "npm run dev" ile sunucuyu başlatın. (${e.message})`
    );
  }
  const metin = await res.text();
  let veri;
  try {
    veri = metin ? JSON.parse(metin) : {};
  } catch {
    throw new Error(`Beklenmeyen yanıt (${yol}, ${res.status}): ${metin.slice(0, 120)}`);
  }
  return { durum: res.status, ...veri };
}

function bekle(veri, baglam) {
  if (!veri.ok) {
    throw new Error(`${baglam}: ${veri.mesaj || "bilinmeyen hata"}`);
  }
  return veri;
}

/* ----------------------------- soru üreticileri ----------------------------- */

function coktan(metinHtml, secenekMetinleri, dogruIndex, aciklamaHtml = "", puan = 10) {
  const secenekler = secenekMetinleri.map((m) => ({ id: kimlik("o"), metin: m }));
  return {
    id: kimlik("s"),
    tip: "coktan_secmeli",
    metinHtml,
    secenekler,
    dogru: secenekler[dogruIndex].id,
    aciklamaHtml,
    puan,
  };
}

function dogruYanlis(metinHtml, dogru, aciklamaHtml = "", puan = 10) {
  return {
    id: kimlik("s"),
    tip: "dogru_yanlis",
    metinHtml,
    dogru,
    aciklamaHtml,
    puan,
  };
}

function bosluk(metinHtml, cevaplarDizisi, aciklamaHtml = "", puan = 10) {
  return {
    id: kimlik("s"),
    tip: "bosluk_doldurma",
    metinHtml,
    bosluklar: cevaplarDizisi.map((c) => ({ id: kimlik("b"), cevaplar: c })),
    aciklamaHtml,
    puan,
  };
}

function eslestirme(metinHtml, ciftler, aciklamaHtml = "", puan = 10) {
  return {
    id: kimlik("s"),
    tip: "eslestirme",
    metinHtml,
    ciftler: ciftler.map(([sol, sag]) => ({ id: kimlik("c"), sol, sag })),
    aciklamaHtml,
    puan,
  };
}

function kisaCevap(metinHtml, cevaplar, aciklamaHtml = "", puan = 10) {
  return {
    id: kimlik("s"),
    tip: "kisa_cevap",
    metinHtml,
    kisaCevaplar: cevaplar,
    aciklamaHtml,
    puan,
  };
}

/** Öğretmen API'sinden dönen soruların doğru cevap haritasını üretir. */
function dogruCevaplar(sorular) {
  const cevap = {};
  for (const s of sorular) {
    if (s.tip === "coktan_secmeli" || s.tip === "dogru_yanlis") {
      cevap[s.id] = s.dogru;
    } else if (s.tip === "bosluk_doldurma") {
      cevap[s.id] = (s.bosluklar || []).map((b) => String(b.cevaplar || "").split(/[|,]/)[0].trim());
    } else if (s.tip === "eslestirme") {
      const harita = {};
      for (const c of s.ciftler || []) harita[c.id] = c.id;
      cevap[s.id] = harita;
    } else if (s.tip === "kisa_cevap") {
      cevap[s.id] = String(s.kisaCevaplar || "").split(/[|,]/)[0].trim();
    }
  }
  return cevap;
}

/* ----------------------------- 1) temizlik ----------------------------- */

function eskiDemoKayitlariTemizle() {
  if (!fs.existsSync(DB_YOLU)) return { kullanici: 0, ogretmen: 0 };
  const db = JSON.parse(fs.readFileSync(DB_YOLU, "utf8"));
  const demoMu = (e) => String(e || "").toLowerCase().endsWith(DEMO_ALAN);
  const silinenKullanicilar = new Set(
    (db.egaKullanicilar || []).filter((k) => demoMu(k.eposta)).map((k) => k.kullaniciId)
  );
  const silinenOgretmenler = new Set(
    (db.egaOgretmenler || []).filter((o) => demoMu(o.eposta)).map((o) => o.ogretmenId)
  );
  const silinenSiniflar = new Set(
    (db.egaSiniflar || [])
      .filter((s) => silinenOgretmenler.has(s.ogretmenId))
      .map((s) => s.sinifId)
  );
  const silinenOdevler = new Set(
    (db.egaOdevler || [])
      .filter((d) => silinenOgretmenler.has(d.ogretmenId))
      .map((d) => d.odevId)
  );

  db.egaKullanicilar = (db.egaKullanicilar || []).filter((k) => !silinenKullanicilar.has(k.kullaniciId));
  db.egaOturumlar = (db.egaOturumlar || []).filter((o) => !silinenKullanicilar.has(o.kullaniciId));
  db.egaCozulenSorular = (db.egaCozulenSorular || []).filter(
    (c) => !silinenKullanicilar.has(c.kullaniciId)
  );
  db.egaGunlukAktivite = (db.egaGunlukAktivite || []).filter(
    (g) => !silinenKullanicilar.has(g.kullaniciId)
  );
  db.egaDenemeSonuclari = (db.egaDenemeSonuclari || []).filter(
    (d) => !silinenKullanicilar.has(d.kullaniciId)
  );
  db.egaKullaniciRozetleri = (db.egaKullaniciRozetleri || []).filter(
    (r) => !silinenKullanicilar.has(r.kullaniciId)
  );
  db.egaDogrulamaKodlari = (db.egaDogrulamaKodlari || []).filter((x) => !demoMu(x.eposta));
  db.egaOgretmenler = (db.egaOgretmenler || []).filter((o) => !silinenOgretmenler.has(o.ogretmenId));
  db.egaOgretmenOturumlar = (db.egaOgretmenOturumlar || []).filter(
    (o) => !silinenOgretmenler.has(o.ogretmenId)
  );
  db.egaSiniflar = (db.egaSiniflar || []).filter((s) => !silinenSiniflar.has(s.sinifId));
  db.egaSinifOgrenciler = (db.egaSinifOgrenciler || []).filter(
    (u) => !silinenSiniflar.has(u.sinifId) && !silinenKullanicilar.has(u.ogrenciId)
  );
  db.egaOdevler = (db.egaOdevler || []).filter((d) => !silinenOdevler.has(d.odevId));
  db.egaOdevAtamalari = (db.egaOdevAtamalari || []).filter(
    (a) =>
      !silinenOdevler.has(a.odevId) &&
      !silinenKullanicilar.has(a.ogrenciId) &&
      !silinenSiniflar.has(a.sinifId)
  );

  fs.writeFileSync(DB_YOLU, JSON.stringify(db, null, 2), "utf8");
  return { kullanici: silinenKullanicilar.size, ogretmen: silinenOgretmenler.size };
}

/* ----------------------------- 2) ana akış ----------------------------- */

async function main() {
  const temizlik = eskiDemoKayitlariTemizle();
  console.log(
    `[temizlik] Eski demo kayıtları silindi → öğrenci: ${temizlik.kullanici}, öğretmen: ${temizlik.ogretmen}`
  );

  /* --- Sağlık kontrolü --- */
  const saglik = await istek("/api/health");
  if (!saglik.ok) throw new Error("Sunucu sağlık kontrolü başarısız.");

  /* --- Öğretmenler --- */
  const ogretmenler = {};
  for (const o of OGRETMENLER) {
    const yanit = bekle(
      await istek("/api/ogretmen/kayit", { method: "POST", body: o }),
      `Öğretmen kaydı (${o.eposta})`
    );
    ogretmenler[o.eposta] = { ...o, id: yanit.ogretmen.id, token: yanit.token };
    console.log(`[öğretmen] ${o.ad} ${o.soyad} → ${kullaniciAdi(o.eposta)} (${yanit.ogretmen.id})`);
  }

  /* --- Öğrenciler (e-posta doğrulama kodlu kayıt) --- */
  const ogrenciler = {};
  for (const ogr of OGRENCILER) {
    const kodYanit = bekle(
      await istek("/api/auth/send-code", { method: "POST", body: ogr }),
      `Doğrulama kodu (${ogr.eposta})`
    );
    const yanit = bekle(
      await istek("/api/auth/register", {
        method: "POST",
        body: { ...ogr, dogrulamaKodu: kodYanit.kod },
      }),
      `Öğrenci kaydı (${ogr.eposta})`
    );
    ogrenciler[ogr.eposta] = { ...ogr, id: yanit.kullanici.id, token: yanit.kullanici.token };
    console.log(`[öğrenci] ${ogr.ad} ${ogr.soyad} → ${kullaniciAdi(ogr.eposta)} (${yanit.kullanici.id})`);
  }

  /* --- Sınıflar / gruplar --- */
  const ayse = ogretmenler["ayse.yilmaz@ega.test"];
  const mehmet = ogretmenler["mehmet.kaya@ega.test"];

  const sinif8A = bekle(
    await istek("/api/ogretmen/siniflar", {
      method: "POST",
      token: ayse.token,
      body: {
        ad: "8-A Matematik Grubu",
        seviye: "8",
        aciklama: "8. sınıf matematik grubu – deneme ve ödev takibi",
      },
    }),
    "8-A sınıfı"
  ).sinif;

  const sinif8B = bekle(
    await istek("/api/ogretmen/siniflar", {
      method: "POST",
      token: mehmet.token,
      body: {
        ad: "8-B Türkçe Grubu",
        seviye: "8",
        aciklama: "8. sınıf Türkçe grubu – okuma ve dil bilgisi çalışmaları",
      },
    }),
    "8-B sınıfı"
  ).sinif;

  for (const eposta of ["elif.kaya@ega.test", "emre.demir@ega.test", "zeynep.sahin@ega.test", "mert.celik@ega.test"]) {
    bekle(
      await istek("/api/ogretmen/siniflar/uyeler", {
        method: "POST",
        token: ayse.token,
        body: { sinifId: sinif8A.id, eposta },
      }),
      `8-A üye ekleme (${eposta})`
    );
  }
  for (const eposta of ["selin.arslan@ega.test", "can.aydin@ega.test"]) {
    bekle(
      await istek("/api/ogretmen/siniflar/uyeler", {
        method: "POST",
        token: mehmet.token,
        body: { sinifId: sinif8B.id, eposta },
      }),
      `8-B üye ekleme (${eposta})`
    );
  }
  console.log(
    `[sınıflar] "${sinif8A.ad}" (kod: ${sinif8A.katilimKodu}, 4 öğrenci) · "${sinif8B.ad}" (kod: ${sinif8B.katilimKodu}, 2 öğrenci)`
  );

  /* --- Ödev / sınav içerikleri --- */
  const odevCebir = {
    baslik: "Cebirsel İfadeler – Ödev 1",
    aciklama: "Cebirsel ifadeler, denklem çözme, doğru-yanlış, boşluk doldurma ve eşleştirme soruları.",
    tur: "odev",
    ders: "Matematik",
    sureDk: 20,
    sinifSeviyesi: "8",
    sorular: [
      coktan(
        "<p>3x + 5 = 20 denkleminde x'in değeri kaçtır?</p>",
        ["3", "4", "5", "6"],
        2,
        "<p>3x = 20 − 5 = 15 olduğundan x = 15 ÷ 3 = <strong>5</strong> olur.</p>"
      ),
      dogruYanlis(
        "<p>Her tam sayı aynı zamanda bir rasyonel sayıdır.</p>",
        "D",
        "<p>Tam sayılar p/1 biçiminde yazılabildiği için rasyoneldir. İfade <strong>doğrudur</strong>.</p>"
      ),
      bosluk(
        "<p>Bir sayının 4 katının 7 fazlası 27 ise bu sayı <strong>____</strong> olur.</p>",
        ["5"],
        "<p>4x + 7 = 27 → 4x = 20 → x = <strong>5</strong></p>"
      ),
      eslestirme(
        "<p>Aşağıdaki cebirsel ifadeleri sözel karşılıklarıyla eşleştiriniz.</p>",
        [
          ["2x + 3", "Bir sayının 2 katının 3 fazlası"],
          ["x²", "Bir sayının karesi"],
          ["3(x − 1)", "Bir sayının 1 eksiğinin 3 katı"],
        ]
      ),
      kisaCevap(
        "<p>5x − 2 = 3x + 8 denkleminde x kaçtır?</p>",
        "5",
        "<p>5x − 3x = 8 + 2 → 2x = 10 → x = <strong>5</strong></p>"
      ),
    ],
  };

  const denemeMatematik = {
    baslik: "Matematik Deneme Sınavı – 1",
    aciklama: "Üslü ifadeler, kareköklü ifadeler, veri analizi, olasılık ve alan hesabı.",
    tur: "deneme",
    ders: "Matematik",
    sureDk: 30,
    sinifSeviyesi: "8",
    sorular: [
      coktan(
        "<p>2⁴ · 2³ işleminin sonucu aşağıdakilerden hangisidir?</p>",
        ["2⁶", "2⁷", "2¹²", "4⁷"],
        1,
        "<p>Tabanlar aynı olduğunda üsler toplanır: 2⁴ · 2³ = 2<sup>4+3</sup> = <strong>2⁷</strong></p>"
      ),
      coktan(
        "<p>√72 ifadesi aşağıdakilerden hangisine eşittir?</p>",
        ["2√6", "3√8", "6√2", "8√3"],
        2,
        "<p>√72 = √(36 · 2) = √36 · √2 = <strong>6√2</strong></p>"
      ),
      coktan(
        "<p>Bir zar atıldığında üst yüze gelen sayının asal olma olasılığı kaçtır?</p>",
        ["1/6", "1/3", "1/2", "2/3"],
        2,
        "<p>Zarda asal sayılar 2, 3 ve 5'tir. İstenen durum 3, tüm durumlar 6 → 3/6 = <strong>1/2</strong></p>"
      ),
      coktan(
        "<p>4, 7, 9, 12, 18 sayılarından oluşan veri grubunun ortancası (medyanı) kaçtır?</p>",
        ["7", "9", "10", "12"],
        1,
        "<p>Veriler küçükten büyüğe sıralıdır ve tam ortadaki değer <strong>9</strong>'dur.</p>"
      ),
      coktan(
        "<p>Bir kenar uzunluğu √10 cm olan karenin alanı kaç cm²'dir?</p>",
        ["10", "20", "100", "√20"],
        0,
        "<p>Kare alanı = kenar × kenar = √10 · √10 = <strong>10</strong> cm²</p>"
      ),
    ],
  };

  const calismaSozcuk = {
    baslik: "Sözcükte Anlam – Çalışma Kağıdı",
    aciklama: "Sözcükte anlam, deyimler ve atasözleri.",
    tur: "calisma",
    ders: "Türkçe",
    sureDk: 15,
    sinifSeviyesi: "8",
    sorular: [
      coktan(
        "<p>“Bu konuda <strong>ince</strong> bir düşüncesi olduğunu söyledi.” cümlesinde “ince” sözcüğü hangi anlamda kullanılmıştır?</p>",
        ["Kalın olmayan", "Ayrıntılı, derin", "Narin, zarif", "Özenli"],
        1,
        "<p>“İnce düşünce” ifadesinde sözcük gerçek anlamından uzaklaşarak <strong>ayrıntılı, derin</strong> anlamını kazanmıştır.</p>"
      ),
      dogruYanlis(
        "<p>Deyimler kalıplaşmış söz öbekleridir.</p>",
        "D",
        "<p>Deyimler en az iki sözcükten oluşan, çoğunlukla gerçek anlamından uzaklaşmış kalıplaşmış söz öbekleridir. İfade <strong>doğrudur</strong>.</p>"
      ),
      bosluk(
        "<p>“Damlaya damlaya ____ olur.” atasözünde boş bırakılan yere gelmesi gereken sözcüğü yazınız.</p>",
        ["göl"],
        "<p>Atasözünün doğru biçimi: “Damlaya damlaya <strong>göl</strong> olur.”</p>"
      ),
      kisaCevap(
        "<p>“Kitap okumak” ifadesindeki “okumak” sözcüğü gerçek mi mecaz mı anlamdadır? (gerçek / mecaz)</p>",
        "gerçek",
        "<p>Sözcük burada akla gelen ilk anlamıyla kullanıldığı için <strong>gerçek</strong> anlamdadır.</p>"
      ),
    ],
  };

  const etkinlikParagraf = {
    baslik: "Paragrafta Anlam – Etkinlik",
    aciklama: "Ana fikir, konu ve yardımcı fikir belirleme çalışması.",
    tur: "etkinlik",
    ders: "Türkçe",
    sureDk: 20,
    sinifSeviyesi: "8",
    sorular: [
      coktan(
        "<p>Okumak, insanın kendini tanımasına ve dünyayı daha iyi anlamasına yardımcı olan en önemli alışkanlıklardan biridir. Düzenli okuyan bir insan, olaylara farklı açılardan bakmayı öğrenir; bu da onun düşünme biçimini geliştirir.</p><p>Bu metnin ana fikri aşağıdakilerden hangisidir?</p>",
        [
          "Okuma alışkanlığı kişinin düşünme biçimini geliştirir.",
          "Her insan düzenli olarak kitap okumalıdır.",
          "Okumak zorlu ve uzun bir süreçtir.",
          "Dünyayı anlamanın tek yolu okumaktır.",
        ],
        0,
        "<p>Metinde okumanın düşünme biçimini geliştirdiği vurgulanmaktadır; ana fikir <strong>okuma alışkanlığının düşünme biçimini geliştirdiğidir</strong>.</p>"
      ),
      dogruYanlis(
        "<p>Bir metinde birden fazla yardımcı fikir bulunabilir.</p>",
        "D",
        "<p>Ana fikri destekleyen birden çok yardımcı fikir olabilir. İfade <strong>doğrudur</strong>.</p>"
      ),
      eslestirme(
        "<p>Aşağıdaki kavramları tanımlarıyla eşleştiriniz.</p>",
        [
          ["Ana fikir", "Metinde anlatılmak istenen temel mesaj"],
          ["Konu", "Metinde üzerinde durulan olay, durum ya da varlık"],
          ["Yardımcı fikir", "Ana fikri destekleyen ve açıklayan düşünce"],
        ]
      ),
    ],
  };

  /* --- Ödevleri kaydet + yayınla + ata --- */
  async function odevOlustur(kaydet, token, sinifId, etiket) {
    const kayit = bekle(
      await istek("/api/ogretmen/odevler", { method: "POST", token, body: kaydet }),
      `Ödev kaydı (${kaydet.baslik})`
    );
    const atama = bekle(
      await istek("/api/ogretmen/odevler/ata", {
        method: "POST",
        token,
        body: { odevId: kayit.odev.odevId ?? kayit.odev.id, sinifIdler: [sinifId] },
      }),
      `Ödev atama (${kaydet.baslik})`
    );
    console.log(`[${etiket}] "${kaydet.baslik}" → ${atama.atamaSayisi} öğrenciye atandı`);
    return {
      id: kayit.odev.odevId ?? kayit.odev.id,
      baslik: kaydet.baslik,
      atamaSayisi: atama.atamaSayisi,
      soruSayisi: kayit.odev.soruSayisi,
      ders: kaydet.ders,
    };
  }

  const odev1 = await odevOlustur(odevCebir, ayse.token, sinif8A.id, "ödev");
  const odev2 = await odevOlustur(denemeMatematik, ayse.token, sinif8A.id, "deneme");
  const odev3 = await odevOlustur(calismaSozcuk, mehmet.token, sinif8B.id, "çalışma");
  const odev4 = await odevOlustur(etkinlikParagraf, mehmet.token, sinif8B.id, "etkinlik");

  /* --- Örnek teslimler --- */
  // 1) Elif Kaya → "Cebirsel İfadeler – Ödev 1": 4 doğru, 1 yanlış (ilk soruyu yanlış işaretler)
  const elif = ogrenciler["elif.kaya@ega.test"];
  const elifOdevler = bekle(
    await istek("/api/ogrenci/odevler", { token: elif.token }),
    "Elif ödev listesi"
  ).atamalar;
  const elifAtama = elifOdevler.find((a) => a.baslik === odevCebir.baslik && a.durum === "atanmis");
  const cebirDetay = bekle(
    await istek(`/api/ogretmen/odevler?id=${encodeURIComponent(odev1.id)}`, { token: ayse.token }),
    "Cebir ödev detayı"
  ).odev;
  const elifCevaplar = dogruCevaplar(cebirDetay.sorular);
  const ilkSoru = cebirDetay.sorular[0];
  const yanlisSecenek = ilkSoru.secenekler.find((s) => s.id !== ilkSoru.dogru);
  elifCevaplar[ilkSoru.id] = yanlisSecenek.id;
  const elifSonuc = bekle(
    await istek("/api/ogrenci/odevler/gonder", {
      method: "POST",
      token: elif.token,
      body: { atamaId: elifAtama.atamaId, cevaplar: elifCevaplar },
    }),
    "Elif ödev gönderimi"
  ).sonuc;
  console.log(
    `[teslim] Elif Kaya → "${odevCebir.baslik}": ${elifSonuc.dogru} doğru, ${elifSonuc.yanlis} yanlış, puan ${elifSonuc.puan}`
  );

  // 2) Selin Arslan → "Sözcükte Anlam – Çalışma Kağıdı": tamamı doğru
  const selin = ogrenciler["selin.arslan@ega.test"];
  const selinOdevler = bekle(
    await istek("/api/ogrenci/odevler", { token: selin.token }),
    "Selin ödev listesi"
  ).atamalar;
  const selinAtama = selinOdevler.find((a) => a.baslik === calismaSozcuk.baslik && a.durum === "atanmis");
  const sozcukDetay = bekle(
    await istek(`/api/ogretmen/odevler?id=${encodeURIComponent(odev3.id)}`, { token: mehmet.token }),
    "Sözcükte anlam detayı"
  ).odev;
  const selinCevaplar = dogruCevaplar(sozcukDetay.sorular);
  const selinSonuc = bekle(
    await istek("/api/ogrenci/odevler/gonder", {
      method: "POST",
      token: selin.token,
      body: { atamaId: selinAtama.atamaId, cevaplar: selinCevaplar },
    }),
    "Selin ödev gönderimi"
  ).sonuc;
  console.log(
    `[teslim] Selin Arslan → "${calismaSozcuk.baslik}": ${selinSonuc.dogru} doğru, ${selinSonuc.yanlis} yanlış, puan ${selinSonuc.puan}`
  );

  /* --- Özet dosyası (PDF üretici bu dosyayı okur) --- */
  const ozet = {
    olusturmaTarihi: new Date().toISOString(),
    sunucu: TABAN,
    ogretmenParolasi: OGRETMEN_PAROLA,
    ogrenciParolasi: OGRENCI_PAROLA,
    ogretmenler: OGRETMENLER.map((o) => ({
      ad: o.ad,
      soyad: o.soyad,
      kullaniciAdi: kullaniciAdi(o.eposta),
      eposta: o.eposta,
      parola: o.parola,
      brans: o.brans,
      okul: o.okul,
      siniflar: o.eposta === ayse.eposta ? [sinif8A.ad] : [sinif8B.ad],
    })),
    ogrenciler: OGRENCILER.map((o) => ({
      ad: o.ad,
      soyad: o.soyad,
      kullaniciAdi: kullaniciAdi(o.eposta),
      eposta: o.eposta,
      parola: o.parola,
      sinif:
        ["elif.kaya@ega.test", "emre.demir@ega.test", "zeynep.sahin@ega.test", "mert.celik@ega.test"].includes(o.eposta)
          ? sinif8A.ad
          : sinif8B.ad,
    })),
    siniflar: [
      { ad: sinif8A.ad, seviye: sinif8A.seviye, kod: sinif8A.katilimKodu, ogretmen: "Ayşe Yılmaz", ogrenciSayisi: 4 },
      { ad: sinif8B.ad, seviye: sinif8B.seviye, kod: sinif8B.katilimKodu, ogretmen: "Mehmet Kaya", ogrenciSayisi: 2 },
    ],
    odevler: [
      { ...odev1, ogretmen: "Ayşe Yılmaz", tur: "Ödev" },
      { ...odev2, ogretmen: "Ayşe Yılmaz", tur: "Deneme Sınavı" },
      { ...odev3, ogretmen: "Mehmet Kaya", tur: "Çalışma Kağıdı" },
      { ...odev4, ogretmen: "Mehmet Kaya", tur: "Etkinlik" },
    ],
    teslimler: [
      { ogrenci: "Elif Kaya", odev: odevCebir.baslik, dogru: elifSonuc.dogru, yanlis: elifSonuc.yanlis, bos: elifSonuc.bos, puan: elifSonuc.puan },
      { ogrenci: "Selin Arslan", odev: calismaSozcuk.baslik, dogru: selinSonuc.dogru, yanlis: selinSonuc.yanlis, bos: selinSonuc.bos, puan: selinSonuc.puan },
    ],
  };
  fs.mkdirSync(path.dirname(OZET_YOLU), { recursive: true });
  fs.writeFileSync(OZET_YOLU, JSON.stringify(ozet, null, 2), "utf8");

  console.log(`\nTamamlandı. Özet: ${OZET_YOLU}`);
  console.log("Öğretmen girişi: /ogretmen/giris/ · Öğrenci girişi: /giris/");
}

main().catch((e) => {
  console.error("HATA:", e.message);
  process.exit(1);
});
