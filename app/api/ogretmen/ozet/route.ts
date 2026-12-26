import { NextResponse } from "next/server";
import { depoOku } from "@/lib/oracleServerDb";
import { ogretmenOturumBul, ogretmenOzet } from "@/lib/ogretmenDb";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const token = (req.headers.get("authorization") || "")
    .replace(/^Bearer\s+/i, "")
    .trim();
  const db = depoOku();
  const oturum = ogretmenOturumBul(db, token);
  if (!oturum) {
    return NextResponse.json(
      { ok: false, mesaj: "Öğretmen oturumu bulunamadı." },
      { status: 401 }
    );
  }
  return NextResponse.json({
    ok: true,
    ...ogretmenOzet(oturum.ogretmen.ogretmenId),
  });
}
