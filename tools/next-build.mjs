import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * EGA birleşik derleme betiği.
 *
 * - Normal mod (`npm run build`): Node sunucusu için tam Next.js derlemesi (API route'ları dahil).
 * - Statik mod (`NEXT_STATIC_EXPORT=1 npm run build`): GitHub Pages için `out/` çıktısı.
 *   Next.js statik dışa aktarımı API route'larını desteklemediğinden `app/api` klasörü derleme
 *   süresince geçici olarak kenara alınır ve derleme biter bitmez geri konur.
 */
const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const nextBin = path.join(kok, "node_modules", "next", "dist", "bin", "next");
const statik = process.env.NEXT_STATIC_EXPORT === "1";

const apiKlasoru = path.join(kok, "app", "api");
const apiYedek = path.join(kok, ".statik-api-yedek");
let apiTasindi = false;

function apiGeriKoy() {
  if (apiTasindi && fs.existsSync(apiYedek)) {
    if (fs.existsSync(apiKlasoru)) {
      fs.rmSync(apiKlasoru, { recursive: true, force: true });
    }
    fs.renameSync(apiYedek, apiKlasoru);
  }
  apiTasindi = false;
}

if (statik && fs.existsSync(apiKlasoru)) {
  if (fs.existsSync(apiYedek)) fs.rmSync(apiYedek, { recursive: true, force: true });
  fs.renameSync(apiKlasoru, apiYedek);
  apiTasindi = true;
}

for (const sinyal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(sinyal, () => {
    apiGeriKoy();
    process.exit(1);
  });
}

const sonuc = spawnSync(process.execPath, [nextBin, "build"], {
  cwd: kok,
  stdio: "inherit",
  env: process.env,
});

apiGeriKoy();
process.exit(sonuc.status ?? 1);
