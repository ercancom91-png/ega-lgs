using EgaLgs.Api.Models;

namespace EgaLgs.Api;

/// <summary>Minimal API uç noktaları için ortak yardımcılar (token okuma, JSON yanıt sarma).</summary>
public static class ApiYardimci
{
    /// <summary>"Authorization: Bearer &lt;token&gt;" başlığından token değerini döndürür.</summary>
    public static string TokenAl(HttpRequest req)
    {
        var h = req.Headers.Authorization.ToString();
        if (h.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase)) h = h[7..];
        return h.Trim();
    }

    public static IResult Sonuc(IslemSonucu sonuc) =>
        Results.Json(sonuc.Govde, statusCode: sonuc.Durum);

    public static IResult Hata(string mesaj, int durum) =>
        Results.Json(new Dictionary<string, object?> { ["ok"] = false, ["mesaj"] = mesaj }, statusCode: durum);
}
