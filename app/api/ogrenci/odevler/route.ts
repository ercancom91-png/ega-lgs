import { NextResponse } from "next/server";
import { bearerToken } from "@/lib/ogretmenApiYardimci";
import { ogrenciOdevleri } from "@/lib/ogretmenDb";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sonuc = ogrenciOdevleri(bearerToken(req));
  if (!sonuc.ok) {
    return NextResponse.json({ ok: false, mesaj: sonuc.mesaj }, { status: 401 });
  }
  return NextResponse.json({ ok: true, atamalar: sonuc.atamalar });
}
