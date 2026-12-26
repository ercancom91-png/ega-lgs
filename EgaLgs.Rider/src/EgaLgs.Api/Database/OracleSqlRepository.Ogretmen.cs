using System.Globalization;
using System.Security.Cryptography;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.RegularExpressions;
using EgaLgs.Api.Models;

namespace EgaLgs.Api.Database;

/// <summary>
/// Öğretmen paneli, sınıflar/gruplar, ödev &amp; sınav oluşturucu ve öğrenci ödevleri.
/// lib/ogretmenDb.ts + lib/ogretmenTipleri.ts dosyalarının birebir C# karşılığıdır; aynı
/// egalgs_oracle_storage.json dosyasını okur/yazar (Next.js sunucusuyla ortak veri).
/// </summary>
public sealed partial class OracleSqlRepository
{
    private const int OturumGun = 30;

    private static readonly Regex EpostaRe = new(@"^[^\s@]+@[^\s@]+\.[^\s@]+$", RegexOptions.Compiled);
    private static readonly CultureInfo TrKultur = CultureInfo.GetCultureInfo("tr-TR");

    private static readonly JsonSerializerOptions SoruJsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping
    };

    private static readonly HashSet<string> OdevTurleri = new(StringComparer.Ordinal) { "odev", "etkinlik", "deneme", "calisma" };
    private static readonly HashSet<string> OdevDurumlari = new(StringComparer.Ordinal) { "taslak", "yayinda", "arsiv" };
    private static readonly HashSet<string> SoruTipleri = new(StringComparer.Ordinal)
    {
        "coktan_secmeli", "dogru_yanlis", "bosluk_doldurma", "eslestirme", "kisa_cevap"
    };

    private static readonly string[] DersListesi =
    {
        "Türkçe", "Matematik", "Fen Bilimleri", "T.C. İnkılap Tarihi ve Atatürkçülük",
        "Din Kültürü ve Ahlak Bilgisi", "İngilizce", "Diğer"
    };

    private static readonly string[] HarfDizisi = { "A", "B", "C", "D", "E" };

    /* ----------------------------- ortak yardımcılar ----------------------------- */

    private static string SimdiIso() =>
        DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ", CultureInfo.InvariantCulture);

    private static string YeniToken(string onek) =>
        onek + "-" + Convert.ToHexString(RandomNumberGenerator.GetBytes(24)).ToLowerInvariant();

    private static string YeniId(string onek) =>
        onek + "-" + Convert.ToHexString(RandomNumberGenerator.GetBytes(8)).ToUpperInvariant();

    private static string RastgeleHex(int bayt) =>
        Convert.ToHexString(RandomNumberGenerator.GetBytes(bayt)).ToLowerInvariant();

    private static string Kirp(string? metin, int enFazla)
    {
        var s = metin ?? "";
        return s.Length <= enFazla ? s : s[..enFazla];
    }

    /// <summary>E-postanın "@" öncesi kısmı (kullanıcı adı).</summary>
    public static string KullaniciAdiAl(string? eposta) =>
        (eposta ?? "").Trim().ToLowerInvariant().Split('@')[0];

    /// <summary>Girişte girilen değer (tam e-posta ya da yalnızca kullanıcı adı) kayıtlı e-posta ile eşleşiyor mu?</summary>
    public static bool GirisKimligiEslesir(string? kayitliEposta, string? girilen)
    {
        var kayitli = (kayitliEposta ?? "").Trim().ToLowerInvariant();
        var g = (girilen ?? "").Trim().ToLowerInvariant();
        if (kayitli.Length == 0 || g.Length == 0) return false;
        if (kayitli == g) return true;
        return !g.Contains('@') && KullaniciAdiAl(kayitli) == g;
    }

    private static int Yuvarla(double x) => (int)Math.Floor(x + 0.5);
    private static double YuvarlaYuzde(double x) => Math.Round(x * 100, MidpointRounding.AwayFromZero) / 100;

    /* ----------------------------- güvenli HTML / puanlama ----------------------------- */

    private static readonly Regex YasakliEtiket = new(
        @"</?(script|style|iframe|object|embed|link|meta|base|form|input|button|textarea|select|svg|math|audio|video|source)[^>]*>",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    /// <summary>Öğretmenin zengin metin editöründe ürettiği HTML'i temizler.</summary>
    public static string TemizleHtml(string? html)
    {
        if (string.IsNullOrEmpty(html)) return "";
        var s = html;
        s = Regex.Replace(s, @"<!--[\s\S]*?-->", "");
        s = YasakliEtiket.Replace(s, "");
        s = Regex.Replace(s, @"\son[a-z]+\s*=\s*(""[^""]*""|'[^']*'|[^\s>]+)", "", RegexOptions.IgnoreCase);
        s = Regex.Replace(s, @"(href|src|xlink:href)\s*=\s*([""'])\s*(?:javascript|vbscript|data:text/html)[^""']*\2", "$1=\"#\"", RegexOptions.IgnoreCase);
        s = Regex.Replace(s, @"javascript\s*:", "", RegexOptions.IgnoreCase);
        s = Regex.Replace(s, @"\sstyle\s*=\s*(""[^""]*""|'[^']*')", m =>
        {
            var deger = m.Groups[1].Value;
            var tirnak = deger[0];
            var icerik = deger.Substring(1, deger.Length - 2);
            icerik = Regex.Replace(icerik, @"expression\s*\(", "", RegexOptions.IgnoreCase);
            icerik = Regex.Replace(icerik, @"url\s*\(", "", RegexOptions.IgnoreCase);
            icerik = Regex.Replace(icerik, @"javascript\s*:", "", RegexOptions.IgnoreCase);
            return $" style={tirnak}{icerik}{tirnak}";
        }, RegexOptions.IgnoreCase);
        return s.Trim();
    }

    /// <summary>Güvenli görsel adresi: yalnızca https, http, data:image veya göreli yol.</summary>
    public static string? GuvenliGorselUrl(string? url)
    {
        if (url == null) return null;
        var u = url.Trim();
        if (u.Length == 0) return null;
        if (Regex.IsMatch(u, @"^data:image/(png|jpe?g|webp|gif);base64,", RegexOptions.IgnoreCase)) return u;
        if (Regex.IsMatch(u, @"^https?://", RegexOptions.IgnoreCase)) return u;
        if (Regex.IsMatch(u, @"^/(?!/)")) return u;
        return null;
    }

    public static string HtmlDuzMetin(string? html)
    {
        var s = html ?? "";
        s = Regex.Replace(s, @"<br\s*/?>", " ", RegexOptions.IgnoreCase);
        s = Regex.Replace(s, @"</(p|div|li|h[1-6])>", " ", RegexOptions.IgnoreCase);
        s = Regex.Replace(s, @"<[^>]+>", " ");
        s = Regex.Replace(s, @"&nbsp;", " ", RegexOptions.IgnoreCase);
        s = Regex.Replace(s, @"&amp;", "&", RegexOptions.IgnoreCase);
        s = Regex.Replace(s, @"&lt;", "<", RegexOptions.IgnoreCase);
        s = Regex.Replace(s, @"&gt;", ">", RegexOptions.IgnoreCase);
        s = Regex.Replace(s, @"&quot;", "\"", RegexOptions.IgnoreCase);
        s = Regex.Replace(s, @"\s+", " ").Trim();
        return s;
    }

    public static string TrKucuk(string? metin)
    {
        var s = (metin ?? "").Trim();
        s = Regex.Replace(s, @"\s+", " ");
        return s.ToLower(TrKultur);
    }

    public static List<string> KabulListesi(string? metin)
    {
        var ham = (metin ?? "").Trim();
        if (ham.Length == 0) return new List<string>();
        var parcalar = ham.Contains('|') ? ham.Split('|') : Regex.Split(ham, @"[,\n;]");
        return parcalar.Select(TrKucuk).Where(x => x.Length > 0).ToList();
    }

    private static string JsonDegerMetin(JsonElement e) => e.ValueKind switch
    {
        JsonValueKind.String => e.GetString() ?? "",
        JsonValueKind.Null or JsonValueKind.Undefined => "",
        _ => e.GetRawText()
    };

    private static bool CevapBosMu(OdevSoruDto soru, bool varMi, JsonElement cevap)
    {
        if (!varMi) return true;
        switch (cevap.ValueKind)
        {
            case JsonValueKind.Null:
            case JsonValueKind.Undefined:
                return true;
            case JsonValueKind.String:
                return (cevap.GetString() ?? "").Trim().Length == 0;
            case JsonValueKind.Array:
                return cevap.EnumerateArray().All(c =>
                    c.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined ||
                    JsonDegerMetin(c).Trim().Length == 0);
            case JsonValueKind.Object:
                var vals = cevap.EnumerateObject().ToList();
                return vals.Count == 0 || vals.All(p =>
                    p.Value.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined ||
                    JsonDegerMetin(p.Value).Trim().Length == 0);
            default:
                return false;
        }
    }

    private static bool CevapDerecelendir(OdevSoruDto soru, bool varMi, JsonElement cevap)
    {
        switch (soru.Tip)
        {
            case "coktan_secmeli":
                if (!varMi) return false;
                if (cevap.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined or JsonValueKind.False) return false;
                if (cevap.ValueKind == JsonValueKind.String && (cevap.GetString() ?? "").Length == 0) return false;
                return JsonDegerMetin(cevap) == (soru.Dogru ?? "");
            case "dogru_yanlis":
                if (!varMi || cevap.ValueKind != JsonValueKind.String) return false;
                var v = cevap.GetString();
                return (v == "D" || v == "Y") && v == (soru.Dogru ?? "");
            case "bosluk_doldurma":
            {
                var bosluklar = soru.Bosluklar ?? new();
                if (bosluklar.Count == 0 || !varMi || cevap.ValueKind != JsonValueKind.Array) return false;
                var dizi = cevap.EnumerateArray().ToList();
                for (var i = 0; i < bosluklar.Count; i++)
                {
                    var kabul = KabulListesi(bosluklar[i].Cevaplar);
                    var ogrenciCevap = i < dizi.Count ? TrKucuk(JsonDegerMetin(dizi[i])) : "";
                    if (!kabul.Contains(ogrenciCevap)) return false;
                }
                return true;
            }
            case "kisa_cevap":
            {
                if (!varMi) return false;
                var kabul = KabulListesi(soru.KisaCevaplar);
                return kabul.Contains(TrKucuk(JsonDegerMetin(cevap)));
            }
            case "eslestirme":
            {
                var ciftler = soru.Ciftler ?? new();
                if (ciftler.Count == 0 || !varMi || cevap.ValueKind != JsonValueKind.Object) return false;
                var props = new Dictionary<string, JsonElement>(StringComparer.Ordinal);
                foreach (var p in cevap.EnumerateObject()) props[p.Name] = p.Value;
                foreach (var c in ciftler)
                {
                    var cid = c.Id ?? "";
                    if (!props.TryGetValue(cid, out var secilen)) return false;
                    if (JsonDegerMetin(secilen) != cid) return false;
                }
                return true;
            }
            default:
                return false;
        }
    }

    private static string DogruCevapMetni(OdevSoruDto soru)
    {
        switch (soru.Tip)
        {
            case "coktan_secmeli":
            {
                var secenekler = soru.Secenekler ?? new();
                var idx = secenekler.FindIndex(s => s.Id == soru.Dogru);
                if (idx >= 0 && idx < secenekler.Count)
                {
                    var sec = secenekler[idx];
                    var harf = idx < HarfDizisi.Length ? HarfDizisi[idx] : "?";
                    return $"{harf}) {HtmlDuzMetin(sec.Metin)}";
                }
                return "—";
            }
            case "dogru_yanlis":
                return soru.Dogru == "Y" ? "Yanlış" : "Doğru";
            case "bosluk_doldurma":
                return string.Join(" · ", (soru.Bosluklar ?? new()).Select((b, i) =>
                {
                    var ilk = Regex.Split(b.Cevaplar ?? "", @"[|,]").FirstOrDefault()?.Trim();
                    if (string.IsNullOrEmpty(ilk)) ilk = "—";
                    return $"boşluk {i + 1}: {ilk}";
                }));
            case "eslestirme":
                return string.Join(" · ", (soru.Ciftler ?? new()).Select(c =>
                    $"{(string.IsNullOrEmpty(c.Sol) ? "—" : c.Sol)} → {(string.IsNullOrEmpty(c.Sag) ? "—" : c.Sag)}"));
            case "kisa_cevap":
            {
                var ilk = Regex.Split(soru.KisaCevaplar ?? "", @"[|,]").FirstOrDefault()?.Trim();
                return string.IsNullOrEmpty(ilk) ? "—" : ilk;
            }
            default:
                return "—";
        }
    }

    private static int BoslukIsaretSayisi(string metin)
    {
        if (string.IsNullOrEmpty(metin)) return 0;
        return Regex.Matches(metin, @"_{2,}|={2,}|(?:\.{2,})|…").Count;
    }

    private static string? SoruDogrula(OdevSoruDto? soru, int sira)
    {
        var etiket = $"Soru {sira}";
        if (soru == null || string.IsNullOrEmpty(soru.Tip) || !SoruTipleri.Contains(soru.Tip))
            return $"{etiket}: geçersiz soru tipi.";
        var kok = HtmlDuzMetin(soru.MetinHtml);
        if (kok.Length < 2 && string.IsNullOrWhiteSpace(soru.GorselUrl))
            return $"{etiket}: soru metni boş olamaz.";
        switch (soru.Tip)
        {
            case "coktan_secmeli":
            {
                var secenekler = (soru.Secenekler ?? new()).Where(s => HtmlDuzMetin(s.Metin).Length > 0).ToList();
                if (secenekler.Count < 2) return $"{etiket}: en az 2 seçenek yazılmalı.";
                if (!secenekler.Any(s => s.Id == soru.Dogru)) return $"{etiket}: doğru seçeneği işaretle.";
                return null;
            }
            case "dogru_yanlis":
                return soru.Dogru is "D" or "Y" ? null : $"{etiket}: doğru yanıtı (Doğru/Yanlış) seç.";
            case "bosluk_doldurma":
            {
                var bosluklar = soru.Bosluklar ?? new();
                if (bosluklar.Count < 1) return $"{etiket}: en az 1 boşluk tanımla.";
                if (BoslukIsaretSayisi(kok) != bosluklar.Count)
                    return $"{etiket}: soru metnindeki boşluk işaretleri ile boşluk tanımları uyuşmuyor.";
                if (bosluklar.Any(b => KabulListesi(b.Cevaplar).Count == 0))
                    return $"{etiket}: her boşluk için en az 1 kabul edilen cevap yaz.";
                return null;
            }
            case "eslestirme":
            {
                var ciftler = soru.Ciftler ?? new();
                if (ciftler.Count < 2) return $"{etiket}: en az 2 eşleştirme çifti yaz.";
                if (ciftler.Any(c => string.IsNullOrWhiteSpace(c.Sol) || string.IsNullOrWhiteSpace(c.Sag)))
                    return $"{etiket}: tüm eşleştirme çiftlerinin sol ve sağ alanlarını doldur.";
                return null;
            }
            case "kisa_cevap":
                return KabulListesi(soru.KisaCevaplar).Count > 0 ? null : $"{etiket}: en az 1 kabul edilen cevap yaz.";
            default:
                return $"{etiket}: bilinmeyen soru tipi.";
        }
    }

    private static OdevSoruDto SoruTemizle(OdevSoruDto soru)
    {
        var puan = soru.Puan ?? 10;
        if (double.IsNaN(puan) || puan == 0) puan = 10;
        var temel = new OdevSoruDto
        {
            Id = string.IsNullOrWhiteSpace(soru.Id) ? "s-" + RastgeleHex(4) : soru.Id!.Trim(),
            Tip = soru.Tip,
            MetinHtml = TemizleHtml(soru.MetinHtml),
            Puan = Math.Min(100, Math.Max(1, puan))
        };
        var gorsel = GuvenliGorselUrl(soru.GorselUrl);
        if (gorsel != null) temel.GorselUrl = gorsel;
        var aciklama = TemizleHtml(soru.AciklamaHtml);
        if (aciklama.Length > 0) temel.AciklamaHtml = aciklama;

        if (soru.Tip == "coktan_secmeli")
        {
            var secenekler = (soru.Secenekler ?? new())
                .Select(s => new SecenekDto
                {
                    Id = string.IsNullOrWhiteSpace(s.Id) ? "o-" + RastgeleHex(3) : s.Id!.Trim(),
                    Metin = Kirp(TemizleHtml(s.Metin), 2000)
                })
                .Where(s => HtmlDuzMetin(s.Metin).Length > 0)
                .Take(5)
                .ToList();
            temel.Secenekler = secenekler;
            temel.Dogru = secenekler.Any(s => s.Id == soru.Dogru) ? soru.Dogru : secenekler.FirstOrDefault()?.Id;
        }
        else if (soru.Tip == "dogru_yanlis")
        {
            temel.Dogru = soru.Dogru == "Y" ? "Y" : "D";
        }
        else if (soru.Tip == "bosluk_doldurma")
        {
            temel.Bosluklar = (soru.Bosluklar ?? new())
                .Select(b => new BoslukDto
                {
                    Id = string.IsNullOrWhiteSpace(b.Id) ? "b-" + RastgeleHex(3) : b.Id!.Trim(),
                    Cevaplar = KabulListesi(b.Cevaplar).Count > 0 ? Kirp((b.Cevaplar ?? "").Trim(), 400) : ""
                })
                .Take(12)
                .ToList();
        }
        else if (soru.Tip == "eslestirme")
        {
            temel.Ciftler = (soru.Ciftler ?? new())
                .Select(c => new EslesmeCiftiDto
                {
                    Id = string.IsNullOrWhiteSpace(c.Id) ? "e-" + RastgeleHex(3) : c.Id!.Trim(),
                    Sol = Kirp((c.Sol ?? "").Trim(), 300),
                    Sag = Kirp((c.Sag ?? "").Trim(), 300)
                })
                .Take(12)
                .ToList();
        }
        else if (soru.Tip == "kisa_cevap")
        {
            temel.KisaCevaplar = Kirp((soru.KisaCevaplar ?? "").Trim(), 600);
        }
        return temel;
    }

    private static Dictionary<string, object?> OgrenciSorusuYap(OdevSoruDto soru)
    {
        var puan = soru.Puan ?? 10;
        var temel = new Dictionary<string, object?>
        {
            ["id"] = soru.Id,
            ["tip"] = soru.Tip,
            ["metinHtml"] = TemizleHtml(soru.MetinHtml),
            ["puan"] = puan > 0 ? puan : 10
        };
        var gorsel = GuvenliGorselUrl(soru.GorselUrl);
        if (gorsel != null) temel["gorselUrl"] = gorsel;

        if (soru.Tip == "coktan_secmeli")
        {
            temel["secenekler"] = (soru.Secenekler ?? new())
                .Select(s => new Dictionary<string, object?> { ["id"] = s.Id, ["metin"] = TemizleHtml(s.Metin) })
                .ToList();
        }
        else if (soru.Tip == "bosluk_doldurma")
        {
            temel["boslukSayisi"] = (soru.Bosluklar ?? new()).Count;
        }
        else if (soru.Tip == "eslestirme")
        {
            var ciftler = soru.Ciftler ?? new();
            temel["sol"] = ciftler
                .Select(c => new Dictionary<string, object?> { ["id"] = c.Id, ["metin"] = c.Sol })
                .ToList();
            temel["sag"] = ciftler
                .OrderBy(_ => RandomNumberGenerator.GetInt32(int.MaxValue))
                .Select(c => new Dictionary<string, object?> { ["id"] = c.Id, ["metin"] = c.Sag })
                .ToList();
        }
        return temel;
    }

    private static (List<Dictionary<string, object?>> Inceleme, int Dogru, int Yanlis, int Bos) IncelemeOlustur(
        List<OdevSoruDto> sorular,
        Dictionary<string, JsonElement>? cevaplar)
    {
        int dogru = 0, yanlis = 0, bos = 0;
        var inceleme = new List<Dictionary<string, object?>>();
        var cevapHaritasi = cevaplar ?? new Dictionary<string, JsonElement>();

        foreach (var soru in sorular)
        {
            var id = soru.Id ?? "";
            var varMi = cevapHaritasi.TryGetValue(id, out var cevap);
            var bosMu = CevapBosMu(soru, varMi, cevap);
            var dogruMu = !bosMu && CevapDerecelendir(soru, varMi, cevap);
            if (bosMu) bos++;
            else if (dogruMu) dogru++;
            else yanlis++;

            var puan = soru.Puan ?? 0;
            var gorunum = new Dictionary<string, object?>
            {
                ["id"] = soru.Id,
                ["tip"] = soru.Tip,
                ["metinHtml"] = TemizleHtml(soru.MetinHtml),
                ["puan"] = puan > 0 ? puan : 10,
                ["secenekler"] = (soru.Secenekler ?? new())
                    .Select(s => new Dictionary<string, object?> { ["id"] = s.Id, ["metin"] = TemizleHtml(s.Metin) })
                    .ToList(),
                ["aciklamaHtml"] = TemizleHtml(soru.AciklamaHtml ?? "")
            };
            var gorsel = GuvenliGorselUrl(soru.GorselUrl);
            if (gorsel != null) gorunum["gorselUrl"] = gorsel;
            if (soru.Dogru != null) gorunum["dogru"] = soru.Dogru;
            if (soru.Bosluklar != null)
                gorunum["bosluklar"] = soru.Bosluklar.Select(b => new Dictionary<string, object?> { ["id"] = b.Id, ["cevaplar"] = b.Cevaplar }).ToList();
            if (soru.Ciftler != null)
                gorunum["ciftler"] = soru.Ciftler.Select(c => new Dictionary<string, object?> { ["id"] = c.Id, ["sol"] = c.Sol, ["sag"] = c.Sag }).ToList();
            if (soru.KisaCevaplar != null) gorunum["kisaCevaplar"] = soru.KisaCevaplar;

            inceleme.Add(new Dictionary<string, object?>
            {
                ["soru"] = gorunum,
                ["cevap"] = varMi ? (object?)cevap.Clone() : null,
                ["dogruMu"] = dogruMu,
                ["bosMu"] = bosMu,
                ["dogruCevap"] = DogruCevapMetni(soru)
            });
        }
        return (inceleme, dogru, yanlis, bos);
    }

    private static List<OdevSoruDto> SorulariCoz(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new List<OdevSoruDto>();
        try
        {
            return JsonSerializer.Deserialize<List<OdevSoruDto>>(json, SoruJsonOpts) ?? new List<OdevSoruDto>();
        }
        catch
        {
            return new List<OdevSoruDto>();
        }
    }

    private static string SorulariYaz(List<OdevSoruDto> sorular) =>
        JsonSerializer.Serialize(sorular, SoruJsonOpts);

    /* ----------------------------- öğretmen oturumu ----------------------------- */

    /// <summary>Geçerli öğretmen oturumunu döndürür; yoksa/süresi dolmuşsa null.</summary>
    public (EgaOgretmenRow Ogretmen, string Token)? OgretmenOturumBul(string? tokenHam)
    {
        var token = (tokenHam ?? "").Trim();
        if (token.Length == 0) return null;
        lock (_syncRoot)
        {
            DepoyuTazele();
            var oturum = _db.EgaOgretmenOturumlar.FirstOrDefault(o => o.OturumToken == token && o.AktifMi);
            if (oturum == null) return null;
            if (!DateTimeOffset.TryParse(oturum.GecerlilikTarihi, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var gecerlilik) ||
                gecerlilik < DateTimeOffset.UtcNow) return null;
            var ogretmen = _db.EgaOgretmenler.FirstOrDefault(o => o.OgretmenId == oturum.OgretmenId);
            if (ogretmen == null) return null;
            return (ogretmen, token);
        }
    }

    private static Dictionary<string, object?> OgretmenDto(EgaOgretmenRow o)
    {
        var d = new Dictionary<string, object?>
        {
            ["id"] = o.OgretmenId,
            ["ad"] = o.Ad,
            ["soyad"] = o.Soyad,
            ["eposta"] = o.Eposta,
            ["brans"] = o.Brans ?? "",
            ["okul"] = o.Okul ?? ""
        };
        if (!string.IsNullOrEmpty(o.FotoClob)) d["foto"] = o.FotoClob;
        return d;
    }

    public IslemSonucu OgretmenKayitOl(OgretmenKayitIstekDto istek)
    {
        var ad = (istek.Ad ?? "").Trim();
        var soyad = (istek.Soyad ?? "").Trim();
        var eposta = (istek.Eposta ?? "").Trim().ToLowerInvariant();
        var parola = (istek.Parola ?? "").Trim();
        var brans = (istek.Brans ?? "").Trim();
        var okul = (istek.Okul ?? "").Trim();

        if (ad.Length < 2) return IslemSonucu.Hata("Lütfen adınızı girin.");
        if (soyad.Length < 2) return IslemSonucu.Hata("Lütfen soyadınızı girin.");
        if (!EpostaRe.IsMatch(eposta)) return IslemSonucu.Hata("Lütfen geçerli bir e-posta adresi girin.");
        if (parola.Length < 6) return IslemSonucu.Hata("Parola en az 6 karakter olmalıdır.");

        lock (_syncRoot)
        {
            DepoyuTazele();
            var kullaniciAdi = KullaniciAdiAl(eposta);
            if (_db.EgaKullanicilar.Any(k =>
                    k.Eposta.ToLowerInvariant() == eposta || KullaniciAdiAl(k.Eposta) == kullaniciAdi))
            {
                return IslemSonucu.Hata(
                    "Bu e-posta veya kullanıcı adı bir öğrenci hesabına ait. Öğretmen kaydı için farklı bir e-posta adresi kullanın.");
            }
            if (_db.EgaOgretmenler.Any(o =>
                    o.Eposta.ToLowerInvariant() == eposta || KullaniciAdiAl(o.Eposta) == kullaniciAdi))
            {
                return IslemSonucu.Hata("Bu e-posta veya kullanıcı adıyla kayıtlı bir öğretmen hesabı zaten var. Lütfen giriş yapın.");
            }

            var tuz = RastgeleTuzUret();
            var zaman = SimdiIso();
            var ogretmen = new EgaOgretmenRow
            {
                OgretmenId = YeniId("OGT"),
                Ad = ad,
                Soyad = soyad,
                Eposta = eposta,
                ParolaHash = ParolaHashle(tuz, parola),
                ParolaTuz = tuz,
                Brans = brans,
                Okul = okul,
                FotoClob = GuvenliGorselUrl(istek.Foto),
                KayitTarihi = zaman,
                SonGirisTarihi = zaman
            };
            _db.EgaOgretmenler.Add(ogretmen);

            var token = YeniToken("OGT-TKN");
            _db.EgaOgretmenOturumlar.Add(new EgaOgretmenOturumRow
            {
                OturumToken = token,
                OgretmenId = ogretmen.OgretmenId,
                OlusturulmaTarihi = zaman,
                GecerlilikTarihi = DateTime.UtcNow.AddDays(OturumGun).ToString("yyyy-MM-ddTHH:mm:ss.fffZ", CultureInfo.InvariantCulture),
                AktifMi = true
            });

            LogOracleSql(
                "CALL PKG_EGA_LGS.SP_OGRETMEN_KAYIT(:p_ogretmen_id, :p_ad, :p_soyad, :p_eposta, :p_parola_hash, :p_parola_tuz, :p_brans, :p_okul);",
                new { p_ogretmen_id = ogretmen.OgretmenId, p_eposta = eposta }
            );
            LogOracleSql(
                "INSERT INTO EGA_OGRETMEN_OTURUMLAR (OTURUM_TOKEN, OGRETMEN_ID, OLUSTURULMA_TARIHI, GECERLILIK_TARIHI, AKTIF_MI) VALUES (:p_token, :p_ogretmen_id, SYSTIMESTAMP, SYSTIMESTAMP + 30, 1);",
                new { p_ogretmen_id = ogretmen.OgretmenId }
            );
            Kaydet();

            return IslemSonucu.Basarili(new Dictionary<string, object?>
            {
                ["ok"] = true,
                ["mesaj"] = $"Öğretmen hesabınız oluşturuldu. Hoş geldiniz, {ad} {soyad}!",
                ["ogretmen"] = OgretmenDto(ogretmen),
                ["token"] = token
            });
        }
    }

    public IslemSonucu OgretmenGirisYap(OgretmenGirisIstekDto istek)
    {
        var eposta = (istek.Eposta ?? "").Trim().ToLowerInvariant();
        var parola = (istek.Parola ?? "").Trim();
        if (eposta.Length == 0 || parola.Length == 0)
            return IslemSonucu.Hata("Kullanıcı adı (veya e-posta) ve parola zorunludur.");

        lock (_syncRoot)
        {
            DepoyuTazele();
            LogOracleSql(
                "SELECT OGRETMEN_ID, AD, SOYAD, EPOSTA, PAROLA_HASH, PAROLA_TUZ, BRANS, OKUL FROM EGA_OGRETMENLER WHERE LOWER(EPOSTA) = :p_eposta OR LOWER(SUBSTR(EPOSTA, 1, INSTR(EPOSTA, '@') - 1)) = :p_kullanici_adi;",
                new { p_eposta = eposta, p_kullanici_adi = eposta }
            );
            var ogretmen = _db.EgaOgretmenler.FirstOrDefault(o => GirisKimligiEslesir(o.Eposta, eposta));
            if (ogretmen == null)
            {
                var ogrenciMi = _db.EgaKullanicilar.Any(k => GirisKimligiEslesir(k.Eposta, eposta));
                return IslemSonucu.Hata(ogrenciMi
                    ? "Böyle bir öğretmen hesabı yok. Bu bilgi bir öğrenci hesabına ait; lütfen öğrenci girişini kullanın."
                    : "Böyle bir öğretmen hesabı yok. Lütfen önce öğretmen kaydı oluşturun.");
            }
            if (!string.Equals(ParolaHashle(ogretmen.ParolaTuz, parola), ogretmen.ParolaHash, StringComparison.OrdinalIgnoreCase))
                return IslemSonucu.Hata("Girdiğiniz parola hatalı.");

            var zaman = SimdiIso();
            ogretmen.SonGirisTarihi = zaman;
            var token = YeniToken("OGT-TKN");
            _db.EgaOgretmenOturumlar.Add(new EgaOgretmenOturumRow
            {
                OturumToken = token,
                OgretmenId = ogretmen.OgretmenId,
                OlusturulmaTarihi = zaman,
                GecerlilikTarihi = DateTime.UtcNow.AddDays(OturumGun).ToString("yyyy-MM-ddTHH:mm:ss.fffZ", CultureInfo.InvariantCulture),
                AktifMi = true
            });
            LogOracleSql(
                "UPDATE EGA_OGRETMENLER SET SON_GIRIS_TARIHI = SYSTIMESTAMP WHERE OGRETMEN_ID = :p_id;",
                new { p_id = ogretmen.OgretmenId }
            );
            Kaydet();

            return IslemSonucu.Basarili(new Dictionary<string, object?>
            {
                ["ok"] = true,
                ["mesaj"] = $"Öğretmen oturumu açıldı. Hoş geldiniz, {ogretmen.Ad} {ogretmen.Soyad}!",
                ["ogretmen"] = OgretmenDto(ogretmen),
                ["token"] = token
            });
        }
    }

    public IslemSonucu OgretmenCikisYap(string? token)
    {
        var t = (token ?? "").Trim();
        lock (_syncRoot)
        {
            DepoyuTazele();
            var oturum = _db.EgaOgretmenOturumlar.FirstOrDefault(o => o.OturumToken == t);
            if (oturum != null)
            {
                oturum.AktifMi = false;
                LogOracleSql(
                    "UPDATE EGA_OGRETMEN_OTURUMLAR SET AKTIF_MI = 0 WHERE OTURUM_TOKEN = :p_token;",
                    new { p_token = t }
                );
                Kaydet();
            }
        }
        return IslemSonucu.Basarili(new Dictionary<string, object?>
        {
            ["ok"] = true,
            ["mesaj"] = "Öğretmen oturumu kapatıldı."
        });
    }

    private static Dictionary<string, object?> KimlikAl(EgaOgretmenRow o) => OgretmenDto(o);

    public IslemSonucu OgretmenBen(string? token)
    {
        var oturum = OgretmenOturumBul(token);
        if (oturum == null) return IslemSonucu.Hata("Öğretmen oturumu bulunamadı veya süresi doldu.", 401);
        return IslemSonucu.Basarili(new Dictionary<string, object?>
        {
            ["ok"] = true,
            ["ogretmen"] = KimlikAl(oturum.Value.Ogretmen)
        });
    }

    /* ----------------------------- sınıflar / gruplar ----------------------------- */

    private string KodUret()
    {
        const string harfler = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        for (var deneme = 0; deneme < 40; deneme++)
        {
            var kod = "";
            for (var i = 0; i < 6; i++) kod += harfler[RandomNumberGenerator.GetInt32(0, harfler.Length)];
            if (!_db.EgaSiniflar.Any(s => s.KatilimKodu == kod)) return kod;
        }
        return "EGA" + RandomNumberGenerator.GetInt32(100, 1000);
    }

    private Dictionary<string, object?> SinifOzetYap(EgaSinifRow s)
    {
        var karsilastirici = StringComparer.Create(TrKultur, true);
        var uyeler = _db.EgaSinifOgrenciler
            .Where(u => u.SinifId == s.SinifId)
            .Select(u =>
            {
                var k = _db.EgaKullanicilar.FirstOrDefault(x => x.KullaniciId == u.OgrenciId);
                if (k == null) return null;
                var d = new Dictionary<string, object?>
                {
                    ["id"] = k.KullaniciId,
                    ["ad"] = k.Ad,
                    ["soyad"] = k.Soyad,
                    ["eposta"] = k.Eposta,
                    ["eklenmeTarihi"] = u.EklenmeTarihi
                };
                if (!string.IsNullOrEmpty(k.FotoClob)) d["foto"] = k.FotoClob;
                return d;
            })
            .Where(x => x != null)
            .Select(x => x!)
            .OrderBy(x => $"{x["ad"]} {x["soyad"]}", karsilastirici)
            .ToList();

        return new Dictionary<string, object?>
        {
            ["id"] = s.SinifId,
            ["ad"] = s.Ad,
            ["aciklama"] = s.Aciklama ?? "",
            ["seviye"] = s.Seviye ?? "",
            ["katilimKodu"] = s.KatilimKodu,
            ["olusturulmaTarihi"] = s.OlusturulmaTarihi,
            ["ogrenciSayisi"] = uyeler.Count,
            ["uyeler"] = uyeler
        };
    }

    public List<Dictionary<string, object?>> SiniflariGetir(string ogretmenId)
    {
        lock (_syncRoot)
        {
            DepoyuTazele();
            return _db.EgaSiniflar
                .Where(s => s.OgretmenId == ogretmenId)
                .OrderByDescending(s => s.OlusturulmaTarihi, StringComparer.Ordinal)
                .Select(SinifOzetYap)
                .ToList();
        }
    }

    public IslemSonucu SinifOlustur(string ogretmenId, SinifIstekDto istek)
    {
        var ad = (istek.Ad ?? "").Trim();
        if (ad.Length < 2) return IslemSonucu.Hata("Sınıf / grup adı en az 2 karakter olmalıdır.");
        lock (_syncRoot)
        {
            DepoyuTazele();
            var sinif = new EgaSinifRow
            {
                SinifId = YeniId("SNF"),
                OgretmenId = ogretmenId,
                Ad = Kirp(ad, 80),
                Aciklama = Kirp((istek.Aciklama ?? "").Trim(), 240),
                Seviye = Kirp(string.IsNullOrEmpty((istek.Seviye ?? "").Trim()) ? "8" : istek.Seviye!.Trim(), 12),
                KatilimKodu = KodUret(),
                OlusturulmaTarihi = SimdiIso()
            };
            _db.EgaSiniflar.Add(sinif);
            LogOracleSql(
                "INSERT INTO EGA_SINIFLAR (SINIF_ID, OGRETMEN_ID, AD, ACIKLAMA, SEVIYE, KATILIM_KODU, OLUSTURULMA_TARIHI) VALUES (:p_id, :p_ogretmen, :p_ad, :p_aciklama, :p_seviye, :p_kod, SYSTIMESTAMP);",
                new { p_id = sinif.SinifId, p_ad = sinif.Ad, p_kod = sinif.KatilimKodu }
            );
            Kaydet();
            return IslemSonucu.Basarili(new Dictionary<string, object?>
            {
                ["ok"] = true,
                ["mesaj"] = $"\"{sinif.Ad}\" sınıfı oluşturuldu. Katılım kodu: {sinif.KatilimKodu}",
                ["sinif"] = SinifOzetYap(sinif)
            });
        }
    }

    public IslemSonucu SinifGuncelle(string ogretmenId, SinifIstekDto istek)
    {
        lock (_syncRoot)
        {
            DepoyuTazele();
            var sinif = _db.EgaSiniflar.FirstOrDefault(s => s.SinifId == istek.Id && s.OgretmenId == ogretmenId);
            if (sinif == null) return IslemSonucu.Hata("Sınıf bulunamadı.");
            var ad = (istek.Ad ?? sinif.Ad).Trim();
            if (ad.Length < 2) return IslemSonucu.Hata("Sınıf adı en az 2 karakter olmalıdır.");
            sinif.Ad = Kirp(ad, 80);
            if (istek.Aciklama != null) sinif.Aciklama = Kirp(istek.Aciklama.Trim(), 240);
            if (istek.Seviye != null) sinif.Seviye = Kirp(istek.Seviye.Trim(), 12);
            LogOracleSql(
                "UPDATE EGA_SINIFLAR SET AD = :p_ad, ACIKLAMA = :p_aciklama, SEVIYE = :p_seviye WHERE SINIF_ID = :p_id AND OGRETMEN_ID = :p_ogretmen;",
                new { p_id = sinif.SinifId, p_ad = sinif.Ad }
            );
            Kaydet();
            return IslemSonucu.Basarili(new Dictionary<string, object?>
            {
                ["ok"] = true,
                ["mesaj"] = "Sınıf bilgileri güncellendi.",
                ["sinif"] = SinifOzetYap(sinif)
            });
        }
    }

    public IslemSonucu SinifSil(string ogretmenId, string sinifId)
    {
        lock (_syncRoot)
        {
            DepoyuTazele();
            var sinif = _db.EgaSiniflar.FirstOrDefault(s => s.SinifId == sinifId && s.OgretmenId == ogretmenId);
            if (sinif == null) return IslemSonucu.Hata("Sınıf bulunamadı.");
            _db.EgaSiniflar.RemoveAll(s => s.SinifId == sinifId);
            _db.EgaSinifOgrenciler.RemoveAll(u => u.SinifId == sinifId);
            LogOracleSql(
                "DELETE FROM EGA_SINIFLAR WHERE SINIF_ID = :p_id AND OGRETMEN_ID = :p_ogretmen;CASCADE EGA_SINIF_OGRENCILER",
                new { p_id = sinifId }
            );
            Kaydet();
            return IslemSonucu.Basarili(new Dictionary<string, object?>
            {
                ["ok"] = true,
                ["mesaj"] = $"\"{sinif.Ad}\" sınıfı ve üyelikleri silindi."
            });
        }
    }

    public IslemSonucu SinifaOgrenciEkle(string ogretmenId, SinifUyeIstekDto istek)
    {
        var eposta = (istek.Eposta ?? "").Trim().ToLowerInvariant();
        if (eposta.Length == 0) return IslemSonucu.Hata("Öğrencinin e-posta adresini girin.");
        lock (_syncRoot)
        {
            DepoyuTazele();
            var sinif = _db.EgaSiniflar.FirstOrDefault(s => s.SinifId == istek.SinifId && s.OgretmenId == ogretmenId);
            if (sinif == null) return IslemSonucu.Hata("Sınıf bulunamadı.");
            if (_db.EgaOgretmenler.Any(o => o.Eposta.ToLowerInvariant() == eposta))
            {
                return IslemSonucu.Hata(
                    "Bu e-posta bir öğretmen hesabına ait; öğretmenler sınıfa öğrenci olarak eklenemez.");
            }
            var ogrenci = _db.EgaKullanicilar.FirstOrDefault(k => k.Eposta.ToLowerInvariant() == eposta);
            if (ogrenci == null)
            {
                return IslemSonucu.Hata(
                    "Bu e-posta adresiyle kayıtlı bir öğrenci bulunamadı. Öğrencinin önce EGA'ya kayıt olması veya sınıf katılım kodunu kullanması gerekir.");
            }
            if (_db.EgaSinifOgrenciler.Any(u => u.SinifId == sinif.SinifId && u.OgrenciId == ogrenci.KullaniciId))
            {
                return IslemSonucu.Hata($"{ogrenci.Ad} {ogrenci.Soyad} zaten \"{sinif.Ad}\" sınıfında kayıtlı.");
            }
            _db.EgaSinifOgrenciler.Add(new EgaSinifOgrenciRow
            {
                SinifId = sinif.SinifId,
                OgrenciId = ogrenci.KullaniciId,
                EklenmeTarihi = SimdiIso()
            });
            LogOracleSql(
                "INSERT INTO EGA_SINIF_OGRENCILER (SINIF_ID, OGRENCI_ID, EKLENME_TARIHI) VALUES (:p_sinif, :p_ogrenci, SYSTIMESTAMP);",
                new { p_sinif = sinif.SinifId, p_ogrenci = ogrenci.KullaniciId }
            );
            Kaydet();
            return IslemSonucu.Basarili(new Dictionary<string, object?>
            {
                ["ok"] = true,
                ["mesaj"] = $"{ogrenci.Ad} {ogrenci.Soyad} \"{sinif.Ad}\" sınıfına eklendi.",
                ["sinif"] = SinifOzetYap(sinif)
            });
        }
    }

    public IslemSonucu SiniftanOgrenciCikar(string ogretmenId, SinifUyeIstekDto istek)
    {
        lock (_syncRoot)
        {
            DepoyuTazele();
            var sinif = _db.EgaSiniflar.FirstOrDefault(s => s.SinifId == istek.SinifId && s.OgretmenId == ogretmenId);
            if (sinif == null) return IslemSonucu.Hata("Sınıf bulunamadı.");
            var once = _db.EgaSinifOgrenciler.Count;
            _db.EgaSinifOgrenciler.RemoveAll(u => u.SinifId == sinif.SinifId && u.OgrenciId == istek.OgrenciId);
            if (_db.EgaSinifOgrenciler.Count == once)
                return IslemSonucu.Hata("Öğrenci bu sınıfta bulunamadı.");
            LogOracleSql(
                "DELETE FROM EGA_SINIF_OGRENCILER WHERE SINIF_ID = :p_sinif AND OGRENCI_ID = :p_ogrenci;",
                new { p_sinif = sinif.SinifId, p_ogrenci = istek.OgrenciId }
            );
            Kaydet();
            return IslemSonucu.Basarili(new Dictionary<string, object?>
            {
                ["ok"] = true,
                ["mesaj"] = "Öğrenci sınıftan çıkarıldı.",
                ["sinif"] = SinifOzetYap(sinif)
            });
        }
    }

    private (EgaKullaniciRow Kullanici, EgaOturumRow Oturum)? OgrenciOturumBul(string? tokenHam)
    {
        var token = (tokenHam ?? "").Trim();
        if (token.Length == 0) return null;
        var oturum = _db.EgaOturumlar.FirstOrDefault(o => o.OturumToken == token && o.AktifMi);
        if (oturum == null) return null;
        if (oturum.GecerlilikTarihi < DateTimeOffset.UtcNow) return null;
        var kullanici = _db.EgaKullanicilar.FirstOrDefault(k => k.KullaniciId == oturum.KullaniciId);
        if (kullanici == null) return null;
        return (kullanici, oturum);
    }

    public IslemSonucu OgrenciSinifaKatil(string? token, string? kodHam)
    {
        var kod = (kodHam ?? "").Trim().ToUpperInvariant();
        if (kod.Length == 0) return IslemSonucu.Hata("Katılım kodunu girin.");
        lock (_syncRoot)
        {
            DepoyuTazele();
            var oturum = OgrenciOturumBul(token);
            if (oturum == null)
                return IslemSonucu.Hata("Bu işlem için öğrenci girişi yapmalısınız.", 401);
            var sinif = _db.EgaSiniflar.FirstOrDefault(s => s.KatilimKodu == kod);
            if (sinif == null) return IslemSonucu.Hata("Bu katılım koduna ait bir sınıf bulunamadı.");
            var ogrenciId = oturum.Value.Kullanici.KullaniciId;
            if (_db.EgaSinifOgrenciler.Any(u => u.SinifId == sinif.SinifId && u.OgrenciId == ogrenciId))
            {
                return IslemSonucu.Basarili(new Dictionary<string, object?>
                {
                    ["ok"] = true,
                    ["mesaj"] = $"\"{sinif.Ad}\" sınıfına zaten üyesiniz.",
                    ["sinifAd"] = sinif.Ad
                });
            }
            _db.EgaSinifOgrenciler.Add(new EgaSinifOgrenciRow
            {
                SinifId = sinif.SinifId,
                OgrenciId = ogrenciId,
                EklenmeTarihi = SimdiIso()
            });
            var ogretmen = _db.EgaOgretmenler.FirstOrDefault(o => o.OgretmenId == sinif.OgretmenId);
            LogOracleSql(
                "INSERT INTO EGA_SINIF_OGRENCILER (SINIF_ID, OGRENCI_ID, EKLENME_TARIHI) VALUES (:p_sinif, :p_ogrenci, SYSTIMESTAMP);",
                new { p_sinif = sinif.SinifId, p_ogrenci = ogrenciId }
            );
            Kaydet();
            return IslemSonucu.Basarili(new Dictionary<string, object?>
            {
                ["ok"] = true,
                ["mesaj"] = $"\"{sinif.Ad}\" sınıfına katıldınız.{(ogretmen != null ? $" Öğretmen: {ogretmen.Ad} {ogretmen.Soyad}." : "")}",
                ["sinifAd"] = sinif.Ad
            });
        }
    }

    /* ----------------------------- öğrenci takibi ----------------------------- */

    private Dictionary<string, object?>? OgrenciTakipYap(
        string kullaniciId,
        HashSet<string> ogretmenSinifIdleri,
        HashSet<string> ogretmenOdevIdleri)
    {
        var k = _db.EgaKullanicilar.FirstOrDefault(x => x.KullaniciId == kullaniciId);
        if (k == null) return null;

        var cozulenler = _db.EgaCozulenSorular.Where(s => s.KullaniciId == kullaniciId).ToList();
        int dogru = 0, yanlis = 0, bos = 0;
        long sonCozum = 0;
        foreach (var s in cozulenler)
        {
            dogru += s.DogruAdet;
            yanlis += s.YanlisAdet;
            bos += s.BosAdet;
            if (s.SonCozumUnix > sonCozum) sonCozum = s.SonCozumUnix;
        }
        var cozulenSoru = dogru + yanlis + bos;
        var net = YuvarlaYuzde(dogru - yanlis / 3.0);

        var denemeler = _db.EgaDenemeSonuclari
            .Where(d => d.KullaniciId == kullaniciId)
            .OrderByDescending(d => d.CozulmeTarihi, StringComparer.Ordinal)
            .ToList();
        var enIyiPuan = denemeler.Count > 0 ? denemeler.Max(d => d.LgsPuani) : 0;

        var atamalar = _db.EgaOdevAtamalari
            .Where(a => a.OgrenciId == kullaniciId && ogretmenOdevIdleri.Contains(a.OdevId))
            .ToList();
        var tamamlanan = atamalar.Where(a => a.Durum == "tamamlandi").ToList();

        var siniflar = _db.EgaSinifOgrenciler
            .Where(u => u.OgrenciId == kullaniciId && ogretmenSinifIdleri.Contains(u.SinifId))
            .Select(u => _db.EgaSiniflar.FirstOrDefault(x => x.SinifId == u.SinifId))
            .Where(s => s != null)
            .Select(s => new Dictionary<string, object?> { ["id"] = s!.SinifId, ["ad"] = s.Ad })
            .ToList();

        var aktiviteAdaylari = new List<string>();
        if (sonCozum > 0)
            aktiviteAdaylari.Add(DateTimeOffset.FromUnixTimeSeconds(sonCozum).UtcDateTime
                .ToString("yyyy-MM-ddTHH:mm:ss.fffZ", CultureInfo.InvariantCulture));
        if (denemeler.Count > 0) aktiviteAdaylari.Add(denemeler[0].CozulmeTarihi);
        var ilkGonderim = tamamlanan.FirstOrDefault(a => !string.IsNullOrEmpty(a.GonderimTarihi))?.GonderimTarihi;
        if (!string.IsNullOrEmpty(ilkGonderim)) aktiviteAdaylari.Add(ilkGonderim);
        var sonAktivite = aktiviteAdaylari
            .Where(t => DateTimeOffset.TryParse(t, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out _))
            .OrderBy(t => t, StringComparer.Ordinal)
            .LastOrDefault();

        var d = new Dictionary<string, object?>
        {
            ["id"] = k.KullaniciId,
            ["ad"] = k.Ad,
            ["soyad"] = k.Soyad,
            ["eposta"] = k.Eposta,
            ["kayitTarihi"] = k.KayitTarihi.ToUniversalTime().ToString("O", CultureInfo.InvariantCulture),
            ["sonGirisTarihi"] = k.SonGirisTarihi.ToUniversalTime().ToString("O", CultureInfo.InvariantCulture),
            ["aktifGun"] = string.IsNullOrEmpty(k.AktifGun) ? null : k.AktifGun,
            ["seri"] = k.SeriUzunluk,
            ["cozulenSoru"] = cozulenSoru,
            ["dogru"] = dogru,
            ["yanlis"] = yanlis,
            ["bos"] = bos,
            ["net"] = net,
            ["basariYuzde"] = cozulenSoru > 0 ? Yuvarla((double)dogru / cozulenSoru * 100) : 0,
            ["denemeSayisi"] = denemeler.Count,
            ["enIyiPuan"] = YuvarlaYuzde(enIyiPuan),
            ["sonDenemePuani"] = denemeler.Count > 0 ? (object?)YuvarlaYuzde(denemeler[0].LgsPuani) : null,
            ["atananOdev"] = atamalar.Count,
            ["tamamlananOdev"] = tamamlanan.Count,
            ["sonAktivite"] = sonAktivite,
            ["siniflar"] = siniflar,
            ["sinifIdleri"] = siniflar.Select(s => (string)s["id"]!).ToList()
        };
        if (!string.IsNullOrEmpty(k.FotoClob)) d["foto"] = k.FotoClob;
        return d;
    }

    public List<Dictionary<string, object?>> OgrencileriGetir(string ogretmenId, string? sinifId, string? q)
    {
        lock (_syncRoot)
        {
            DepoyuTazele();
            var siniflar = _db.EgaSiniflar.Where(s => s.OgretmenId == ogretmenId).ToList();
            var ogretmenSinifIdleri = siniflar.Select(s => s.SinifId).ToHashSet();
            var uyeler = _db.EgaSinifOgrenciler.Where(u => ogretmenSinifIdleri.Contains(u.SinifId)).ToList();
            var ogretmenOdevIdleri = _db.EgaOdevler
                .Where(d => d.OgretmenId == ogretmenId)
                .Select(d => d.OdevId)
                .ToHashSet();

            var idSet = new HashSet<string>();
            foreach (var u in uyeler)
            {
                if (string.IsNullOrEmpty(sinifId) || u.SinifId == sinifId) idSet.Add(u.OgrenciId);
            }

            var arama = (q ?? "").Trim().ToLower(TrKultur);
            var liste = idSet
                .Select(id => OgrenciTakipYap(id, ogretmenSinifIdleri, ogretmenOdevIdleri))
                .Where(x => x != null)
                .Select(x => x!)
                .Where(o =>
                {
                    if (arama.Length == 0) return true;
                    var metin = $"{o["ad"]} {o["soyad"]} {o["eposta"]}".ToLower(TrKultur);
                    return metin.Contains(arama);
                })
                .ToList();

            var karsilastirici = StringComparer.Create(TrKultur, true);
            return liste
                .OrderByDescending(o => o["sonAktivite"] as string ?? "", StringComparer.Ordinal)
                .ThenBy(o => o["ad"] as string ?? "", karsilastirici)
                .ToList();
        }
    }

    public IslemSonucu OgrenciDetayGetir(string ogretmenId, string ogrenciId)
    {
        lock (_syncRoot)
        {
            DepoyuTazele();
            var siniflar = _db.EgaSiniflar.Where(s => s.OgretmenId == ogretmenId).ToList();
            var ogretmenSinifIdleri = siniflar.Select(s => s.SinifId).ToHashSet();
            var ogretmenOdevleri = _db.EgaOdevler.Where(d => d.OgretmenId == ogretmenId).ToList();
            var ogretmenOdevIdleri = ogretmenOdevleri.Select(d => d.OdevId).ToHashSet();

            var ozet = OgrenciTakipYap(ogrenciId, ogretmenSinifIdleri, ogretmenOdevIdleri);
            if (ozet == null) return IslemSonucu.Hata("Öğrenci bulunamadı veya sınıflarınızda değil.", 404);
            if (!((List<string>)ozet["sinifIdleri"]!).Any(id => ogretmenSinifIdleri.Contains(id)))
                return IslemSonucu.Hata("Öğrenci bulunamadı veya sınıflarınızda değil.", 404);

            var denemeler = _db.EgaDenemeSonuclari
                .Where(d => d.KullaniciId == ogrenciId)
                .OrderByDescending(d => d.CozulmeTarihi, StringComparer.Ordinal)
                .Take(8)
                .Select(d => new Dictionary<string, object?>
                {
                    ["ad"] = d.DenemeAd,
                    ["tur"] = d.DenemeTur,
                    ["dogru"] = d.DogruSayisi,
                    ["yanlis"] = d.YanlisSayisi,
                    ["bos"] = d.BosSayisi,
                    ["net"] = d.NetSayisi,
                    ["puan"] = d.LgsPuani,
                    ["tarih"] = d.CozulmeTarihi
                })
                .ToList();

            var odevler = _db.EgaOdevAtamalari
                .Where(a => a.OgrenciId == ogrenciId && ogretmenOdevIdleri.Contains(a.OdevId))
                .Select(a =>
                {
                    var d = ogretmenOdevleri.First(x => x.OdevId == a.OdevId);
                    return new Dictionary<string, object?>
                    {
                        ["atamaId"] = a.AtamaId,
                        ["baslik"] = d.Baslik,
                        ["tur"] = d.Tur,
                        ["durum"] = a.Durum,
                        ["puan"] = a.Puan,
                        ["dogru"] = a.Dogru,
                        ["yanlis"] = a.Yanlis,
                        ["bos"] = a.Bos,
                        ["atamaTarihi"] = a.AtamaTarihi,
                        ["gonderimTarihi"] = string.IsNullOrEmpty(a.GonderimTarihi) ? null : a.GonderimTarihi
                    };
                })
                .OrderByDescending(x => x["atamaTarihi"] as string ?? "", StringComparer.Ordinal)
                .ToList();

            return IslemSonucu.Basarili(new Dictionary<string, object?>
            {
                ["ok"] = true,
                ["ozet"] = ozet,
                ["denemeler"] = denemeler,
                ["odevler"] = odevler
            });
        }
    }

    /* ----------------------------- ödevler ----------------------------- */

    private Dictionary<string, object?> OdevOzetYap(EgaOdevRow d)
    {
        var soruSayisi = SorulariCoz(d.SorularJson).Count;
        var atamalar = _db.EgaOdevAtamalari.Where(a => a.OdevId == d.OdevId).ToList();
        var tur = OdevTurleri.Contains(d.Tur ?? "") ? d.Tur! : "odev";
        var sinifIdleri = atamalar
            .Select(a => a.SinifId)
            .Where(x => !string.IsNullOrEmpty(x))
            .Cast<string>()
            .Distinct(StringComparer.Ordinal)
            .ToList();
        return new Dictionary<string, object?>
        {
            ["id"] = d.OdevId,
            ["baslik"] = d.Baslik,
            ["aciklama"] = d.Aciklama ?? "",
            ["tur"] = tur,
            ["ders"] = d.Ders ?? "",
            ["sureDk"] = d.SureDk,
            ["sinifSeviyesi"] = d.SinifSeviyesi ?? "",
            ["soruSayisi"] = soruSayisi,
            ["durum"] = d.Durum,
            ["olusturulmaTarihi"] = d.OlusturulmaTarihi,
            ["guncellenmeTarihi"] = d.GuncellenmeTarihi,
            ["atamaSayisi"] = atamalar.Count,
            ["tamamlayanSayisi"] = atamalar.Count(a => a.Durum == "tamamlandi"),
            ["sinifIdleri"] = sinifIdleri
        };
    }

    public List<Dictionary<string, object?>> OdevleriGetir(string ogretmenId)
    {
        lock (_syncRoot)
        {
            DepoyuTazele();
            return _db.EgaOdevler
                .Where(d => d.OgretmenId == ogretmenId)
                .OrderByDescending(d => d.GuncellenmeTarihi, StringComparer.Ordinal)
                .Select(OdevOzetYap)
                .ToList();
        }
    }

    public Dictionary<string, object?>? OdevGetir(string ogretmenId, string odevId)
    {
        lock (_syncRoot)
        {
            DepoyuTazele();
            var d = _db.EgaOdevler.FirstOrDefault(x => x.OdevId == odevId && x.OgretmenId == ogretmenId);
            if (d == null) return null;
            var sorular = SorulariCoz(d.SorularJson);
            return new Dictionary<string, object?>
            {
                ["id"] = d.OdevId,
                ["baslik"] = d.Baslik,
                ["aciklama"] = d.Aciklama ?? "",
                ["tur"] = OdevTurleri.Contains(d.Tur ?? "") ? d.Tur : "odev",
                ["ders"] = d.Ders ?? "",
                ["sureDk"] = d.SureDk,
                ["sinifSeviyesi"] = d.SinifSeviyesi ?? "",
                ["durum"] = d.Durum,
                ["sorular"] = sorular,
                ["atamaSayisi"] = _db.EgaOdevAtamalari.Count(a => a.OdevId == d.OdevId)
            };
        }
    }

    public IslemSonucu OdevKaydet(string ogretmenId, OdevKayitIstekDto istek)
    {
        var baslik = (istek.Baslik ?? "").Trim();
        if (baslik.Length < 2)
            return IslemSonucu.Hata("Ödev / sınav başlığı en az 2 karakter olmalıdır.");

        var tur = !string.IsNullOrEmpty(istek.Tur) && OdevTurleri.Contains(istek.Tur!) ? istek.Tur! : "odev";
        var dersHam = (istek.Ders ?? "").Trim();
        var ders = DersListesi.Contains(dersHam) ? dersHam : Kirp(dersHam, 60);
        var sureDk = (int)Math.Min(600, Math.Max(0, Yuvarla(istek.SureDk ?? 0)));
        var sinifSeviyesi = Kirp((istek.SinifSeviyesi ?? "").Trim(), 20);
        var aciklama = Kirp((istek.Aciklama ?? "").Trim(), 1000);

        var hamSorular = istek.Sorular ?? new List<OdevSoruDto>();
        if (hamSorular.Count == 0) return IslemSonucu.Hata("En az 1 soru eklemelisiniz.");
        if (hamSorular.Count > 100) return IslemSonucu.Hata("Bir ödevde en fazla 100 soru olabilir.");

        var hatalar = new List<string>();
        var sorular = new List<OdevSoruDto>();
        for (var i = 0; i < hamSorular.Count; i++)
        {
            var hata = SoruDogrula(hamSorular[i], i + 1);
            if (hata != null) hatalar.Add(hata);
            else sorular.Add(SoruTemizle(hamSorular[i]));
        }
        if (hatalar.Count > 0)
        {
            return new IslemSonucu
            {
                Ok = false,
                Durum = 400,
                Govde = new Dictionary<string, object?>
                {
                    ["ok"] = false,
                    ["mesaj"] = string.Join(" ", hatalar.Take(4)),
                    ["hatalar"] = hatalar
                }
            };
        }

        // Soru id'leri benzersiz olsun
        var gorulen = new HashSet<string>(StringComparer.Ordinal);
        for (var i = 0; i < sorular.Count; i++)
        {
            var s = sorular[i];
            if (!gorulen.Add(s.Id ?? "")) s.Id = $"s{i + 1}-{RastgeleHex(3)}";
        }

        lock (_syncRoot)
        {
            DepoyuTazele();
            var zaman = SimdiIso();
            var mevcut = !string.IsNullOrEmpty(istek.Id)
                ? _db.EgaOdevler.FirstOrDefault(d => d.OdevId == istek.Id && d.OgretmenId == ogretmenId)
                : null;
            if (!string.IsNullOrEmpty(istek.Id) && mevcut == null)
                return IslemSonucu.Hata("Düzenlenecek ödev bulunamadı.");

            EgaOdevRow kayit;
            string mesaj;
            if (mevcut != null)
            {
                mevcut.Baslik = Kirp(baslik, 140);
                mevcut.Aciklama = aciklama;
                mevcut.Tur = tur;
                mevcut.Ders = ders;
                mevcut.SureDk = sureDk;
                mevcut.SinifSeviyesi = sinifSeviyesi;
                mevcut.SorularJson = SorulariYaz(sorular);
                mevcut.GuncellenmeTarihi = zaman;
                kayit = mevcut;
                mesaj = "Ödev / sınav güncellendi.";
                LogOracleSql(
                    "UPDATE EGA_ODEVLER SET BASLIK = :p_baslik, TUR = :p_tur, DERS = :p_ders, SURE_DK = :p_sure, SORULAR_JSON = :p_sorular, GUNCELLENME_TARIHI = SYSTIMESTAMP WHERE ODEV_ID = :p_id AND OGRETMEN_ID = :p_ogretmen;",
                    new { p_id = kayit.OdevId, p_baslik = kayit.Baslik, p_tur = tur }
                );
            }
            else
            {
                kayit = new EgaOdevRow
                {
                    OdevId = YeniId("ODV"),
                    OgretmenId = ogretmenId,
                    Baslik = Kirp(baslik, 140),
                    Aciklama = aciklama,
                    Tur = tur,
                    Ders = ders,
                    SureDk = sureDk,
                    SinifSeviyesi = sinifSeviyesi,
                    SorularJson = SorulariYaz(sorular),
                    Durum = "taslak",
                    OlusturulmaTarihi = zaman,
                    GuncellenmeTarihi = zaman
                };
                _db.EgaOdevler.Add(kayit);
                mesaj = $"\"{kayit.Baslik}\" taslak olarak kaydedildi. Şimdi sınıf veya öğrenci seçerek atayabilirsiniz.";
                LogOracleSql(
                    "INSERT INTO EGA_ODEVLER (ODEV_ID, OGRETMEN_ID, BASLIK, ACIKLAMA, TUR, DERS, SURE_DK, SINIF_SEVIYESI, SORULAR_JSON, DURUM, OLUSTURULMA_TARIHI, GUNCELLENME_TARIHI) VALUES (:p_id, :p_ogretmen, :p_baslik, :p_aciklama, :p_tur, :p_ders, :p_sure, :p_seviye, :p_sorular, 'taslak', SYSTIMESTAMP, SYSTIMESTAMP);",
                    new { p_id = kayit.OdevId, p_baslik = kayit.Baslik, p_tur = tur }
                );
            }
            Kaydet();

            return IslemSonucu.Basarili(new Dictionary<string, object?>
            {
                ["ok"] = true,
                ["mesaj"] = mesaj,
                ["odev"] = OdevOzetYap(kayit)
            });
        }
    }

    public IslemSonucu OdevDurumGuncelle(string ogretmenId, OdevDurumIstekDto istek)
    {
        var durum = istek.Durum ?? "";
        if (!OdevDurumlari.Contains(durum)) return IslemSonucu.Hata("Geçersiz durum.");
        lock (_syncRoot)
        {
            DepoyuTazele();
            var d = _db.EgaOdevler.FirstOrDefault(x => x.OdevId == istek.Id && x.OgretmenId == ogretmenId);
            if (d == null) return IslemSonucu.Hata("Ödev bulunamadı.");
            if (durum == "yayinda" && !_db.EgaOdevAtamalari.Any(a => a.OdevId == d.OdevId))
            {
                return IslemSonucu.Hata("Yayınlamak için önce ödevi en az bir sınıfa veya öğrenciye atamalısınız.");
            }
            d.Durum = durum;
            d.GuncellenmeTarihi = SimdiIso();
            LogOracleSql(
                "UPDATE EGA_ODEVLER SET DURUM = :p_durum, GUNCELLENME_TARIHI = SYSTIMESTAMP WHERE ODEV_ID = :p_id;",
                new { p_id = d.OdevId, p_durum = durum }
            );
            Kaydet();
            var mesaj = durum == "yayinda"
                ? "Ödev yayınlandı; atanan öğrenciler artık görebilir."
                : durum == "arsiv"
                    ? "Ödev arşivlendi; öğrencilerin listesinden kalktı."
                    : "Ödev taslağa alındı.";
            return IslemSonucu.Basarili(new Dictionary<string, object?>
            {
                ["ok"] = true,
                ["mesaj"] = mesaj,
                ["odev"] = OdevOzetYap(d)
            });
        }
    }

    public IslemSonucu OdevSil(string ogretmenId, string odevId)
    {
        lock (_syncRoot)
        {
            DepoyuTazele();
            var d = _db.EgaOdevler.FirstOrDefault(x => x.OdevId == odevId && x.OgretmenId == ogretmenId);
            if (d == null) return IslemSonucu.Hata("Ödev bulunamadı.");
            _db.EgaOdevler.RemoveAll(x => x.OdevId == odevId);
            _db.EgaOdevAtamalari.RemoveAll(a => a.OdevId == odevId);
            LogOracleSql(
                "DELETE FROM EGA_ODEVLER WHERE ODEV_ID = :p_id AND OGRETMEN_ID = :p_ogretmen;CASCADE EGA_ODEV_ATAMALARI",
                new { p_id = odevId }
            );
            Kaydet();
            return IslemSonucu.Basarili(new Dictionary<string, object?>
            {
                ["ok"] = true,
                ["mesaj"] = $"\"{d.Baslik}\" ve ilgili atamalar silindi."
            });
        }
    }

    public IslemSonucu OdevAta(string ogretmenId, OdevAtaIstekDto istek)
    {
        lock (_syncRoot)
        {
            DepoyuTazele();
            var odev = _db.EgaOdevler.FirstOrDefault(d => d.OdevId == istek.OdevId && d.OgretmenId == ogretmenId);
            if (odev == null) return IslemSonucu.Hata("Ödev bulunamadı.");
            if (odev.Durum == "arsiv")
                return IslemSonucu.Hata("Arşivdeki ödev atanamaz; önce taslağa alın.");

            var gecerliSinifIdler = _db.EgaSiniflar
                .Where(s => s.OgretmenId == ogretmenId)
                .Select(s => s.SinifId)
                .ToHashSet();
            var secilenSiniflar = (istek.SinifIdler ?? new List<string>())
                .Where(id => gecerliSinifIdler.Contains(id))
                .ToList();

            // Hedef öğrenciler: { ogrenciId -> sinifId | null }
            var hedefler = new Dictionary<string, string?>(StringComparer.Ordinal);
            foreach (var sinifId in secilenSiniflar)
            {
                foreach (var u in _db.EgaSinifOgrenciler.Where(u => u.SinifId == sinifId))
                {
                    if (!hedefler.ContainsKey(u.OgrenciId)) hedefler[u.OgrenciId] = sinifId;
                }
            }
            foreach (var oid in istek.OgrenciIdler ?? new List<string>())
            {
                if (string.IsNullOrEmpty(oid) || hedefler.ContainsKey(oid)) continue;
                if (_db.EgaKullanicilar.Any(k => k.KullaniciId == oid)) hedefler[oid] = null;
            }

            if (hedefler.Count == 0)
                return IslemSonucu.Hata("Atama yapmak için en az bir sınıf veya öğrenci seçmelisiniz.");

            var mevcutHarita = new Dictionary<string, EgaOdevAtamaRow>(StringComparer.Ordinal);
            foreach (var a in _db.EgaOdevAtamalari.Where(a => a.OdevId == odev.OdevId))
                mevcutHarita[a.OgrenciId] = a;

            var yeniAtamalar = new List<EgaOdevAtamaRow>();
            var eklenen = 0;
            var korunan = 0;
            foreach (var kv in hedefler)
            {
                var ogrenciId = kv.Key;
                var sinifId = kv.Value;
                if (mevcutHarita.TryGetValue(ogrenciId, out var mevcut))
                {
                    if (sinifId != null) mevcut.SinifId = sinifId;
                    yeniAtamalar.Add(mevcut);
                    korunan++;
                }
                else
                {
                    yeniAtamalar.Add(new EgaOdevAtamaRow
                    {
                        AtamaId = YeniId("ATA"),
                        OdevId = odev.OdevId,
                        OgrenciId = ogrenciId,
                        SinifId = sinifId,
                        AtamaTarihi = SimdiIso(),
                        Durum = "atanmis",
                        GonderimTarihi = null,
                        CevaplarJson = null,
                        Dogru = null,
                        Yanlis = null,
                        Bos = null,
                        Puan = null
                    });
                    eklenen++;
                }
            }

            _db.EgaOdevAtamalari = _db.EgaOdevAtamalari
                .Where(a => a.OdevId != odev.OdevId)
                .Concat(yeniAtamalar)
                .ToList();
            odev.Durum = "yayinda";
            odev.GuncellenmeTarihi = SimdiIso();

            LogOracleSql(
                "BEGIN PKG_EGA_LGS.SP_ODEV_ATA(:p_odev, :p_ogretmen, :p_siniflar, :p_ogrenciler); END;",
                new { p_odev = odev.OdevId, sinifSayisi = secilenSiniflar.Count, ogrenciSayisi = hedefler.Count }
            );
            Kaydet();

            return IslemSonucu.Basarili(new Dictionary<string, object?>
            {
                ["ok"] = true,
                ["mesaj"] = $"\"{odev.Baslik}\" yayınlandı: {hedefler.Count} öğrenciye atandı ({eklenen} yeni, {korunan} mevcut).",
                ["atamaSayisi"] = hedefler.Count,
                ["odev"] = OdevOzetYap(odev)
            });
        }
    }

    public List<Dictionary<string, object?>>? OdevSonuclari(string ogretmenId, string odevId)
    {
        lock (_syncRoot)
        {
            DepoyuTazele();
            var odev = _db.EgaOdevler.FirstOrDefault(d => d.OdevId == odevId && d.OgretmenId == ogretmenId);
            if (odev == null) return null;
            var satirlar = new List<Dictionary<string, object?>>();
            foreach (var a in _db.EgaOdevAtamalari.Where(a => a.OdevId == odevId))
            {
                var k = _db.EgaKullanicilar.FirstOrDefault(x => x.KullaniciId == a.OgrenciId);
                if (k == null) continue;
                var sinif = !string.IsNullOrEmpty(a.SinifId)
                    ? _db.EgaSiniflar.FirstOrDefault(s => s.SinifId == a.SinifId)
                    : null;
                var d = new Dictionary<string, object?>
                {
                    ["atamaId"] = a.AtamaId,
                    ["ogrenciId"] = k.KullaniciId,
                    ["ad"] = k.Ad,
                    ["soyad"] = k.Soyad,
                    ["eposta"] = k.Eposta,
                    ["sinifAd"] = sinif?.Ad ?? "Bireysel",
                    ["durum"] = a.Durum == "tamamlandi" ? "tamamlandi" : "atanmis",
                    ["atamaTarihi"] = a.AtamaTarihi
                };
                if (!string.IsNullOrEmpty(a.GonderimTarihi)) d["gonderimTarihi"] = a.GonderimTarihi;
                if (a.Dogru.HasValue) d["dogru"] = a.Dogru.Value;
                if (a.Yanlis.HasValue) d["yanlis"] = a.Yanlis.Value;
                if (a.Bos.HasValue) d["bos"] = a.Bos.Value;
                if (a.Puan.HasValue) d["puan"] = a.Puan.Value;
                satirlar.Add(d);
            }
            var karsilastirici = StringComparer.Create(TrKultur, true);
            return satirlar
                .OrderBy(s => (string)s["durum"]! == "tamamlandi" ? 0 : 1)
                .ThenBy(s => $"{s["ad"]} {s["soyad"]}", karsilastirici)
                .ToList();
        }
    }

    /* ----------------------------- öğretmen özeti ----------------------------- */

    public IslemSonucu OgretmenOzet(string? token)
    {
        var oturum = OgretmenOturumBul(token);
        if (oturum == null) return IslemSonucu.Hata("Öğretmen oturumu bulunamadı.", 401);
        var ogretmenId = oturum.Value.Ogretmen.OgretmenId;

        lock (_syncRoot)
        {
            DepoyuTazele();
            var siniflar = _db.EgaSiniflar.Where(s => s.OgretmenId == ogretmenId).ToList();
            var ogretmenSinifIdleri = siniflar.Select(s => s.SinifId).ToHashSet();
            var uyeler = _db.EgaSinifOgrenciler.Where(u => ogretmenSinifIdleri.Contains(u.SinifId)).ToList();
            var ogrenciIdSet = uyeler.Select(u => u.OgrenciId).Distinct(StringComparer.Ordinal).ToList();
            var odevler = _db.EgaOdevler.Where(d => d.OgretmenId == ogretmenId).ToList();
            var ogretmenOdevIdleri = odevler.Select(d => d.OdevId).ToHashSet();
            var atamalar = _db.EgaOdevAtamalari.Where(a => ogretmenOdevIdleri.Contains(a.OdevId)).ToList();
            var tamamlanan = atamalar.Where(a => a.Durum == "tamamlandi").ToList();

            var sonGonderimler = tamamlanan
                .OrderByDescending(a => a.GonderimTarihi ?? "", StringComparer.Ordinal)
                .Take(7)
                .Select(a =>
                {
                    var k = _db.EgaKullanicilar.FirstOrDefault(x => x.KullaniciId == a.OgrenciId);
                    var d = odevler.FirstOrDefault(x => x.OdevId == a.OdevId);
                    return new Dictionary<string, object?>
                    {
                        ["atamaId"] = a.AtamaId,
                        ["ogrenciAd"] = k != null ? $"{k.Ad} {k.Soyad}".Trim() : "Öğrenci",
                        ["odevBaslik"] = d?.Baslik ?? "Ödev",
                        ["odevTur"] = d?.Tur ?? "odev",
                        ["puan"] = a.Puan ?? 0,
                        ["dogru"] = a.Dogru ?? 0,
                        ["yanlis"] = a.Yanlis ?? 0,
                        ["bos"] = a.Bos ?? 0,
                        ["tarih"] = a.GonderimTarihi ?? a.AtamaTarihi
                    };
                })
                .ToList();

            var ogrenciler = ogrenciIdSet
                .Select(id => OgrenciTakipYap(id, ogretmenSinifIdleri, ogretmenOdevIdleri))
                .Where(x => x != null)
                .Select(x => x!)
                .ToList();

            var enIyiOgrenciler = ogrenciler
                .OrderByDescending(o => Convert.ToInt32(o["dogru"]))
                .ThenByDescending(o => Convert.ToDouble(o["net"]))
                .Take(5)
                .Select(o =>
                {
                    var d = new Dictionary<string, object?>
                    {
                        ["id"] = o["id"],
                        ["ad"] = o["ad"],
                        ["soyad"] = o["soyad"],
                        ["cozulenSoru"] = o["cozulenSoru"],
                        ["dogru"] = o["dogru"],
                        ["net"] = o["net"],
                        ["basariYuzde"] = o["basariYuzde"],
                        ["tamamlananOdev"] = o["tamamlananOdev"]
                    };
                    if (o.TryGetValue("foto", out var foto) && foto != null) d["foto"] = foto;
                    return d;
                })
                .ToList();

            var sayilar = new Dictionary<string, object?>
            {
                ["ogrenciSayisi"] = ogrenciIdSet.Count,
                ["sinifSayisi"] = siniflar.Count,
                ["odevSayisi"] = odevler.Count,
                ["yayindaSayisi"] = odevler.Count(d => d.Durum == "yayinda"),
                ["atamaSayisi"] = atamalar.Count,
                ["tamamlananSayisi"] = tamamlanan.Count,
                ["tamamlanmaYuzde"] = atamalar.Count > 0
                    ? Yuvarla((double)tamamlanan.Count / atamalar.Count * 100)
                    : 0
            };

            return IslemSonucu.Basarili(new Dictionary<string, object?>
            {
                ["ok"] = true,
                ["ogretmenSayilari"] = sayilar,
                ["siniflar"] = siniflar.Select(SinifOzetYap).ToList(),
                ["sonGonderimler"] = sonGonderimler,
                ["enIyiOgrenciler"] = enIyiOgrenciler
            });
        }
    }

    /* ----------------------------- öğrenci tarafı ----------------------------- */

    public IslemSonucu OgrenciOdevleri(string? token)
    {
        lock (_syncRoot)
        {
            DepoyuTazele();
            var oturum = OgrenciOturumBul(token);
            if (oturum == null)
                return IslemSonucu.Hata("Ödevlerinizi görmek için öğrenci hesabınızla giriş yapmalısınız.", 401);
            var kid = oturum.Value.Kullanici.KullaniciId;
            var atamalar = _db.EgaOdevAtamalari.Where(a => a.OgrenciId == kid).ToList();
            var liste = new List<Dictionary<string, object?>>();

            foreach (var a in atamalar)
            {
                var odev = _db.EgaOdevler.FirstOrDefault(d => d.OdevId == a.OdevId);
                if (odev == null || odev.Durum != "yayinda") continue;
                var ogretmen = _db.EgaOgretmenler.FirstOrDefault(o => o.OgretmenId == odev.OgretmenId);
                var sinif = !string.IsNullOrEmpty(a.SinifId)
                    ? _db.EgaSiniflar.FirstOrDefault(s => s.SinifId == a.SinifId)
                    : null;
                var sorular = SorulariCoz(odev.SorularJson);
                var tamamlandi = a.Durum == "tamamlandi";

                var kayit = new Dictionary<string, object?>
                {
                    ["atamaId"] = a.AtamaId,
                    ["odevId"] = odev.OdevId,
                    ["baslik"] = odev.Baslik,
                    ["aciklama"] = odev.Aciklama ?? "",
                    ["tur"] = odev.Tur,
                    ["ders"] = odev.Ders ?? "",
                    ["sureDk"] = odev.SureDk,
                    ["ogretmenAd"] = ogretmen != null ? $"{ogretmen.Ad} {ogretmen.Soyad}".Trim() : "Öğretmen",
                    ["sinifAd"] = sinif?.Ad ?? "",
                    ["soruSayisi"] = sorular.Count,
                    ["durum"] = tamamlandi ? "tamamlandi" : "atanmis",
                    ["atamaTarihi"] = a.AtamaTarihi
                };
                if (!string.IsNullOrEmpty(a.GonderimTarihi)) kayit["gonderimTarihi"] = a.GonderimTarihi;
                if (a.Dogru.HasValue) kayit["dogru"] = a.Dogru.Value;
                if (a.Yanlis.HasValue) kayit["yanlis"] = a.Yanlis.Value;
                if (a.Bos.HasValue) kayit["bos"] = a.Bos.Value;
                if (a.Puan.HasValue) kayit["puan"] = a.Puan.Value;

                // Bekleyen ödevlerde sorular cevap anahtarı olmadan gönderilir
                if (!tamamlandi)
                {
                    kayit["sorular"] = sorular.Select(OgrenciSorusuYap).ToList();
                }
                else
                {
                    // Tamamlanan ödevde öğrenci kendi cevabı ve doğru cevapla inceleyebilir
                    Dictionary<string, JsonElement>? cevaplar = null;
                    if (!string.IsNullOrWhiteSpace(a.CevaplarJson))
                    {
                        try
                        {
                            cevaplar = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(a.CevaplarJson);
                        }
                        catch
                        {
                            cevaplar = null;
                        }
                    }
                    kayit["inceleme"] = IncelemeOlustur(sorular, cevaplar).Inceleme;
                }
                liste.Add(kayit);
            }

            var sirali = liste
                .OrderBy(x => (string)x["durum"]! == "atanmis" ? 0 : 1)
                .ThenByDescending(x => (string)x["atamaTarihi"]!, StringComparer.Ordinal)
                .ToList();

            return IslemSonucu.Basarili(new Dictionary<string, object?>
            {
                ["ok"] = true,
                ["atamalar"] = sirali
            });
        }
    }

    public IslemSonucu OgrenciOdevGonder(string? token, OdevGonderIstekDto istek)
    {
        lock (_syncRoot)
        {
            DepoyuTazele();
            var oturum = OgrenciOturumBul(token);
            if (oturum == null)
                return IslemSonucu.Hata("Ödev göndermek için öğrenci girişi yapmalısınız.", 401);
            var kid = oturum.Value.Kullanici.KullaniciId;
            var atama = _db.EgaOdevAtamalari.FirstOrDefault(a => a.AtamaId == istek.AtamaId && a.OgrenciId == kid);
            if (atama == null) return IslemSonucu.Hata("Ödev bulunamadı veya size atanmamış.");
            if (atama.Durum == "tamamlandi")
                return IslemSonucu.Hata("Bu ödevi zaten tamamladınız; yeniden gönderilemez.");
            var odev = _db.EgaOdevler.FirstOrDefault(d => d.OdevId == atama.OdevId);
            if (odev == null || odev.Durum != "yayinda")
                return IslemSonucu.Hata("Bu ödev şu anda yayında değil.");

            var sorular = SorulariCoz(odev.SorularJson);
            if (sorular.Count == 0) return IslemSonucu.Hata("Bu ödevde soru bulunmuyor.");

            var cevaplar = istek.Cevaplar ?? new Dictionary<string, JsonElement>();
            var (inceleme, dogru, yanlis, bos) = IncelemeOlustur(sorular, cevaplar);

            var toplam = sorular.Count;
            var puan = Yuvarla((double)dogru / toplam * 100);
            var zaman = SimdiIso();
            atama.Durum = "tamamlandi";
            atama.GonderimTarihi = zaman;
            atama.CevaplarJson = JsonSerializer.Serialize(cevaplar);
            atama.Dogru = dogru;
            atama.Yanlis = yanlis;
            atama.Bos = bos;
            atama.Puan = puan;

            // Öğretmen panelindeki öğrenci takibi için: her soru çözülen sorular tablosuna işlenir
            // ve günlük aktiviteye eklenir. Anahtar "odev:<odevId>:<soruId>" biçimindedir.
            var cozumUnix = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
            var gunStr = zaman[..10];
            foreach (var satir in inceleme)
            {
                var soruGorunum = (Dictionary<string, object?>)satir["soru"]!;
                var dogruMu = (bool)satir["dogruMu"]!;
                var bosMu = (bool)satir["bosMu"]!;
                _db.EgaCozulenSorular.Add(new EgaCozulenSoruRow
                {
                    KullaniciId = kid,
                    SoruId = Kirp($"odev:{odev.OdevId}:{soruGorunum["id"]}", 160),
                    DogruAdet = dogruMu ? 1 : 0,
                    YanlisAdet = !bosMu && !dogruMu ? 1 : 0,
                    BosAdet = bosMu ? 1 : 0,
                    SonCozumUnix = cozumUnix
                });
            }
            var gunluk = _db.EgaGunlukAktivite.FirstOrDefault(g => g.KullaniciId == kid && g.TarihStr == gunStr);
            if (gunluk != null)
            {
                gunluk.CozulenSoru += toplam;
                gunluk.DogruSayisi += dogru;
                gunluk.YanlisSayisi += yanlis;
            }
            else
            {
                _db.EgaGunlukAktivite.Add(new EgaGunlukAktiviteRow
                {
                    KullaniciId = kid,
                    TarihStr = gunStr,
                    CozulenSoru = toplam,
                    DogruSayisi = dogru,
                    YanlisSayisi = yanlis
                });
            }

            LogOracleSql(
                "UPDATE EGA_ODEV_ATAMALARI SET DURUM = 'tamamlandi', GONDERIM_TARIHI = SYSTIMESTAMP, DOGRU = :p_dogru, YANLIS = :p_yanlis, BOS = :p_bos, PUAN = :p_puan, CEVAPLAR_JSON = :p_cevap WHERE ATAMA_ID = :p_atama;",
                new { p_atama = atama.AtamaId, p_dogru = dogru, p_yanlis = yanlis, p_bos = bos, p_puan = puan }
            );
            LogOracleSql(
                "INSERT INTO EGA_COZULEN_SORULAR (KULLANICI_ID, SORU_ID, DOGRU_ADET, YANLIS_ADET, BOS_ADET, SON_COZUM_UNIX) VALUES (:p_kid, :p_soru, :p_dogru, :p_yanlis, :p_bos, :p_unix);",
                new { p_kid = kid, p_soru = $"odev:{odev.OdevId}", p_dogru = dogru, p_yanlis = yanlis, p_bos = bos, p_unix = cozumUnix }
            );
            Kaydet();

            return IslemSonucu.Basarili(new Dictionary<string, object?>
            {
                ["ok"] = true,
                ["mesaj"] = $"Ödev gönderildi: {dogru} doğru, {yanlis} yanlış, {bos} boş. Puan: {puan}",
                ["sonuc"] = new Dictionary<string, object?>
                {
                    ["atamaId"] = atama.AtamaId,
                    ["baslik"] = odev.Baslik,
                    ["toplam"] = toplam,
                    ["dogru"] = dogru,
                    ["yanlis"] = yanlis,
                    ["bos"] = bos,
                    ["puan"] = puan,
                    ["gonderimTarihi"] = zaman,
                    ["inceleme"] = inceleme
                }
            });
        }
    }
}
