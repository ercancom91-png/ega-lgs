import { NextResponse } from "next/server";
import { depoOku } from "@/lib/oracleServerDb";
import { ogretmenCikisYap, ogretmenOturumBul } from "@/lib/ogretmenDb";

export const dynamic = "force-dynamic";

function tokenAl(req: Request): string {
  return (req.headers.get("authorization") || "")
    .replace(/^Bearer\s+/i, "")
    .trim();
}

export async function GET(req: Request) {
  const db = depoOku();
  const oturum = ogretmenOturumBul(db, tokenAl(req));
  if (!oturum) {
    return NextResponse.json(
      { ok: false, mesaj: "Öğretmen oturumu bulunamadı veya süresi doldu." },
      { status: 401 }
    );
  }
  const o = oturum.ogretmen;
  return NextResponse.json({
    ok: true,
    ogretmen: {
      id: o.ogretmenId,
      ad: o.ad,
      soyad: o.soyad,
      eposta: o.eposta,
      brans: o.brans || "",
      okul: o.okul || "",
      foto: o.fotoClob || undefined,
    },
  });
}

export async function DELETE(req: Request) {
  ogretmenCikisYap(tokenAl(req));
  return NextResponse.json({ ok: true });
}
