import { NextResponse } from "next/server";
import { bearerToken } from "@/lib/ogretmenApiYardimci";
import { ogrenciOdevGonder } from "@/lib/ogretmenDb";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const sonuc = ogrenciOdevGonder(bearerToken(req), body);
    if (!sonuc.ok) {
      return NextResponse.json(
        { ok: false, mesaj: sonuc.mesaj },
        { status: sonuc.mesaj.includes("giriş") ? 401 : 400 }
      );
    }
    return NextResponse.json(sonuc);
  } catch {
    return NextResponse.json(
      { ok: false, mesaj: "Ödev gönderilirken bir hata oluştu." },
      { status: 500 }
    );
  }
}
