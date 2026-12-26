import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const riderApiProject = path.join(
  rootDir,
  "EgaLgs.Rider",
  "src",
  "EgaLgs.Api",
  "EgaLgs.Api.csproj"
);

const riderDotnet =
  "/Applications/Rider.app/Contents/lib/ReSharperHost/macos-arm64/dotnet/dotnet";
const dotnetBin = fs.existsSync(riderDotnet) ? riderDotnet : "dotnet";

console.log(
  "[EGA · RIDER EŞZAMANLI BAŞLATICI] C# Oracle SQL Veritabanı Sunucusu (http://localhost:5180) ve Next.js (http://localhost:3000) birlikte başlatılıyor..."
);

const apiProc = spawn(
  dotnetBin,
  [
    "run",
    "--project",
    riderApiProject,
    "--urls",
    "http://localhost:5180",
  ],
  {
    cwd: path.dirname(riderApiProject),
    stdio: "inherit",
    env: {
      ...process.env,
      ASPNETCORE_ENVIRONMENT: "Development",
      ASPNETCORE_URLS: "http://localhost:5180",
    },
  }
);

apiProc.on("error", (err) => {
  console.warn("[EGA ORACLE API UYARI]", err.message);
});

const nextBin = path.join(
  rootDir,
  "node_modules",
  "next",
  "dist",
  "bin",
  "next"
);

const nextProc = spawn(process.execPath, [nextBin, "dev"], {
  cwd: rootDir,
  stdio: "inherit",
  env: process.env,
});

const temizle = () => {
  try {
    apiProc.kill("SIGTERM");
  } catch {}
  try {
    nextProc.kill("SIGTERM");
  } catch {}
  process.exit(0);
};

process.on("SIGINT", temizle);
process.on("SIGTERM", temizle);
nextProc.on("exit", (code) => {
  try {
    apiProc.kill("SIGTERM");
  } catch {}
  process.exit(code ?? 0);
});
