/**
 * EGA Oracle SQL — TARAYICI (GitHub Pages statik) depolama bağlamı.
 *
 * GitHub Pages yalnızca statik dosya sunduğundan API çalıştıramaz. Bu modül
 * aynı Oracle çekirdeğini (lib/oracleCekirdek.ts) tarayıcı içinde localStorage
 * üzerinde çalıştırır; demo verileri (lib/tarayiciDemoVeri.json) ilk açılışta
 * tohum olarak yüklenir. Rider/Next sunucu modu bu dosyayı hiç kullanmaz.
 */
import {
  bosDepo,
  oracleCekirdekKur,
  type OracleRelationalStore,
} from "./oracleCekirdek";
import { sha256Hex } from "./sha256";
import demoVeri from "./tarayiciDemoVeri.json";

const DEPO_ANAHTAR = "ega.lgs.tarayici.depo.v1";
const SURUM_ANAHTAR = "ega.lgs.tarayici.surum.v1";
/** Tohum verisi değiştiğinde artırın: tarayıcıdaki eski demo depo sıfırlanır. */
export const DEMO_SURUM = "2026-12-26.1";

let bellekDepo: OracleRelationalStore | null = null;

function demoKopyala(): OracleRelationalStore {
  const ham = demoVeri as unknown as Partial<OracleRelationalStore>;
  const temel = bosDepo();
  for (const k of Object.keys(temel) as (keyof OracleRelationalStore)[]) {
    const deger = ham[k];
    if (Array.isArray(deger)) {
      (temel as unknown as Record<string, unknown>)[k] = JSON.parse(
        JSON.stringify(deger)
      );
    }
  }
  return temel;
}

function depoAl(): OracleRelationalStore {
  if (typeof window === "undefined") {
    return bellekDepo ? (JSON.parse(JSON.stringify(bellekDepo)) as OracleRelationalStore) : demoKopyala();
  }
  try {
    const surum = window.localStorage.getItem(SURUM_ANAHTAR);
    const ham = window.localStorage.getItem(DEPO_ANAHTAR);
    if (surum === DEMO_SURUM && ham) {
      const parsed = JSON.parse(ham);
      return { ...bosDepo(), ...parsed };
    }
    const yeni = demoKopyala();
    window.localStorage.setItem(DEPO_ANAHTAR, JSON.stringify(yeni));
    window.localStorage.setItem(SURUM_ANAHTAR, DEMO_SURUM);
    return yeni;
  } catch {
    if (!bellekDepo) bellekDepo = demoKopyala();
    return JSON.parse(JSON.stringify(bellekDepo)) as OracleRelationalStore;
  }
}

function depoYaz(db: OracleRelationalStore) {
  const kopya = JSON.stringify(db);
  if (typeof window === "undefined") {
    bellekDepo = JSON.parse(kopya) as OracleRelationalStore;
    return;
  }
  try {
    window.localStorage.setItem(DEPO_ANAHTAR, kopya);
    window.localStorage.setItem(SURUM_ANAHTAR, DEMO_SURUM);
  } catch {
    bellekDepo = JSON.parse(kopya) as OracleRelationalStore;
  }
}

/** Tarayıcıdaki demo verisini tohum haline döndürür. */
export function tarayiciDemoDepoyuSifirla(): void {
  if (typeof window === "undefined") {
    bellekDepo = demoKopyala();
    return;
  }
  try {
    window.localStorage.removeItem(DEPO_ANAHTAR);
    window.localStorage.removeItem(SURUM_ANAHTAR);
  } catch {
    /* yoksay */
  }
  bellekDepo = null;
}

function rastgeleBaytlar(n: number): Uint8Array {
  const a = new Uint8Array(n);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(a);
  } else {
    for (let i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256);
  }
  return a;
}

function baytHex(a: Uint8Array): string {
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}

function rastgeleHexTarayici(bayt: number): string {
  return baytHex(rastgeleBaytlar(bayt));
}

function rastgeleIntTarayici(min: number, max: number): number {
  const aralik = max - min;
  if (aralik <= 0) return min;
  const limit = Math.floor(0x100000000 / aralik) * aralik;
  const u = new Uint32Array(1);
  let v = 0;
  do {
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      crypto.getRandomValues(u);
      v = u[0];
    } else {
      v = Math.floor(Math.random() * 0x100000000);
    }
  } while (v >= limit);
  return min + (v % aralik);
}

oracleCekirdekKur({
  depoOku: depoAl,
  depoKaydet: depoYaz,
  logOracleSql: () => {
    /* tarayıcı demo modunda SQL log dosyası tutulmaz */
  },
  rastgeleTuzUret: () => rastgeleHexTarayici(16),
  // Sunucudaki crypto.createHash("sha256").update("ega-oracle-v1:tuz:parola") ile birebir aynı
  parolaHashle: (tuz, parola) => sha256Hex(`ega-oracle-v1:${tuz}:${parola}`),
  epostaGonder: () => false,
  rastgeleHex: rastgeleHexTarayici,
  rastgeleInt: rastgeleIntTarayici,
});
