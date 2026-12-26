using EgaLgs.Api;
using EgaLgs.Api.Database;
using EgaLgs.Api.Models;

// 5180 portunu meşgul eden eski bir arka plan EgaLgs.Api işlemi varsa otomatik sonlandır
if (!args.Contains("--self-test") && File.Exists("/usr/sbin/lsof"))
{
    try
    {
        var myPid = Environment.ProcessId;
        var psi = new System.Diagnostics.ProcessStartInfo("/usr/sbin/lsof", "-ti :5180")
        {
            RedirectStandardOutput = true,
            UseShellExecute = false,
            CreateNoWindow = true
        };
        using var proc = System.Diagnostics.Process.Start(psi);
        if (proc != null)
        {
            var cikti = proc.StandardOutput.ReadToEnd();
            proc.WaitForExit(2000);
            var temizlendi = false;
            foreach (var satir in cikti.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            {
                if (int.TryParse(satir, out var pid) && pid > 0 && pid != myPid)
                {
                    Console.WriteLine($"[EGA PORT TEMİZLEYİCİ] 5180 portunu kullanan eski işlem (PID: {pid}) kapatılıyor...");
                    try
                    {
                        System.Diagnostics.Process.GetProcessById(pid).Kill(true);
                    }
                    catch
                    {
                        System.Diagnostics.Process.Start("/bin/kill", $"-9 {pid}")?.WaitForExit(1000);
                    }
                    temizlendi = true;
                }
            }
            if (temizlendi)
            {
                Thread.Sleep(450);
            }
        }
    }
    catch
    {
        // ignore port cleanup error
    }
}

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton<OracleSqlRepository>();
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.AllowAnyOrigin()
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

var app = builder.Build();

// Başlangıçta OracleSqlRepository ve tüm tabloları (JSON + SQLite + SQL Log) anında hazırla
var baslangicRepo = app.Services.GetRequiredService<OracleSqlRepository>();
Console.WriteLine("[EGA ORACLE SQL] Veritabanı motoru ve 14 tablo başarıyla başlatıldı.");

if (args.Contains("--self-test"))
{
    var (regOk, regMsg, _) = baslangicRepo.KullaniciKayitOl(new KayitIstekDto
    {
        Ad = "Test",
        Soyad = "Öğrenci",
        Eposta = $"test_{Guid.NewGuid():N}@egalgs.com",
        Parola = "Parola123!",
        HedefPuan = 480,
        HedefGunlukSoru = 45
    });
    Console.WriteLine($"[SELF-TEST] Register: {regOk} - {regMsg}");
    if (!regOk) Environment.Exit(1);
    Console.WriteLine("[SELF-TEST] Oracle SQL Repository verified successfully!");
    return;
}

app.UseCors();

// Statik ön yüz dosyalarını (wwwroot) sun
app.UseDefaultFiles();
app.UseStaticFiles();

// ============================================================================
// ORACLE SQL REST API UÇ NOKTALARI (/api/...)
// ============================================================================

app.MapGet("/api/health", (OracleSqlRepository repo) =>
{
    return Results.Ok(repo.VeritabaniDurumu());
});

app.MapPost("/api/auth/send-code", (OtpGonderIstekDto istek, OracleSqlRepository repo) =>
{
    var (ok, mesaj, kod, smtpGonderildi) = repo.DogrulamaKoduGonder(istek);
    if (!ok)
        return Results.BadRequest(new { ok = false, mesaj });
    return Results.Ok(new { ok = true, mesaj, kod, smtpGonderildi });
});

app.MapPost("/api/auth/register", (KayitIstekDto istek, OracleSqlRepository repo) =>
{
    var (ok, mesaj, kullanici) = repo.KullaniciKayitOl(istek);
    if (!ok)
        return Results.BadRequest(new { ok = false, mesaj });
    return Results.Ok(new { ok = true, mesaj, kullanici });
});

app.MapPost("/api/auth/login", (GirisIstekDto istek, OracleSqlRepository repo) =>
{
    var (ok, mesaj, kullanici, veri) = repo.KullaniciGirisYap(istek);
    if (!ok)
        return Results.BadRequest(new { ok = false, mesaj });
    return Results.Ok(new { ok = true, mesaj, kullanici, veri });
});

app.MapPost("/api/progress/sync", (SenkronIstekDto istek, OracleSqlRepository repo) =>
{
    repo.IlerlemeSenkronizeEt(istek);
    return Results.Ok(new { ok = true, mesaj = "Oracle SQL senkronizasyonu tamamlandı." });
});

app.MapPost("/api/exams", (DenemeKayitIstekDto istek, OracleSqlRepository repo) =>
{
    repo.DenemeSonucKaydet(istek);
    return Results.Ok(new { ok = true, mesaj = "Deneme sonucu EGA_DENEME_SONUCLARI tablosuna kaydedildi." });
});

// ============================================================================
// ÖĞRETMEN PANELİ — /api/ogretmen/...
// (Next.js app/api/ogretmen/** ile birebir aynı yollar, durum kodları ve JSON biçimleri)
// ============================================================================

app.MapPost("/api/ogretmen/giris", (OgretmenGirisIstekDto istek, OracleSqlRepository repo) =>
    ApiYardimci.Sonuc(repo.OgretmenGirisYap(istek)));

app.MapPost("/api/ogretmen/kayit", (OgretmenKayitIstekDto istek, OracleSqlRepository repo) =>
    ApiYardimci.Sonuc(repo.OgretmenKayitOl(istek)));

app.MapGet("/api/ogretmen/ben", (HttpRequest req, OracleSqlRepository repo) =>
    ApiYardimci.Sonuc(repo.OgretmenBen(ApiYardimci.TokenAl(req))));

app.MapDelete("/api/ogretmen/ben", (HttpRequest req, OracleSqlRepository repo) =>
{
    repo.OgretmenCikisYap(ApiYardimci.TokenAl(req));
    return Results.Json(new Dictionary<string, object?> { ["ok"] = true });
});

app.MapPost("/api/ogretmen/cikis", (HttpRequest req, OracleSqlRepository repo) =>
    ApiYardimci.Sonuc(repo.OgretmenCikisYap(ApiYardimci.TokenAl(req))));

app.MapGet("/api/ogretmen/ozet", (HttpRequest req, OracleSqlRepository repo) =>
    ApiYardimci.Sonuc(repo.OgretmenOzet(ApiYardimci.TokenAl(req))));

// --- ödevler ---

app.MapGet("/api/ogretmen/odevler", (HttpRequest req, OracleSqlRepository repo) =>
{
    var oturum = repo.OgretmenOturumBul(ApiYardimci.TokenAl(req));
    if (oturum == null) return ApiYardimci.Sonuc(IslemSonucu.Yetkisiz());
    var ogretmenId = oturum.Value.Ogretmen.OgretmenId;
    var id = req.Query["id"].ToString();
    if (!string.IsNullOrEmpty(id))
    {
        var odev = repo.OdevGetir(ogretmenId, id);
        if (odev == null) return ApiYardimci.Hata("Ödev bulunamadı.", 404);
        return Results.Json(new Dictionary<string, object?> { ["ok"] = true, ["odev"] = odev });
    }
    return Results.Json(new Dictionary<string, object?>
    {
        ["ok"] = true,
        ["odevler"] = repo.OdevleriGetir(ogretmenId)
    });
});

app.MapPost("/api/ogretmen/odevler", (HttpRequest req, OdevKayitIstekDto istek, OracleSqlRepository repo) =>
{
    var oturum = repo.OgretmenOturumBul(ApiYardimci.TokenAl(req));
    if (oturum == null) return ApiYardimci.Sonuc(IslemSonucu.Yetkisiz());
    return ApiYardimci.Sonuc(repo.OdevKaydet(oturum.Value.Ogretmen.OgretmenId, istek));
});

app.MapMethods("/api/ogretmen/odevler", new[] { "PATCH" }, (HttpRequest req, OdevDurumIstekDto istek, OracleSqlRepository repo) =>
{
    var oturum = repo.OgretmenOturumBul(ApiYardimci.TokenAl(req));
    if (oturum == null) return ApiYardimci.Sonuc(IslemSonucu.Yetkisiz());
    return ApiYardimci.Sonuc(repo.OdevDurumGuncelle(oturum.Value.Ogretmen.OgretmenId, istek));
});

app.MapDelete("/api/ogretmen/odevler", (HttpRequest req, OracleSqlRepository repo) =>
{
    var oturum = repo.OgretmenOturumBul(ApiYardimci.TokenAl(req));
    if (oturum == null) return ApiYardimci.Sonuc(IslemSonucu.Yetkisiz());
    var id = req.Query["id"].ToString();
    return ApiYardimci.Sonuc(repo.OdevSil(oturum.Value.Ogretmen.OgretmenId, id));
});

app.MapPost("/api/ogretmen/odevler/ata", (HttpRequest req, OdevAtaIstekDto istek, OracleSqlRepository repo) =>
{
    var oturum = repo.OgretmenOturumBul(ApiYardimci.TokenAl(req));
    if (oturum == null) return ApiYardimci.Sonuc(IslemSonucu.Yetkisiz());
    return ApiYardimci.Sonuc(repo.OdevAta(oturum.Value.Ogretmen.OgretmenId, istek));
});

app.MapGet("/api/ogretmen/odevler/sonuclar", (HttpRequest req, OracleSqlRepository repo) =>
{
    var oturum = repo.OgretmenOturumBul(ApiYardimci.TokenAl(req));
    if (oturum == null) return ApiYardimci.Sonuc(IslemSonucu.Yetkisiz());
    var odevId = req.Query["odevId"].ToString();
    var sonuclar = repo.OdevSonuclari(oturum.Value.Ogretmen.OgretmenId, odevId);
    if (sonuclar == null) return ApiYardimci.Hata("Ödev bulunamadı.", 404);
    return Results.Json(new Dictionary<string, object?> { ["ok"] = true, ["sonuclar"] = sonuclar });
});

// --- öğrenciler ---

app.MapGet("/api/ogretmen/ogrenciler", (HttpRequest req, OracleSqlRepository repo) =>
{
    var oturum = repo.OgretmenOturumBul(ApiYardimci.TokenAl(req));
    if (oturum == null) return ApiYardimci.Sonuc(IslemSonucu.Yetkisiz());
    var ogretmenId = oturum.Value.Ogretmen.OgretmenId;
    var id = req.Query["id"].ToString();
    if (!string.IsNullOrEmpty(id))
        return ApiYardimci.Sonuc(repo.OgrenciDetayGetir(ogretmenId, id));
    var sinifId = req.Query["sinifId"].ToString();
    var q = req.Query["q"].ToString();
    return Results.Json(new Dictionary<string, object?>
    {
        ["ok"] = true,
        ["ogrenciler"] = repo.OgrencileriGetir(
            ogretmenId,
            string.IsNullOrEmpty(sinifId) ? null : sinifId,
            string.IsNullOrEmpty(q) ? null : q)
    });
});

// --- sınıflar / gruplar ---

app.MapGet("/api/ogretmen/siniflar", (HttpRequest req, OracleSqlRepository repo) =>
{
    var oturum = repo.OgretmenOturumBul(ApiYardimci.TokenAl(req));
    if (oturum == null) return ApiYardimci.Sonuc(IslemSonucu.Yetkisiz());
    return Results.Json(new Dictionary<string, object?>
    {
        ["ok"] = true,
        ["siniflar"] = repo.SiniflariGetir(oturum.Value.Ogretmen.OgretmenId)
    });
});

app.MapPost("/api/ogretmen/siniflar", (HttpRequest req, SinifIstekDto istek, OracleSqlRepository repo) =>
{
    var oturum = repo.OgretmenOturumBul(ApiYardimci.TokenAl(req));
    if (oturum == null) return ApiYardimci.Sonuc(IslemSonucu.Yetkisiz());
    return ApiYardimci.Sonuc(repo.SinifOlustur(oturum.Value.Ogretmen.OgretmenId, istek));
});

app.MapMethods("/api/ogretmen/siniflar", new[] { "PATCH" }, (HttpRequest req, SinifIstekDto istek, OracleSqlRepository repo) =>
{
    var oturum = repo.OgretmenOturumBul(ApiYardimci.TokenAl(req));
    if (oturum == null) return ApiYardimci.Sonuc(IslemSonucu.Yetkisiz());
    return ApiYardimci.Sonuc(repo.SinifGuncelle(oturum.Value.Ogretmen.OgretmenId, istek));
});

app.MapDelete("/api/ogretmen/siniflar", (HttpRequest req, OracleSqlRepository repo) =>
{
    var oturum = repo.OgretmenOturumBul(ApiYardimci.TokenAl(req));
    if (oturum == null) return ApiYardimci.Sonuc(IslemSonucu.Yetkisiz());
    var id = req.Query["id"].ToString();
    return ApiYardimci.Sonuc(repo.SinifSil(oturum.Value.Ogretmen.OgretmenId, id));
});

app.MapPost("/api/ogretmen/siniflar/uyeler", (HttpRequest req, SinifUyeIstekDto istek, OracleSqlRepository repo) =>
{
    var oturum = repo.OgretmenOturumBul(ApiYardimci.TokenAl(req));
    if (oturum == null) return ApiYardimci.Sonuc(IslemSonucu.Yetkisiz());
    return ApiYardimci.Sonuc(repo.SinifaOgrenciEkle(oturum.Value.Ogretmen.OgretmenId, istek));
});

// DELETE gövdesi Minimal API'de otomatik bağlanamadığı için istek gövdesi elle okunur.
app.MapDelete("/api/ogretmen/siniflar/uyeler", async (HttpRequest req, OracleSqlRepository repo) =>
{
    var oturum = repo.OgretmenOturumBul(ApiYardimci.TokenAl(req));
    if (oturum == null) return ApiYardimci.Sonuc(IslemSonucu.Yetkisiz());
    SinifUyeIstekDto? istek;
    try
    {
        istek = await req.ReadFromJsonAsync<SinifUyeIstekDto>();
    }
    catch
    {
        return ApiYardimci.Hata("Öğrenci çıkarılamadı.", 500);
    }
    if (istek == null) return ApiYardimci.Hata("Öğrenci çıkarılamadı.", 500);
    return ApiYardimci.Sonuc(repo.SiniftanOgrenciCikar(oturum.Value.Ogretmen.OgretmenId, istek));
});

// ============================================================================
// ÖĞRENCİ ÖDEVLERİ + SINIF KATILIMI — /api/ogrenci/...
// ============================================================================

app.MapGet("/api/ogrenci/odevler", (HttpRequest req, OracleSqlRepository repo) =>
    ApiYardimci.Sonuc(repo.OgrenciOdevleri(ApiYardimci.TokenAl(req))));

app.MapPost("/api/ogrenci/odevler/gonder", (HttpRequest req, OdevGonderIstekDto istek, OracleSqlRepository repo) =>
    ApiYardimci.Sonuc(repo.OgrenciOdevGonder(ApiYardimci.TokenAl(req), istek)));

app.MapPost("/api/ogrenci/sinif/katil", (HttpRequest req, SinifaKatilIstekDto istek, OracleSqlRepository repo) =>
    ApiYardimci.Sonuc(repo.OgrenciSinifaKatil(ApiYardimci.TokenAl(req), istek.Kod)));

// Canlı Oracle SQL Veritabanı Konsolu (/api/oracle-console)
app.MapGet("/api/oracle-console", (OracleSqlRepository repo) =>
{
    var durumJson = System.Text.Json.JsonSerializer.Serialize(repo.VeritabaniDurumu(), new System.Text.Json.JsonSerializerOptions
    {
        WriteIndented = true
    });
    var html = $$"""
    <!DOCTYPE html>
    <html lang="tr">
    <head>
      <meta charset="utf-8" />
      <title>EGA · Oracle SQL Veritabanı Yönetim Konsolu (Rider)</title>
      <style>
        body { background:#08080a; color:#f3f3f4; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; padding: 32px; margin: 0; }
        .head { display:flex; align-items:center; justify-content:space-between; border-bottom:2px solid #ffd400; padding-bottom:16px; margin-bottom:24px; }
        .badge { background:#ffd400; color:#08080a; padding:6px 12px; font-weight:800; font-size:13px; }
        a.btn { background:#ffd400; color:#08080a; padding:10px 16px; text-decoration:none; font-weight:800; }
        pre { background:#121215; border:1px solid #2a2a30; padding:20px; overflow-x:auto; font-size:13px; line-height:1.6; color:#3ddc97; }
      </style>
    </head>
    <body>
      <div class="head">
        <div>
          <span class="badge">ORACLE SQL · EGA_ADMIN SCHEMA</span>
          <h1 style="margin:10px 0 0;font-size:24px;">EGA LGS Hazırlık — Canlı Oracle SQL Veritabanı Konsolu</h1>
        </div>
        <a class="btn" href="/">← Uygulamaya Dön</a>
      </div>
      <p>Aşağıda <code>EGA_KULLANICILAR</code>, <code>EGA_OTURUMLAR</code>, <code>EGA_COZULEN_SORULAR</code>, <code>EGA_GUNLUK_AKTIVITE</code>, <code>EGA_DENEME_SONUCLARI</code> ve <code>EGA_KULLANICI_ROZETLERI</code> tablolarının anlık durumu ve yürütülen son Oracle SQL sorguları yer almaktadır:</p>
      <pre>{{System.Net.WebUtility.HtmlEncode(durumJson)}}</pre>
    </body>
    </html>
    """;
    return Results.Content(html, "text/html; charset=utf-8");
});

app.Run();
