# EGA · LGS Hazırlık Platformu

MEB'in **çıkmış LGS denemeleri (2018–2025)** ve ÖDSGM çalışma kitaplarından derlenen soru bankasıyla hazırlanan, **Supabase Auth** ve **Oracle Autonomous Database** senkronizasyon destekli profesyonel LGS hazırlık platformu.

## Özellikler

- **Çıkmış Denemeler (2018–2025)** — İki oturumlu (sözel 50/75 dk, sayısal 40/80 dk) gerçek sınav simülasyonu; orijinal kitapçıklardan aktarılmış soru görselleri, grafikler, tablolar ve şekilli şıklar; resmî puanlama formülü (ham puan = doğru − yanlış/3, katsayılar 4/1, TASP 100–500).
- **Görselli & Maddelendirilmiş Soru Düzeni** — 1.800+ resmi soru görseli (`public/gorseller/`) otomatik kırpılıp optimize edilmiş WebP formatında sorulara entegre edilmiştir. Maddelendirilmiş öncüller (`•`, `I, II, III`, `1. Adım`) alt alta, soru kökleri (`Buna göre...`) ise ayrı paragraf olarak sunulur.
- **Deneme Üret & Test Çöz** — Ders, konu, soru sayısı ve süre seçerek özel deneme veya konu testi kurma; anında geri bildirim ve çözüm.
- **MEB Çalışma Kitapları** — ÖDSGM kitaplarının ünite ve tema bazlı interaktif testleri.
- **Giriş Yap & Kayıt Ol (`/giris`)** — **Supabase Auth** ve **Oracle Database** (`db/supabase_schema.sql`, `db/oracle_schema.sql`) entegrasyonu ile kullanıcı kaydı, oturum açma, profil fotoğrafı yükleme ve bulut senkronizasyonu.
- **Profil, Hedefler & Rozetler (`/profil`)** —
  - **Profil Kartı & Fotoğraf:** Profil fotoğrafı yükleme/değiştirme/kaldırma (256×256 otomatik kırpma ve sıkıştırma).
  - **İnteraktif Hedef Seçimi:** Profil kartının hemen altında yer alan Hedefler bölümünde doğrudan **Hedef Puan (100–500)** ve **Günlük Soru Hedefi** seçimi.
  - **Rozetler & Denemelerim:** Kazanılan başarı rozetleri ve geçmiş deneme sonuçları.
  - **Hesap & Kimlik Ayarları:** Rozetler bölümünün altında yalnızca İsim, Soyisim, E-posta, Parola/Uygulama Kilidi ve Hesap Silme yönetimi.
- **Tam Responsive Tasarım** — Masaüstü, tablet ve mobil cihazlar için uyarlanmış esnek ızgara yapısı ve mobil çekmece menüsü.

## Veritabanı Kurulumu (Supabase & Oracle DB)

1. `.env.example` dosyasını `.env.local` olarak kopyalayın ve bağlantı bilgilerinizi girin:
   - `NEXT_PUBLIC_SUPABASE_URL` ve `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase Auth & PostgreSQL)
   - `NEXT_PUBLIC_ORACLE_ORDS_URL`, `ORACLE_DB_USER`, `ORACLE_DB_PASSWORD`, `ORACLE_DB_CONNECT_STRING` (Oracle Autonomous Database)
2. Tablo ve prosedür şemalarını veritabanınızda çalıştırın:
   - Supabase SQL Editor: [`db/supabase_schema.sql`](file:///Users/ercan/Documents/Qoder/lgs-hazirlik/db/supabase_schema.sql)
   - Oracle SQL Developer / Autonomous DB Actions: [`db/oracle_schema.sql`](file:///Users/ercan/Documents/Qoder/lgs-hazirlik/db/oracle_schema.sql)

## Geliştirme ve Derleme

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # Üretim derlemesi (out/)
```

## Demo / Test Hesapları

Giriş ve öğretmen paneli hem sunucu modunda (`npm run dev` ya da Rider C# API: `http://localhost:5180`) hem de **GitHub Pages** statik sitesinde çalışır. GitHub Pages yalnızca statik dosya sunduğu için orada API bulunmaz; aynı iş mantığı tarayıcı içindeki demo sunucusuyla (`lib/tarayiciSunucu.ts`) yürütülür ve veriler o tarayıcının `localStorage` alanında (`ega.lgs.tarayici.depo.v1`) saklanır. Tarayıcıdaki demo verisini sıfırlamak için site verilerini temizlemeniz yeterlidir.

Hazır demo hesapları:

| Rol | Ad Soyad | Kullanıcı Adı | Parola | Sınıf / Branş |
|---|---|---|---|---|
| Öğretmen | Ayşe Yılmaz | `ayse.yilmaz` | `Ogretmen2026!` | Matematik · 8-A Matematik Grubu |
| Öğretmen | Mehmet Kaya | `mehmet.kaya` | `Ogretmen2026!` | Türkçe · 8-B Türkçe Grubu |
| Öğrenci | Elif Kaya | `elif.kaya` | `Ogrenci2026!` | 8-A Matematik Grubu |
| Öğrenci | Emre Demir | `emre.demir` | `Ogrenci2026!` | 8-A Matematik Grubu |
| Öğrenci | Zeynep Şahin | `zeynep.sahin` | `Ogrenci2026!` | 8-A Matematik Grubu |
| Öğrenci | Mert Çelik | `mert.celik` | `Ogrenci2026!` | 8-A Matematik Grubu |
| Öğrenci | Selin Arslan | `selin.arslan` | `Ogrenci2026!` | 8-B Türkçe Grubu |
| Öğrenci | Can Aydın | `can.aydin` | `Ogrenci2026!` | 8-B Türkçe Grubu |

- Girişte **kullanıcı adı** (e-postanın `@` öncesi) veya tam e-posta kullanılabilir. Öğretmen ve öğrenci hesapları ayrıdır: öğretmen kullanıcı adı öğrenci girişinde **"Böyle bir öğrenci yok."**, öğrenci kullanıcı adı öğretmen girişinde **"Böyle bir öğretmen hesabı yok."** hatası verir.
- Öğrenci girişi: `/giris/` · Öğretmen girişi: `/ogretmen/giris/`
- Demo hesapları, sınıfları (katılım kodlarıyla), ödev/deneme içeriklerini ve örnek teslimleri sıfırdan üretmek için: `node tools/demo-kullanicilar.mjs` (eski `@ega.test` kayıtlarını temizler, gerçek hesaplara dokunmaz).
- Tarayıcı içi demo sunucusunun tohum verisini (yalnızca `@ega.test` hesapları) Rider deposundan yeniden üretmek için: `node tools/tarayici-demo-veri.mjs` → `lib/tarayiciDemoVeri.json`. Tohum değiştikten sonra tarayıcılardaki eski demo deposunun yenilenmesi için `lib/oracleTarayici.ts` içindeki `DEMO_SURUM` değerini artırın.
- Giriş bilgileri PDF'i: `EGA-Test-Kullanicilari.pdf` — yeniden üretmek için: `/usr/bin/python3 tools/test-kullanicilari-pdf.py`
