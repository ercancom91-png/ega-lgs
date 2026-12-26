using System.Text.Json;
using System.Text.Json.Serialization;

namespace EgaLgs.Api.Models;

// ============================================================================
// ÖĞRETMEN PANELİ + ÖDEV / SINAV OLUŞTURUCU + ÖĞRENCİ ÖDEVLERİ — DTO MODELLERİ
// ============================================================================

/// <summary>Bir API işleminin sonucu: HTTP durum kodu + JSON gövdesi (Next.js API'leriyle aynı biçim).</summary>
public sealed class IslemSonucu
{
    public bool Ok { get; init; }
    public int Durum { get; init; } = 200;
    public Dictionary<string, object?> Govde { get; init; } = new();

    public static IslemSonucu Basarili(Dictionary<string, object?> govde, int durum = 200) =>
        new() { Ok = true, Durum = durum, Govde = govde };

    public static IslemSonucu Hata(string mesaj, int durum = 400) =>
        new()
        {
            Ok = false,
            Durum = durum,
            Govde = new Dictionary<string, object?> { ["ok"] = false, ["mesaj"] = mesaj }
        };

    public static IslemSonucu Yetkisiz(string mesaj = "Öğretmen oturumu bulunamadı veya süresi doldu. Lütfen tekrar giriş yapın.") =>
        Hata(mesaj, 401);
}

/* ----------------------------- öğretmen / sınıf istekleri ----------------------------- */

public sealed class OgretmenKayitIstekDto
{
    [JsonPropertyName("ad")] public string? Ad { get; set; }
    [JsonPropertyName("soyad")] public string? Soyad { get; set; }
    [JsonPropertyName("eposta")] public string? Eposta { get; set; }
    [JsonPropertyName("parola")] public string? Parola { get; set; }
    [JsonPropertyName("brans")] public string? Brans { get; set; }
    [JsonPropertyName("okul")] public string? Okul { get; set; }
    [JsonPropertyName("foto")] public string? Foto { get; set; }
}

public sealed class OgretmenGirisIstekDto
{
    [JsonPropertyName("eposta")] public string? Eposta { get; set; }
    [JsonPropertyName("parola")] public string? Parola { get; set; }
}

public sealed class SinifIstekDto
{
    [JsonPropertyName("id")] public string? Id { get; set; }
    [JsonPropertyName("ad")] public string? Ad { get; set; }
    [JsonPropertyName("aciklama")] public string? Aciklama { get; set; }
    [JsonPropertyName("seviye")] public string? Seviye { get; set; }
}

public sealed class SinifUyeIstekDto
{
    [JsonPropertyName("sinifId")] public string? SinifId { get; set; }
    [JsonPropertyName("eposta")] public string? Eposta { get; set; }
    [JsonPropertyName("ogrenciId")] public string? OgrenciId { get; set; }
}

public sealed class SinifaKatilIstekDto
{
    [JsonPropertyName("kod")] public string? Kod { get; set; }
}

/* ----------------------------- ödev / soru modelleri ----------------------------- */

public sealed class SecenekDto
{
    [JsonPropertyName("id")] public string? Id { get; set; }
    [JsonPropertyName("metin")] public string? Metin { get; set; }
}

public sealed class BoslukDto
{
    [JsonPropertyName("id")] public string? Id { get; set; }
    /// <summary>Virgül veya | ile ayrılmış kabul edilen cevaplar.</summary>
    [JsonPropertyName("cevaplar")] public string? Cevaplar { get; set; }
}

public sealed class EslesmeCiftiDto
{
    [JsonPropertyName("id")] public string? Id { get; set; }
    [JsonPropertyName("sol")] public string? Sol { get; set; }
    [JsonPropertyName("sag")] public string? Sag { get; set; }
}

/// <summary>Ödev sorusu (coktan_secmeli | dogru_yanlis | bosluk_doldurma | eslestirme | kisa_cevap).</summary>
public sealed class OdevSoruDto
{
    [JsonPropertyName("id")] public string? Id { get; set; }
    [JsonPropertyName("tip")] public string? Tip { get; set; }
    [JsonPropertyName("metinHtml")] public string? MetinHtml { get; set; }

    [JsonPropertyName("gorselUrl")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? GorselUrl { get; set; }

    [JsonPropertyName("secenekler")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public List<SecenekDto>? Secenekler { get; set; }

    /// <summary>Çoktan seçmeli: doğru seçeneğin id'si — Doğru/Yanlış: "D" | "Y".</summary>
    [JsonPropertyName("dogru")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Dogru { get; set; }

    [JsonPropertyName("bosluklar")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public List<BoslukDto>? Bosluklar { get; set; }

    [JsonPropertyName("ciftler")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public List<EslesmeCiftiDto>? Ciftler { get; set; }

    [JsonPropertyName("kisaCevaplar")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? KisaCevaplar { get; set; }

    [JsonPropertyName("aciklamaHtml")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? AciklamaHtml { get; set; }

    [JsonPropertyName("puan")] public double? Puan { get; set; }
}

public sealed class OdevKayitIstekDto
{
    [JsonPropertyName("id")] public string? Id { get; set; }
    [JsonPropertyName("baslik")] public string? Baslik { get; set; }
    [JsonPropertyName("aciklama")] public string? Aciklama { get; set; }
    [JsonPropertyName("tur")] public string? Tur { get; set; }
    [JsonPropertyName("ders")] public string? Ders { get; set; }
    [JsonPropertyName("sureDk")] public double? SureDk { get; set; }
    [JsonPropertyName("sinifSeviyesi")] public string? SinifSeviyesi { get; set; }
    [JsonPropertyName("sorular")] public List<OdevSoruDto>? Sorular { get; set; }
}

public sealed class OdevDurumIstekDto
{
    [JsonPropertyName("id")] public string? Id { get; set; }
    [JsonPropertyName("durum")] public string? Durum { get; set; }
}

public sealed class OdevAtaIstekDto
{
    [JsonPropertyName("odevId")] public string? OdevId { get; set; }
    [JsonPropertyName("sinifIdler")] public List<string>? SinifIdler { get; set; }
    [JsonPropertyName("ogrenciIdler")] public List<string>? OgrenciIdler { get; set; }
}

public sealed class OdevGonderIstekDto
{
    [JsonPropertyName("atamaId")] public string? AtamaId { get; set; }
    [JsonPropertyName("cevaplar")] public Dictionary<string, JsonElement>? Cevaplar { get; set; }
}
