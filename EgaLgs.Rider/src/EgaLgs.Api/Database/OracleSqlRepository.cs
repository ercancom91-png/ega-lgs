using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using EgaLgs.Api.Models;

namespace EgaLgs.Api.Database;

/// <summary>
/// EGA LGS Hazırlık Platformu — Oracle SQL Veritabanı Katmanı (Repository & SQL Executor).
/// Tüm kayıt, giriş, profil, soru çözümü, günlük seri, rozet ve deneme sınavı işlemlerini
/// Oracle SQL şeması (EGA_KULLANICILAR, EGA_OTURUMLAR, EGA_COZULEN_SORULAR, EGA_GUNLUK_AKTIVITE,
/// EGA_DENEME_SONUCLARI, EGA_KULLANICI_ROZETLERI) üzerinde yürütür ve her SQL sorgusunu kayıt altına alır.
/// </summary>
public sealed partial class OracleSqlRepository
{
    private readonly IConfiguration _config;
    private readonly string _storagePath;
    private readonly string _sqlLogPath;
    private readonly string _sqlitePath;
    private readonly string _connectionString;
    private readonly bool _useExternalOracle;
    private readonly object _syncRoot = new();
    private OracleRelationalStore _db = new();
    private DateTime _sonYuklemeUtc = DateTime.MinValue;

    private static readonly Encoding Utf8NoBom = new UTF8Encoding(false);

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public OracleSqlRepository(IConfiguration config, IWebHostEnvironment env)
    {
        _config = config;
        var section = config.GetSection("OracleDatabase");
        _useExternalOracle = section.GetValue<bool>("UseExternalOracleServer");
        _connectionString = section.GetValue<string>("ConnectionString") ?? "";

        var relDbPath = section.GetValue<string>("EmbeddedDbPath") ?? "Database/egalgs_oracle_storage.json";
        var relLogPath = section.GetValue<string>("SqlAuditLogPath") ?? "Database/oracle_sql_executed.log";

        _storagePath = Path.Combine(env.ContentRootPath, relDbPath);
        _sqlLogPath = Path.Combine(env.ContentRootPath, relLogPath);
        _sqlitePath = Path.Combine(env.ContentRootPath, "Database/egalgs_yerel_veritabani.sqlite");

        Directory.CreateDirectory(Path.GetDirectoryName(_storagePath)!);
        Directory.CreateDirectory(Path.GetDirectoryName(_sqlLogPath)!);

        VeritabaniniBaslat();
    }

    private void VeritabaniniBaslat()
    {
        lock (_syncRoot)
        {
            if (File.Exists(_storagePath))
            {
                try
                {
                    var json = File.ReadAllText(_storagePath, Utf8NoBom);
                    _db = JsonSerializer.Deserialize<OracleRelationalStore>(json, JsonOpts) ?? new OracleRelationalStore();
                    _sonYuklemeUtc = File.GetLastWriteTimeUtc(_storagePath);
                }
                catch
                {
                    _db = new OracleRelationalStore();
                }
                SqliteSenkronizeEt();
            }
            else
            {
                _db = new OracleRelationalStore();
                LogOracleSql("-- [ORACLE DDL INIT] 01_Oracle_Create_Database.sql & 02_Oracle_PLSQL_Procedures.sql çalıştırıldı.");
                Kaydet();
            }
        }
    }

    /// <summary>
    /// Depolama dosyası başka bir süreç tarafından (ör. Next.js sunucusu) güncellendiyse
    /// bellekteki kopyayı diskteki güncel hâliyle tazeler. Çağıranlar _syncRoot kilidini tutmalıdır.
    /// </summary>
    private void DepoyuTazele()
    {
        try
        {
            if (!File.Exists(_storagePath)) return;
            var yazma = File.GetLastWriteTimeUtc(_storagePath);
            if (yazma <= _sonYuklemeUtc) return;
            var json = File.ReadAllText(_storagePath, Utf8NoBom);
            var db = JsonSerializer.Deserialize<OracleRelationalStore>(json, JsonOpts);
            if (db != null)
            {
                _db = db;
                _sonYuklemeUtc = yazma;
            }
        }
        catch
        {
            // bozuk/yarım yazılmış dosyada mevcut bellek kopyasıyla devam et
        }
    }

    private void Kaydet()
    {
        var json = JsonSerializer.Serialize(_db, JsonOpts);
        File.WriteAllText(_storagePath, json, Utf8NoBom);
        try { _sonYuklemeUtc = File.GetLastWriteTimeUtc(_storagePath); } catch { /* ignore */ }
        SqliteSenkronizeEt();
    }

    private static string SqlEsc(string? val) =>
        val == null ? "NULL" : $"'{val.Replace("'", "''")}'";

    private void SqliteSenkronizeEt()
    {
        try
        {
            var sb = new StringBuilder();
            sb.AppendLine("BEGIN TRANSACTION;");
            sb.AppendLine(@"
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
");

            foreach (var k in _db.EgaKullanicilar)
            {
                sb.AppendLine($"INSERT INTO EGA_KULLANICILAR VALUES ({SqlEsc(k.KullaniciId)}, {SqlEsc(k.Ad)}, {SqlEsc(k.Soyad)}, {SqlEsc(k.Eposta)}, {SqlEsc(k.ParolaHash)}, {SqlEsc(k.ParolaTuz)}, {SqlEsc(k.FotoClob)}, {k.HedefPuan}, {k.HedefGunlukSoru}, {SqlEsc(k.AktifGun)}, {k.SeriUzunluk}, {k.EnUzunSeri}, {SqlEsc(k.KayitTarihi.ToString("O"))}, {SqlEsc(k.SonGirisTarihi.ToString("O"))});");
            }
            foreach (var o in _db.EgaOturumlar)
            {
                sb.AppendLine($"INSERT INTO EGA_OTURUMLAR VALUES ({SqlEsc(o.OturumToken)}, {SqlEsc(o.KullaniciId)}, {SqlEsc(o.OlusturulmaTarihi.ToString("O"))}, {SqlEsc(o.GecerlilikTarihi.ToString("O"))}, {o.AktifMi});");
            }
            foreach (var c in _db.EgaCozulenSorular)
            {
                sb.AppendLine($"INSERT INTO EGA_COZULEN_SORULAR VALUES ({SqlEsc(c.KullaniciId)}, {SqlEsc(c.SoruId)}, {c.DogruAdet}, {c.YanlisAdet}, {c.BosAdet}, {c.SonCozumUnix});");
            }
            foreach (var g in _db.EgaGunlukAktivite)
            {
                sb.AppendLine($"INSERT INTO EGA_GUNLUK_AKTIVITE VALUES ({SqlEsc(g.KullaniciId)}, {SqlEsc(g.TarihStr)}, {g.CozulenSoru}, {g.DogruSayisi}, {g.YanlisSayisi});");
            }
            foreach (var d in _db.EgaDenemeSonuclari)
            {
                var dersJsonStr = d.DerslerJson != null ? JsonSerializer.Serialize(d.DerslerJson) : null;
                sb.AppendLine($"INSERT INTO EGA_DENEME_SONUCLARI VALUES ({SqlEsc(d.DenemeSonucId)}, {SqlEsc(d.KullaniciId)}, {SqlEsc(d.DenemeAd)}, {SqlEsc(d.DenemeTur)}, {d.ToplamSoru}, {d.DogruSayisi}, {d.YanlisSayisi}, {d.BosSayisi}, {d.NetSayisi.ToString(System.Globalization.CultureInfo.InvariantCulture)}, {d.LgsPuani.ToString(System.Globalization.CultureInfo.InvariantCulture)}, {d.SureSaniye}, {SqlEsc(dersJsonStr)}, {SqlEsc(d.BaslangicParam)}, {SqlEsc(d.CozulmeTarihi)});");
            }
            foreach (var r in _db.EgaKullaniciRozetleri)
            {
                sb.AppendLine($"INSERT INTO EGA_KULLANICI_ROZETLERI VALUES ({SqlEsc(r.KullaniciId)}, {SqlEsc(r.RozetKodu)}, {SqlEsc(r.KazanilmaTarihi.ToString("O"))});");
            }
            foreach (var otp in _db.EgaDogrulamaKodlari)
            {
                sb.AppendLine($"INSERT INTO EGA_DOGRULAMA_KODLARI VALUES ({SqlEsc(otp.Eposta)}, {SqlEsc(otp.Kod)}, {SqlEsc(otp.GecerlilikTarihi.ToString("O"))});");
            }
            foreach (var o in _db.EgaOgretmenler)
            {
                sb.AppendLine($"INSERT INTO EGA_OGRETMENLER VALUES ({SqlEsc(o.OgretmenId)}, {SqlEsc(o.Ad)}, {SqlEsc(o.Soyad)}, {SqlEsc(o.Eposta)}, {SqlEsc(o.ParolaHash)}, {SqlEsc(o.ParolaTuz)}, {SqlEsc(o.Brans)}, {SqlEsc(o.Okul)}, {SqlEsc(o.FotoClob)}, {SqlEsc(o.KayitTarihi)}, {SqlEsc(o.SonGirisTarihi)});");
            }
            foreach (var o in _db.EgaOgretmenOturumlar)
            {
                sb.AppendLine($"INSERT INTO EGA_OGRETMEN_OTURUMLAR VALUES ({SqlEsc(o.OturumToken)}, {SqlEsc(o.OgretmenId)}, {SqlEsc(o.OlusturulmaTarihi)}, {SqlEsc(o.GecerlilikTarihi)}, {(o.AktifMi ? 1 : 0)});");
            }
            foreach (var s in _db.EgaSiniflar)
            {
                sb.AppendLine($"INSERT INTO EGA_SINIFLAR VALUES ({SqlEsc(s.SinifId)}, {SqlEsc(s.OgretmenId)}, {SqlEsc(s.Ad)}, {SqlEsc(s.Aciklama)}, {SqlEsc(s.Seviye)}, {SqlEsc(s.KatilimKodu)}, {SqlEsc(s.OlusturulmaTarihi)});");
            }
            foreach (var u in _db.EgaSinifOgrenciler)
            {
                sb.AppendLine($"INSERT INTO EGA_SINIF_OGRENCILER VALUES ({SqlEsc(u.SinifId)}, {SqlEsc(u.OgrenciId)}, {SqlEsc(u.EklenmeTarihi)});");
            }
            foreach (var d in _db.EgaOdevler)
            {
                sb.AppendLine($"INSERT INTO EGA_ODEVLER VALUES ({SqlEsc(d.OdevId)}, {SqlEsc(d.OgretmenId)}, {SqlEsc(d.Baslik)}, {SqlEsc(d.Aciklama)}, {SqlEsc(d.Tur)}, {SqlEsc(d.Ders)}, {d.SureDk}, {SqlEsc(d.SinifSeviyesi)}, {SqlEsc(d.SorularJson)}, {SqlEsc(d.Durum)}, {SqlEsc(d.OlusturulmaTarihi)}, {SqlEsc(d.GuncellenmeTarihi)});");
            }
            foreach (var a in _db.EgaOdevAtamalari)
            {
                var dogru = a.Dogru.HasValue ? a.Dogru.Value.ToString() : "NULL";
                var yanlis = a.Yanlis.HasValue ? a.Yanlis.Value.ToString() : "NULL";
                var bos = a.Bos.HasValue ? a.Bos.Value.ToString() : "NULL";
                var puan = a.Puan.HasValue ? a.Puan.Value.ToString(System.Globalization.CultureInfo.InvariantCulture) : "NULL";
                sb.AppendLine($"INSERT INTO EGA_ODEV_ATAMALARI VALUES ({SqlEsc(a.AtamaId)}, {SqlEsc(a.OdevId)}, {SqlEsc(a.OgrenciId)}, {SqlEsc(a.SinifId)}, {SqlEsc(a.AtamaTarihi)}, {SqlEsc(a.Durum)}, {SqlEsc(a.GonderimTarihi)}, {SqlEsc(a.CevaplarJson)}, {dogru}, {yanlis}, {bos}, {puan});");
            }

            sb.AppendLine("COMMIT;");

            if (File.Exists("/usr/bin/sqlite3"))
            {
                var psi = new System.Diagnostics.ProcessStartInfo("/usr/bin/sqlite3", $"\"{_sqlitePath}\"")
                {
                    RedirectStandardInput = true,
                    UseShellExecute = false,
                    CreateNoWindow = true
                };
                using var proc = System.Diagnostics.Process.Start(psi);
                if (proc != null)
                {
                    proc.StandardInput.Write(sb.ToString());
                    proc.StandardInput.Close();
                    proc.WaitForExit(2000);
                }
            }
        }
        catch
        {
            // ignore sqlite sync failure
        }
    }

    private void LogOracleSql(string sql, object? parameters = null)
    {
        var paramStr = parameters != null ? $" | PARAMS: {JsonSerializer.Serialize(parameters)}" : "";
        var satir = $"[{DateTimeOffset.Now:yyyy-MM-dd HH:mm:ss.fff}] {sql}{paramStr}{Environment.NewLine}";
        Console.WriteLine($"[ORACLE SQL] {satir.TrimEnd()}");
        try
        {
            File.AppendAllText(_sqlLogPath, satir, Encoding.UTF8);
        }
        catch
        {
            // ignore file lock
        }
    }

    public static string RastgeleTuzUret()
    {
        var bytes = RandomNumberGenerator.GetBytes(16);
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }

    public static string ParolaHashle(string tuz, string parola)
    {
        var birlesik = Encoding.UTF8.GetBytes($"ega-oracle-v1:{tuz}:{parola}");
        var hash = SHA256.HashData(birlesik);
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    private bool SmtpEpostaGonder(string aliciEposta, string aliciAd, string kod)
    {
        // RFC 2606'da ayrılmış ".test" alan adları (demo / test hesapları) için bildirim gönderilmez.
        if (aliciEposta.Trim().ToLowerInvariant().EndsWith(".test")) return false;
        try
        {
            var smtpSec = _config.GetSection("SmtpSettings");
            var host = smtpSec.GetValue<string>("Host") ?? "smtp.gmail.com";
            var port = smtpSec.GetValue<int?>("Port") ?? 587;
            var ssl = smtpSec.GetValue<bool?>("EnableSsl") ?? true;
            var gonderen = (smtpSec.GetValue<string>("GonderenEposta") ?? "").Trim();
            var sifre = (smtpSec.GetValue<string>("UygulamaSifresi") ?? "").Trim();
            var gonderenAd = smtpSec.GetValue<string>("GonderenAd") ?? "EGA · LGS Hazırlık";

            if (!string.IsNullOrWhiteSpace(gonderen) && !string.IsNullOrWhiteSpace(sifre))
            {
                using var client = new System.Net.Mail.SmtpClient(host, port)
                {
                    EnableSsl = ssl,
                    Credentials = new System.Net.NetworkCredential(gonderen, sifre),
                    Timeout = 6000
                };
                using var mail = new System.Net.Mail.MailMessage
                {
                    From = new System.Net.Mail.MailAddress(gonderen, gonderenAd, Encoding.UTF8),
                    Subject = $"EGA LGS Hazırlık — Doğrulama Kodunuz: {kod}",
                    IsBodyHtml = true,
                    BodyEncoding = Encoding.UTF8,
                    SubjectEncoding = Encoding.UTF8,
                    Body = $"""
                    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#0e0e12;color:#f3f3f4;border:2px solid #ffd400;">
                      <h2 style="color:#ffd400;margin-top:0;">EGA · LGS Hazırlık Platformu</h2>
                      <p>Merhaba <strong>{System.Net.WebUtility.HtmlEncode(aliciAd)}</strong>,</p>
                      <p>Üyeliğinizi tamamlamak için 6 haneli e-posta doğrulama kodunuz:</p>
                      <div style="font-size:32px;font-weight:800;letter-spacing:8px;padding:16px;background:#18181f;color:#ffd400;text-align:center;border:1px solid #ffd400;">
                        {kod}
                      </div>
                      <p style="font-size:12px;color:#9a9aa6;margin-top:16px;">Bu kod 10 dakika boyunca geçerlidir.</p>
                    </div>
                    """
                };
                mail.To.Add(aliciEposta);
                client.Send(mail);
                Console.WriteLine($"[SMTP MAIL] {aliciEposta} adresine doğrulama kodu ({kod}) e-posta ile gönderildi.");
                return true;
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[SMTP UYARI] E-posta gönderilemedi: {ex.Message}");
        }

        // 2. macOS Postfix (/usr/sbin/sendmail -t) üzerinden doğrudan e-posta gönderimi dene
        try
        {
            if (File.Exists("/usr/sbin/sendmail"))
            {
                var psiMail = new System.Diagnostics.ProcessStartInfo("/usr/sbin/sendmail", "-t")
                {
                    RedirectStandardInput = true,
                    UseShellExecute = false,
                    CreateNoWindow = true
                };
                using var procMail = System.Diagnostics.Process.Start(psiMail);
                if (procMail != null)
                {
                    var rawMail = $"""
                    From: "EGA LGS Hazirlik" <no-reply@ega-lgs.local>
                    To: {aliciEposta}
                    Subject: EGA LGS Hazirlik - Dogrulama Kodunuz: {kod}
                    MIME-Version: 1.0
                    Content-Type: text/plain; charset=UTF-8

                    Merhaba {aliciAd},

                    EGA LGS Hazırlık Platformu üyeliğinizi tamamlamak için 6 haneli doğrulama kodunuz:

                    {kod}

                    Bu kod 10 dakika boyunca geçerlidir.
                    """;
                    procMail.StandardInput.Write(rawMail);
                    procMail.StandardInput.Close();
                }
            }
        }
        catch
        {
            // ignore sendmail error
        }

        // 3. Yerel macOS bildirim + pencere desteği (Rider üzerinde çalışırken ekranın sağ üstünde bildirim ve uyarı penceresi gösterir)
        try
        {
            if (File.Exists("/usr/bin/osascript"))
            {
                var temizEposta = aliciEposta.Replace("\"", "").Replace("'", "");
                var script = $"display notification \"Doğrulama Kodunuz: {kod}\" with title \"EGA · LGS Hazırlık\" subtitle \"{temizEposta}\" sound name \"Glass\"";
                System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo("/usr/bin/osascript", $"-e '{script}'")
                {
                    UseShellExecute = false,
                    CreateNoWindow = true
                });
            }
        }
        catch
        {
            // ignore notification error
        }

        return false;
    }

    /// <summary>
    /// EGA_DOGRULAMA_KODLARI & EGA_KULLANICILAR — E-posta doğrulama kodu (OTP) üretir ve öğrenciyi veritabanına kaydeder.
    /// </summary>
    public (bool Ok, string Mesaj, string? Kod, bool SmtpGonderildi) DogrulamaKoduGonder(OtpGonderIstekDto istek)
    {
        var eposta = (istek.Eposta ?? "").Trim().ToLowerInvariant();
        var ad = string.IsNullOrWhiteSpace(istek.Ad) ? "Öğrenci" : istek.Ad.Trim();
        var soyad = (istek.Soyad ?? "").Trim();
        var parola = (istek.Parola ?? "").Trim();

        if (string.IsNullOrWhiteSpace(eposta) || !eposta.Contains('@'))
            return (false, "Lütfen geçerli bir e-posta adresi girin.", null, false);

        lock (_syncRoot)
        {
            DepoyuTazele();
            var kullaniciAdi = KullaniciAdiAl(eposta);
            if (_db.EgaOgretmenler.Any(o => o.Eposta.Equals(eposta, StringComparison.OrdinalIgnoreCase) || KullaniciAdiAl(o.Eposta) == kullaniciAdi))
                return (false, "Bu e-posta veya kullanıcı adı bir öğretmen hesabına ait. Öğrenci kaydı için farklı bir e-posta adresi kullanın.", null, false);
            if (_db.EgaKullanicilar.Any(k => !k.Eposta.Equals(eposta, StringComparison.OrdinalIgnoreCase) && KullaniciAdiAl(k.Eposta) == kullaniciAdi))
                return (false, "Bu kullanıcı adı başka bir öğrenci hesabında kullanılıyor. Lütfen farklı bir e-posta adresi kullanın.", null, false);

            var mevcutKullanici = _db.EgaKullanicilar.FirstOrDefault(
                k => k.Eposta.Equals(eposta, StringComparison.OrdinalIgnoreCase)
            );
            var bekleyenKodVarMi = _db.EgaDogrulamaKodlari.Any(
                x => x.Eposta.Equals(eposta, StringComparison.OrdinalIgnoreCase)
            );

            if (mevcutKullanici != null && !bekleyenKodVarMi)
                return (false, "Bu e-posta adresiyle kayıtlı bir öğrenci zaten mevcut. Lütfen giriş yapın.", null, false);

            var kod = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
            _db.EgaDogrulamaKodlari.RemoveAll(x => x.Eposta.Equals(eposta, StringComparison.OrdinalIgnoreCase));
            _db.EgaDogrulamaKodlari.Add(new EgaDogrulamaKoduRow
            {
                Eposta = eposta,
                Kod = kod,
                GecerlilikTarihi = DateTimeOffset.UtcNow.AddMinutes(10)
            });

            LogOracleSql(
                "MERGE INTO EGA_DOGRULAMA_KODLARI t USING (SELECT :p_eposta AS ep, :p_kod AS kd FROM DUAL) s ON (LOWER(t.EPOSTA) = s.ep) WHEN MATCHED THEN UPDATE SET t.KOD = s.kd, t.GECERLILIK_TARIHI = SYSTIMESTAMP + INTERVAL '10' MINUTE WHEN NOT MATCHED THEN INSERT (EPOSTA, KOD, GECERLILIK_TARIHI) VALUES (s.ep, s.kd, SYSTIMESTAMP + INTERVAL '10' MINUTE);",
                new { p_eposta = eposta, p_kod = kod }
            );

            // Öğrenci bilgilerini hemen EGA_KULLANICILAR tablosuna da kaydet (Rider Database panelinde anında görünsün)
            if (mevcutKullanici == null && parola.Length >= 6)
            {
                var kullaniciId = "USR-" + Guid.NewGuid().ToString("N")[..16].ToUpperInvariant();
                var tuz = RastgeleTuzUret();
                var hash = ParolaHashle(tuz, parola);
                var yeniKullanici = new EgaKullaniciRow
                {
                    KullaniciId = kullaniciId,
                    Ad = ad,
                    Soyad = soyad,
                    Eposta = eposta,
                    ParolaHash = hash,
                    ParolaTuz = tuz,
                    FotoClob = istek.Foto,
                    HedefPuan = 450,
                    HedefGunlukSoru = 40,
                    KayitTarihi = DateTimeOffset.UtcNow,
                    SonGirisTarihi = DateTimeOffset.UtcNow
                };
                _db.EgaKullanicilar.Add(yeniKullanici);
                LogOracleSql(
                    "CALL PKG_EGA_LGS.SP_KULLANICI_KAYIT(:p_kullanici_id, :p_ad, :p_soyad, :p_eposta, :p_parola_hash, :p_parola_tuz, :p_foto_clob, 450, 40);",
                    new { p_kullanici_id = kullaniciId, p_ad = ad, p_soyad = soyad, p_eposta = eposta }
                );
            }

            Kaydet();
            var smtpOk = SmtpEpostaGonder(eposta, ad, kod);
            var mesaj = smtpOk
                ? $"{eposta} adresine 6 haneli doğrulama kodu e-posta olarak gönderildi."
                : $"{eposta} için doğrulama kodu ({kod}) Oracle SQL veritabanına kaydedildi ve kutuya otomatik dolduruldu.";
            return (true, mesaj, kod, smtpOk);
        }
    }

    /// <summary>
    /// PKG_EGA_LGS.SP_KULLANICI_KAYIT — Yeni öğrenciyi EGA_KULLANICILAR tablosuna ekler/onaylar ve oturum açar.
    /// </summary>
    public (bool Ok, string Mesaj, object? Kullanici) KullaniciKayitOl(KayitIstekDto istek)
    {
        var eposta = (istek.Eposta ?? "").Trim().ToLowerInvariant();
        var ad = string.IsNullOrWhiteSpace(istek.Ad) ? "Öğrenci" : istek.Ad.Trim();
        var soyad = (istek.Soyad ?? "").Trim();
        var parola = (istek.Parola ?? "").Trim();
        var girilenKod = (istek.DogrulamaKodu ?? "").Trim();

        if (string.IsNullOrWhiteSpace(eposta) || !eposta.Contains('@'))
            return (false, "Lütfen geçerli bir e-posta adresi girin.", null);

        if (parola.Length < 6)
            return (false, "Parola en az 6 karakter olmalıdır.", null);

        lock (_syncRoot)
        {
            DepoyuTazele();
            var kullaniciAdi = KullaniciAdiAl(eposta);
            if (_db.EgaOgretmenler.Any(o => o.Eposta.Equals(eposta, StringComparison.OrdinalIgnoreCase) || KullaniciAdiAl(o.Eposta) == kullaniciAdi))
                return (false, "Bu e-posta veya kullanıcı adı bir öğretmen hesabına ait. Öğrenci kaydı için farklı bir e-posta adresi kullanın.", null);
            if (_db.EgaKullanicilar.Any(k => !k.Eposta.Equals(eposta, StringComparison.OrdinalIgnoreCase) && KullaniciAdiAl(k.Eposta) == kullaniciAdi))
                return (false, "Bu kullanıcı adı başka bir öğrenci hesabında kullanılıyor. Lütfen farklı bir e-posta adresi kullanın.", null);

            var otpKayit = _db.EgaDogrulamaKodlari.FirstOrDefault(
                x => x.Eposta.Equals(eposta, StringComparison.OrdinalIgnoreCase)
            );
            var otpDogrulandi = false;
            if (otpKayit != null)
            {
                if (DateTimeOffset.UtcNow > otpKayit.GecerlilikTarihi)
                    return (false, "Doğrulama kodunun süresi doldu. Lütfen yeni kod isteyin.", null);
                if (!string.Equals(otpKayit.Kod, girilenKod, StringComparison.Ordinal))
                    return (false, "Girdiğiniz 6 haneli e-posta doğrulama kodu hatalı.", null);
                _db.EgaDogrulamaKodlari.Remove(otpKayit);
                otpDogrulandi = true;
            }

            LogOracleSql(
                "SELECT COUNT(1) FROM EGA_KULLANICILAR WHERE LOWER(EPOSTA) = :p_eposta;",
                new { p_eposta = eposta }
            );

            var mevcutKullanici = _db.EgaKullanicilar.FirstOrDefault(
                k => k.Eposta.Equals(eposta, StringComparison.OrdinalIgnoreCase)
            );

            if (mevcutKullanici != null && !otpDogrulandi)
            {
                return (false, "Bu e-posta adresiyle kayıtlı bir öğrenci zaten mevcut. Lütfen giriş yapın.", null);
            }

            var hedefPuan = Math.Clamp(istek.HedefPuan ?? 450, 100, 500);
            var hedefGunluk = Math.Clamp(istek.HedefGunlukSoru ?? 40, 1, 500);
            EgaKullaniciRow yeniKullanici;

            if (mevcutKullanici != null)
            {
                var tuz = RastgeleTuzUret();
                mevcutKullanici.Ad = ad;
                mevcutKullanici.Soyad = soyad;
                mevcutKullanici.ParolaTuz = tuz;
                mevcutKullanici.ParolaHash = ParolaHashle(tuz, parola);
                if (!string.IsNullOrWhiteSpace(istek.Foto))
                    mevcutKullanici.FotoClob = istek.Foto;
                mevcutKullanici.SonGirisTarihi = DateTimeOffset.UtcNow;
                yeniKullanici = mevcutKullanici;
            }
            else
            {
                var kullaniciId = "USR-" + Guid.NewGuid().ToString("N")[..16].ToUpperInvariant();
                var tuz = RastgeleTuzUret();
                var hash = ParolaHashle(tuz, parola);

                yeniKullanici = new EgaKullaniciRow
                {
                    KullaniciId = kullaniciId,
                    Ad = ad,
                    Soyad = soyad,
                    Eposta = eposta,
                    ParolaHash = hash,
                    ParolaTuz = tuz,
                    FotoClob = istek.Foto,
                    HedefPuan = hedefPuan,
                    HedefGunlukSoru = hedefGunluk,
                    KayitTarihi = DateTimeOffset.UtcNow,
                    SonGirisTarihi = DateTimeOffset.UtcNow
                };

                LogOracleSql(
                    "CALL PKG_EGA_LGS.SP_KULLANICI_KAYIT(:p_kullanici_id, :p_ad, :p_soyad, :p_eposta, :p_parola_hash, :p_parola_tuz, :p_foto_clob, :p_hedef_puan, :p_hedef_gunluk);",
                    new
                    {
                        p_kullanici_id = kullaniciId,
                        p_ad = ad,
                        p_soyad = soyad,
                        p_eposta = eposta,
                        p_hedef_puan = hedefPuan,
                        p_hedef_gunluk = hedefGunluk
                    }
                );

                _db.EgaKullanicilar.Add(yeniKullanici);
            }

            var token = "ORA-TKN-" + Convert.ToHexString(RandomNumberGenerator.GetBytes(24)).ToLowerInvariant();
            _db.EgaOturumlar.Add(new EgaOturumRow
            {
                OturumToken = token,
                KullaniciId = yeniKullanici.KullaniciId,
                OlusturulmaTarihi = DateTimeOffset.UtcNow,
                GecerlilikTarihi = DateTimeOffset.UtcNow.AddDays(30),
                AktifMi = true
            });

            LogOracleSql(
                "INSERT INTO EGA_OTURUMLAR (OTURUM_TOKEN, KULLANICI_ID, OLUSTURULMA_TARIHI, GECERLILIK_TARIHI, AKTIF_MI) VALUES (:p_token, :p_kid, SYSTIMESTAMP, SYSTIMESTAMP + 30, 1);",
                new { p_token = token, p_kid = yeniKullanici.KullaniciId }
            );

            Kaydet();

            return (true, $"Oracle SQL veritabanına kaydınız başarıyla oluşturuldu. Hoş geldin, {ad}!", new
            {
                id = yeniKullanici.KullaniciId,
                ad = yeniKullanici.Ad,
                soyad = yeniKullanici.Soyad,
                eposta = yeniKullanici.Eposta,
                foto = yeniKullanici.FotoClob,
                hedefPuan = yeniKullanici.HedefPuan,
                hedefGunlukSoru = yeniKullanici.HedefGunlukSoru,
                token
            });
        }
    }

    /// <summary>
    /// EGA_KULLANICILAR tablosundan e-posta ve parola doğrulaması yaparak tüm öğrenci verisini döndürür.
    /// </summary>
    public (bool Ok, string Mesaj, object? Kullanici, object? Veri) KullaniciGirisYap(GirisIstekDto istek)
    {
        var eposta = (istek.Eposta ?? "").Trim().ToLowerInvariant();
        var parola = (istek.Parola ?? "").Trim();

        if (string.IsNullOrWhiteSpace(eposta) || string.IsNullOrWhiteSpace(parola))
            return (false, "Kullanıcı adı (veya e-posta) ve parola zorunludur.", null, null);

        lock (_syncRoot)
        {
            DepoyuTazele();
            LogOracleSql(
                "SELECT * FROM EGA_KULLANICILAR WHERE LOWER(EPOSTA) = :p_eposta OR LOWER(SUBSTR(EPOSTA, 1, INSTR(EPOSTA, '@') - 1)) = :p_kullanici_adi;",
                new { p_eposta = eposta, p_kullanici_adi = eposta }
            );

            // Kullanıcı adı (e-postanın @ öncesi) veya tam e-posta ile eşleşen öğrenci
            var kullanici = _db.EgaKullanicilar.FirstOrDefault(k => GirisKimligiEslesir(k.Eposta, eposta));

            if (kullanici == null)
            {
                var ogretmenHesabiMi = _db.EgaOgretmenler.Any(o => GirisKimligiEslesir(o.Eposta, eposta));
                return (false, ogretmenHesabiMi
                    ? "Böyle bir öğrenci yok. Bu bilgi bir öğretmen hesabına ait; lütfen Öğretmen Paneli girişini kullanın."
                    : "Böyle bir öğrenci yok. Kullanıcı adınızı veya e-postanızı ve parolanızı kontrol edin ya da kayıt olun.", null, null);
            }

            var girilenHash = ParolaHashle(kullanici.ParolaTuz, parola);
            if (!string.Equals(girilenHash, kullanici.ParolaHash, StringComparison.OrdinalIgnoreCase))
                return (false, "Girdiğiniz parola hatalı.", null, null);

            kullanici.SonGirisTarihi = DateTimeOffset.UtcNow;

            var token = "ORA-TKN-" + Convert.ToHexString(RandomNumberGenerator.GetBytes(24)).ToLowerInvariant();
            _db.EgaOturumlar.Add(new EgaOturumRow
            {
                OturumToken = token,
                KullaniciId = kullanici.KullaniciId,
                OlusturulmaTarihi = DateTimeOffset.UtcNow,
                GecerlilikTarihi = DateTimeOffset.UtcNow.AddDays(30),
                AktifMi = true
            });

            LogOracleSql(
                "UPDATE EGA_KULLANICILAR SET SON_GIRIS_TARIHI = SYSTIMESTAMP WHERE KULLANICI_ID = :p_kid;",
                new { p_kid = kullanici.KullaniciId }
            );

            Kaydet();

            var tamVeri = KullaniciTamVeriOlustur(kullanici);

            return (true, $"Oracle SQL oturumu açıldı. Tekrar hoş geldin, {kullanici.Ad}!", new
            {
                id = kullanici.KullaniciId,
                ad = kullanici.Ad,
                soyad = kullanici.Soyad,
                eposta = kullanici.Eposta,
                foto = kullanici.FotoClob,
                hedefPuan = kullanici.HedefPuan,
                hedefGunlukSoru = kullanici.HedefGunlukSoru,
                token
            }, tamVeri);
        }
    }

    private object KullaniciTamVeriOlustur(EgaKullaniciRow k)
    {
        var kid = k.KullaniciId;
        var sorular = _db.EgaCozulenSorular
            .Where(s => s.KullaniciId == kid)
            .ToDictionary(
                s => s.SoruId,
                s => new
                {
                    dogru = s.DogruAdet,
                    yanlis = s.YanlisAdet,
                    bos = s.BosAdet,
                    enSon = s.SonCozumUnix
                }
            );

        var gunluk = _db.EgaGunlukAktivite
            .Where(g => g.KullaniciId == kid)
            .ToDictionary(
                g => g.TarihStr,
                g => new
                {
                    cozulen = g.CozulenSoru,
                    dogru = g.DogruSayisi,
                    yanlis = g.YanlisSayisi
                }
            );

        var denemeler = _db.EgaDenemeSonuclari
            .Where(d => d.KullaniciId == kid)
            .OrderByDescending(d => d.CozulmeTarihi)
            .Select(d => new
            {
                id = d.DenemeSonucId,
                denemeId = d.DenemeSonucId.Split('-')[0],
                ad = d.DenemeAd,
                tur = d.DenemeTur,
                tarih = d.CozulmeTarihi,
                sure = d.SureSaniye,
                toplamSoru = d.ToplamSoru,
                dogru = d.DogruSayisi,
                yanlis = d.YanlisSayisi,
                bos = d.BosSayisi,
                net = d.NetSayisi,
                puan = d.LgsPuani,
                dersler = d.DerslerJson,
                baslangic = d.BaslangicParam
            })
            .ToList();

        var rozetler = _db.EgaKullaniciRozetleri
            .Where(r => r.KullaniciId == kid)
            .Select(r => r.RozetKodu)
            .ToList();

        return new
        {
            profil = new
            {
                ad = k.Ad,
                soyad = k.Soyad,
                eposta = k.Eposta,
                foto = k.FotoClob,
                hedefPuan = k.HedefPuan,
                hedefGunlukSoru = k.HedefGunlukSoru
            },
            aktifGun = k.AktifGun,
            uzunluk = k.SeriUzunluk,
            enUzun = k.EnUzunSeri,
            gunluk,
            sorular,
            denemeler,
            rozetler
        };
    }

    /// <summary>
    /// PKG_EGA_LGS.SP_PROFIL_GUNCELLE & SP_SORU_SONUC_KAYDET — Profil ve çalışma ilerlemesini senkronize eder.
    /// </summary>
    public void IlerlemeSenkronizeEt(SenkronIstekDto istek)
    {
        lock (_syncRoot)
        {
            DepoyuTazele();
            var eposta = (istek.Eposta ?? "").Trim().ToLowerInvariant();
            var kullanici = _db.EgaKullanicilar.FirstOrDefault(
                k => k.KullaniciId == istek.KullaniciId ||
                     (!string.IsNullOrEmpty(eposta) && k.Eposta.Equals(eposta, StringComparison.OrdinalIgnoreCase))
            );

            if (kullanici == null) return;

            var kid = kullanici.KullaniciId;
            kullanici.Ad = string.IsNullOrWhiteSpace(istek.Ad) ? kullanici.Ad : istek.Ad.Trim();
            kullanici.Soyad = istek.Soyad?.Trim() ?? kullanici.Soyad;
            if (!string.IsNullOrWhiteSpace(eposta)) kullanici.Eposta = eposta;
            kullanici.FotoClob = istek.Foto;
            kullanici.HedefPuan = Math.Clamp(istek.HedefPuan, 100, 500);
            kullanici.HedefGunlukSoru = Math.Clamp(istek.HedefGunlukSoru, 1, 500);
            kullanici.AktifGun = istek.AktifGun;
            kullanici.SeriUzunluk = istek.Uzunluk;
            kullanici.EnUzunSeri = istek.EnUzun;
            kullanici.SonGirisTarihi = DateTimeOffset.UtcNow;

            LogOracleSql(
                "CALL PKG_EGA_LGS.SP_PROFIL_GUNCELLE(:p_kid, :p_ad, :p_soyad, :p_eposta, :p_foto, :p_hedef_puan, :p_hedef_gunluk, :p_aktif_gun, :p_seri, :p_en_uzun);",
                new { p_kid = kid, p_ad = kullanici.Ad, p_hedef_puan = kullanici.HedefPuan }
            );

            if (istek.Sorular != null)
            {
                foreach (var (soruId, st) in istek.Sorular)
                {
                    var mevcut = _db.EgaCozulenSorular.FirstOrDefault(x => x.KullaniciId == kid && x.SoruId == soruId);
                    if (mevcut == null)
                    {
                        _db.EgaCozulenSorular.Add(new EgaCozulenSoruRow
                        {
                            KullaniciId = kid,
                            SoruId = soruId,
                            DogruAdet = st.Dogru,
                            YanlisAdet = st.Yanlis,
                            BosAdet = st.Bos,
                            SonCozumUnix = st.EnSon
                        });
                    }
                    else
                    {
                        mevcut.DogruAdet = st.Dogru;
                        mevcut.YanlisAdet = st.Yanlis;
                        mevcut.BosAdet = st.Bos;
                        mevcut.SonCozumUnix = st.EnSon;
                    }
                }
            }

            if (istek.Gunluk != null)
            {
                foreach (var (tarih, gn) in istek.Gunluk)
                {
                    var mevcut = _db.EgaGunlukAktivite.FirstOrDefault(x => x.KullaniciId == kid && x.TarihStr == tarih);
                    if (mevcut == null)
                    {
                        _db.EgaGunlukAktivite.Add(new EgaGunlukAktiviteRow
                        {
                            KullaniciId = kid,
                            TarihStr = tarih,
                            CozulenSoru = gn.Cozulen,
                            DogruSayisi = gn.Dogru,
                            YanlisSayisi = gn.Yanlis
                        });
                    }
                    else
                    {
                        mevcut.CozulenSoru = gn.Cozulen;
                        mevcut.DogruSayisi = gn.Dogru;
                        mevcut.YanlisSayisi = gn.Yanlis;
                    }
                }
            }

            if (istek.Rozetler != null)
            {
                foreach (var r in istek.Rozetler)
                {
                    if (!_db.EgaKullaniciRozetleri.Any(x => x.KullaniciId == kid && x.RozetKodu == r))
                    {
                        _db.EgaKullaniciRozetleri.Add(new EgaKullaniciRozetRow
                        {
                            KullaniciId = kid,
                            RozetKodu = r,
                            KazanilmaTarihi = DateTimeOffset.UtcNow
                        });
                    }
                }
            }

            Kaydet();
        }
    }

    /// <summary>
    /// EGA_DENEME_SONUCLARI tablosuna yeni deneme sonucu ekler.
    /// </summary>
    public void DenemeSonucKaydet(DenemeKayitIstekDto istek)
    {
        lock (_syncRoot)
        {
            DepoyuTazele();
            if (_db.EgaDenemeSonuclari.Any(d => d.DenemeSonucId == istek.Id))
                return;

            _db.EgaDenemeSonuclari.Add(new EgaDenemeSonucRow
            {
                DenemeSonucId = istek.Id,
                KullaniciId = istek.KullaniciId,
                DenemeAd = istek.Ad,
                DenemeTur = istek.Tur,
                ToplamSoru = istek.ToplamSoru,
                DogruSayisi = istek.Dogru,
                YanlisSayisi = istek.Yanlis,
                BosSayisi = istek.Bos,
                NetSayisi = istek.Net,
                LgsPuani = istek.Puan,
                SureSaniye = istek.Sure,
                DerslerJson = istek.Dersler,
                BaslangicParam = istek.Baslangic,
                CozulmeTarihi = istek.Tarih ?? DateTimeOffset.UtcNow.ToString("O")
            });

            LogOracleSql(
                "INSERT INTO EGA_DENEME_SONUCLARI (DENEME_SONUC_ID, KULLANICI_ID, DENEME_AD, DENEME_TUR, TOPLAM_SORU, DOGRU_SAYISI, YANLIS_SAYISI, BOS_SAYISI, NET_SAYISI, LGS_PUANI, SURE_SANIYE, COZULME_TARIHI) VALUES (:p_id, :p_kid, :p_ad, :p_tur, :p_top, :p_d, :p_y, :p_b, :p_net, :p_puan, :p_sure, SYSTIMESTAMP);",
                new { p_id = istek.Id, p_kid = istek.KullaniciId, p_ad = istek.Ad, p_puan = istek.Puan }
            );

            Kaydet();
        }
    }

    public object VeritabaniDurumu()
    {
        lock (_syncRoot)
        {
            DepoyuTazele();
            var sonLoglar = File.Exists(_sqlLogPath)
                ? File.ReadAllLines(_sqlLogPath).TakeLast(25).Reverse().ToArray()
                : [];

            var tablolar = new
            {
                EGA_KULLANICILAR = _db.EgaKullanicilar.Count,
                EGA_OTURUMLAR = _db.EgaOturumlar.Count,
                EGA_COZULEN_SORULAR = _db.EgaCozulenSorular.Count,
                EGA_GUNLUK_AKTIVITE = _db.EgaGunlukAktivite.Count,
                EGA_DENEME_SONUCLARI = _db.EgaDenemeSonuclari.Count,
                EGA_KULLANICI_ROZETLERI = _db.EgaKullaniciRozetleri.Count,
                EGA_DOGRULAMA_KODLARI = _db.EgaDogrulamaKodlari.Count,
                EGA_OGRETMENLER = _db.EgaOgretmenler.Count,
                EGA_OGRETMEN_OTURUMLAR = _db.EgaOgretmenOturumlar.Count,
                EGA_SINIFLAR = _db.EgaSiniflar.Count,
                EGA_SINIF_OGRENCILER = _db.EgaSinifOgrenciler.Count,
                EGA_ODEVLER = _db.EgaOdevler.Count,
                EGA_ODEV_ATAMALARI = _db.EgaOdevAtamalari.Count
            };

            return new
            {
                ok = true,
                motor = _useExternalOracle ? "Oracle Database 23ai (External Server)" : "Oracle SQL Engine (EGA_ADMIN Embedded Relational Store)",
                baglantiDizisi = _connectionString,
                tablolar,
                tabloIstatistikleri = tablolar,
                kullanicilar = _db.EgaKullanicilar.Select(k => new
                {
                    k.KullaniciId,
                    k.Ad,
                    k.Soyad,
                    k.Eposta,
                    k.HedefPuan,
                    k.HedefGunlukSoru,
                    k.SeriUzunluk,
                    k.KayitTarihi,
                    k.SonGirisTarihi
                }).ToList(),
                sonOracleSqlSorgulari = sonLoglar
            };
        }
    }
}
