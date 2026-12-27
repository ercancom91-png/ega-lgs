"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ogrenciIstek } from "@/lib/ogretmenApi";
import type { OgrenciOdevKaydi } from "@/lib/ogretmenTipleri";

interface Yanit {
  ok: true;
  atamalar: OgrenciOdevKaydi[];
}

/**
 * Öğrenci ana sayfasındaki "ÖDEVLERİM" paneli: öğrencinin atanmış ve
 * tamamlanmış ödevlerini demo sunucudan (`/api/ogrenci/odevler`) çeker.
 */
export default function OgrenciOdevPanel() {
  const [atamalar, setAtamalar] = useState<OgrenciOdevKaydi[]>([]);

  useEffect(() => {
    let iptal = false;
    void ogrenciIstek<Yanit>("odevler").then((r) => {
      if (iptal) return;
      if (r && r.ok) setAtamalar(r.atamalar || []);
    });
    return () => {
      iptal = true;
    };
  }, []);

  if (atamalar.length === 0) {
    return (
      <div>
        <p className="eyebrow">ÖDEVLERİM</p>
        <p className="small muted" style={{ marginTop: 8 }}>
          Bu ders için atanmamış bir ödev bulunamadı.
        </p>
      </div>
    );
  }

  return (
    <div>
      <p className="eyebrow">ÖDEVLERİM</p>
      <div className="stack" style={{ gap: 10, marginTop: 8 }}>
        {atamalar.map((a) => (
          <div key={a.atamaId} className="panel panel-pad" style={{ padding: 14 }}>
            <div className="between wrap">
              <b style={{ fontSize: 14 }}>{a.baslik}</b>
              <span
                className={`pill ${a.durum === "tamamlandi" ? "green" : "acc"}`}
              >
                {a.durum === "tamamlandi" ? "Tamamlandı" : "Sıra bekliyor"}
              </span>
            </div>
            <p className="small muted" style={{ margin: "6px 0 0" }}>
              {a.ders || "—"} · {a.soruSayisi} soru
              {a.puan != null && ` · %${Math.round((a.puan / 100) * 100)}`}
            </p>
          </div>
        ))}
      </div>
      <Link href="/odevler/" className="btn btn-sm" style={{ marginTop: 14 }}>
        Tüm ödevleri gör →
      </Link>
    </div>
  );
}
