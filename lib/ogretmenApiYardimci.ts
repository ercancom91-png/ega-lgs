import { depoOku } from "./oracleServerDb";
import { ogretmenOturumBul } from "./ogretmenDb";

/** İstek başlığındaki "Authorization: Bearer <token>" değerini döndürür. */
export function bearerToken(req: Request): string {
  return (req.headers.get("authorization") || "")
    .replace(/^Bearer\s+/i, "")
    .trim();
}

/** Geçerli öğretmen oturumu yoksa null döner. */
export function ogretmenDogrula(
  req: Request
): { ogretmenId: string; token: string } | null {
  const token = bearerToken(req);
  const oturum = ogretmenOturumBul(depoOku(), token);
  if (!oturum) return null;
  return { ogretmenId: oturum.ogretmen.ogretmenId, token };
}

export const OTURUM_YOK = {
  ok: false as const,
  mesaj: "Öğretmen oturumu bulunamadı veya süresi doldu. Lütfen tekrar giriş yapın.",
};
