/**
 * Tarayıcı tarafında görsel küçültme: öğretmenin soru editörüne eklediği
 * fotoğraf/grafik dosyasını veri adresine (data URL) çevirir.
 */

const EN_BUYUK_DOSYA_MB = 15;

export function gorselDosyasiIsle(
  dosya: File,
  enBuyukKenar = 1100
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!dosya.type.startsWith("image/")) {
      reject(new Error("Lütfen yalnızca görsel dosyası (PNG, JPG, WEBP…) seçin."));
      return;
    }
    if (dosya.size > EN_BUYUK_DOSYA_MB * 1024 * 1024) {
      reject(
        new Error(
          `Görsel çok büyük (${Math.round(dosya.size / 1024 / 1024)} MB). En fazla ${EN_BUYUK_DOSYA_MB} MB yükleyebilirsiniz.`
        )
      );
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Dosya okunamadı."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Görsel açılamadı; dosya bozuk olabilir."));
      img.onload = () => {
        try {
          const oran = Math.min(1, enBuyukKenar / Math.max(img.width, img.height));
          const genislik = Math.max(1, Math.round(img.width * oran));
          const yukseklik = Math.max(1, Math.round(img.height * oran));
          const canvas = document.createElement("canvas");
          canvas.width = genislik;
          canvas.height = yukseklik;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(String(reader.result));
            return;
          }
          const pngMu = dosya.type === "image/png";
          // PNG şeffaflığı korunur; diğer formatlarda JPEG (küçük dosya)
          if (!pngMu) {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, genislik, yukseklik);
          }
          ctx.drawImage(img, 0, 0, genislik, yukseklik);
          const veri =
            pngMu && genislik * yukseklik <= 900000
              ? canvas.toDataURL("image/png")
              : canvas.toDataURL("image/jpeg", 0.84);
          resolve(veri);
        } catch {
          reject(new Error("Görsel işlenemedi."));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(dosya);
  });
}
