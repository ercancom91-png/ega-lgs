import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * GitHub Pages (statik) tarayıcı içi demo sunucusu için tohum verisi üretir.
 *
 * Kaynak: EgaLgs.Rider/src/EgaLgs.Api/Database/egalgs_oracle_storage.json
 * Yalnızca @ega.test demo hesaplarına ait kayıtlar dışa aktarılır; gerçek
 * kullanıcı hesapları/parola özetleri ve oturumlar pakete dahil edilmez.
 * Çıktı: lib/tarayiciDemoVeri.json
 */
const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const depoYolu = path.join(
  kok,
  "EgaLgs.Rider",
  "src",
  "EgaLgs.Api",
  "Database",
  "egalgs_oracle_storage.json"
);
const ciktiYolu = path.join(kok, "lib", "tarayiciDemoVeri.json");

const db = JSON.parse(fs.readFileSync(depoYolu, "utf8"));
const demoMu = (eposta) => String(eposta || "").trim().toLowerCase().endsWith("@ega.test");

const kullanicilar = (db.egaKullanicilar || []).filter((k) => demoMu(k.eposta));
const ogretmenler = (db.egaOgretmenler || []).filter((o) => demoMu(o.eposta));
const kullaniciIdSet = new Set(kullanicilar.map((k) => k.kullaniciId));
const ogretmenIdSet = new Set(ogretmenler.map((o) => o.ogretmenId));

const siniflar = (db.egaSiniflar || []).filter((s) => ogretmenIdSet.has(s.ogretmenId));
const sinifIdSet = new Set(siniflar.map((s) => s.sinifId));
const sinifOgrenciler = (db.egaSinifOgrenciler || []).filter(
  (u) => sinifIdSet.has(u.sinifId) && kullaniciIdSet.has(u.ogrenciId)
);
const odevler = (db.egaOdevler || []).filter((d) => ogretmenIdSet.has(d.ogretmenId));
const odevIdSet = new Set(odevler.map((d) => d.odevId));
const odevAtamalari = (db.egaOdevAtamalari || []).filter(
  (a) => odevIdSet.has(a.odevId) && kullaniciIdSet.has(a.ogrenciId)
);

const tohum = {
  egaKullanicilar: kullanicilar,
  egaOturumlar: [],
  egaCozulenSorular: (db.egaCozulenSorular || []).filter((s) =>
    kullaniciIdSet.has(s.kullaniciId)
  ),
  egaGunlukAktivite: (db.egaGunlukAktivite || []).filter((g) =>
    kullaniciIdSet.has(g.kullaniciId)
  ),
  egaDenemeSonuclari: (db.egaDenemeSonuclari || []).filter((d) =>
    kullaniciIdSet.has(d.kullaniciId)
  ),
  egaKullaniciRozetleri: (db.egaKullaniciRozetleri || []).filter((r) =>
    kullaniciIdSet.has(r.kullaniciId)
  ),
  egaDogrulamaKodlari: [],
  egaOgretmenler: ogretmenler,
  egaOgretmenOturumlar: [],
  egaSiniflar: siniflar,
  egaSinifOgrenciler: sinifOgrenciler,
  egaOdevler: odevler,
  egaOdevAtamalari: odevAtamalari,
};

fs.writeFileSync(ciktiYolu, JSON.stringify(tohum, null, 2) + "\n", "utf8");
const ozet = Object.fromEntries(
  Object.entries(tohum).map(([k, v]) => [k, Array.isArray(v) ? v.length : 0])
);
console.log("[EGA TARAYICI TOHUM]", path.relative(kok, ciktiYolu), JSON.stringify(ozet));
