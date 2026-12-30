"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ogretmenIstek } from "@/lib/ogretmenApi";
import { yeniKimlik, type OdevDurumu, type OdevSoru } from "@/lib/ogretmenTipleri";

type BlokTip = "bilgi" | "coktan_secmeli" | "bosluk_doldurma" | "eslestirme" | "dogru_yanlis" | "acik_uclu";
type Kagit = "A4" | "A5" | "Letter";
type Yon = "dikey" | "yatay";
type Kenar = "dar" | "normal" | "genis";

interface Cift { id: string; sol: string; sag: string; }
interface Blok {
  id: string;
  tip: BlokTip;
  metin: string;
  secenekler?: string[];
  dogruIndex?: number;
  kelimeBankasi?: boolean;
  cevapAnahtari?: boolean;
  ciftler?: Cift[];
  karisikSag?: string[]; // preview order
  dogruYanlis?: "Doğru" | "Yanlış";
}

const KAGIT: Record<Kagit, { w: number; h: number; etiket: string }> = {
  A4: { w: 210, h: 297, etiket: "A4" },
  A5: { w: 148, h: 210, etiket: "A5" },
  Letter: { w: 216, h: 279, etiket: "Letter" },
};
const KENAR: Record<Kenar, { mm: number; etiket: string }> = {
  dar: { mm: 10, etiket: "Dar" },
  normal: { mm: 18, etiket: "Normal" },
  genis: { mm: 28, etiket: "Geniş" },
};

function uid() { return yeniKimlik("blok"); }
function harf(i: number) { return String.fromCharCode(65 + i); }
function karistir<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function parantezKelimeler(metin: string): string[] {
  const out: string[] = [];
  const re = /\[([^\]]+)\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(metin))) out.push(m[1].trim());
  return out.filter(Boolean);
}
function boslukMetni(metin: string): string {
  return metin.replace(/\[([^\]]+)\]/g, "__________");
}

function varsayilanBlok(tip: BlokTip): Blok {
  if (tip === "bilgi") return { id: uid(), tip, metin: "Ad Soyad: ____________________    Sınıf/No: ________    Tarih: __.__.____" };
  if (tip === "coktan_secmeli") return { id: uid(), tip, metin: "Sorusunu buraya yazın.", secenekler: ["Seçenek A", "Seçenek B", "Seçenek C", "Seçenek D"], dogruIndex: 0, cevapAnahtari: false };
  if (tip === "bosluk_doldurma") return { id: uid(), tip, metin: "Tabanlar eşitse çarpma işleminde üsler [toplanır].", kelimeBankasi: true, cevapAnahtari: false };
  if (tip === "eslestirme") {
    const ciftler = [ {id:uid(),sol:"Kavram 1",sag:"Karşılık 1"}, {id:uid(),sol:"Kavram 2",sag:"Karşılık 2"}, {id:uid(),sol:"Kavram 3",sag:"Karşılık 3"} ];
    return { id: uid(), tip, metin: "Aşağıdaki ifadeleri doğru karşılıklarıyla eşleştirin.", ciftler, karisikSag: karistir(ciftler.map(c=>c.sag)), cevapAnahtari: false };
  }
  if (tip === "dogru_yanlis") return { id: uid(), tip, metin: "İfadeyi buraya yazın.", dogruYanlis: "Doğru", cevapAnahtari: false };
  return { id: uid(), tip, metin: "Açık uçlu sorunuzu buraya yazın." };
}

function sablonUret(ad: string): { baslik: string; bloklar: Blok[] } {
  if (ad === "klasik") return {
    baslik: "Çalışma Kağıdı",
    bloklar: [
      { ...varsayilanBlok("bilgi") },
      { ...varsayilanBlok("coktan_secmeli"), metin: "1. soruyu buraya yazın." },
      { ...varsayilanBlok("coktan_secmeli"), metin: "2. soruyu buraya yazın." },
      { ...varsayilanBlok("bosluk_doldurma") },
      { ...varsayilanBlok("acik_uclu") },
    ],
  };
  if (ad === "mini") return {
    baslik: "LGS Mini Deneme",
    bloklar: [
      { ...varsayilanBlok("bilgi"), metin: "Ad Soyad: ____________________    Süre: 20 dk    Puan: ____" },
      { ...varsayilanBlok("coktan_secmeli"), metin: "Aşağıdakilerden hangisi doğrudur?" },
      { ...varsayilanBlok("coktan_secmeli"), metin: "Verilen bilgiye göre hangisine ulaşılır?" },
      { ...varsayilanBlok("coktan_secmeli"), metin: "Bu sorunun doğru cevabı hangisidir?" },
      { ...varsayilanBlok("dogru_yanlis"), metin: "Aşağıdaki ifadeyi değerlendiriniz." },
    ],
  };
  if (ad === "foyu") return {
    baslik: "Konu Tekrar Föyü",
    bloklar: [
      { ...varsayilanBlok("bilgi") },
      { ...varsayilanBlok("bosluk_doldurma"), metin: "Konu özeti: Önemli kavram [buraya] yazılır." },
      { ...varsayilanBlok("eslestirme") },
      { ...varsayilanBlok("acik_uclu"), metin: "Konuyu kendi cümlelerinle özetle." },
    ],
  };
  return { baslik: "Yeni Ödev", bloklar: [{ ...varsayilanBlok("bilgi") }] };
}

function bloklariSorularaDonustur(bloklar: Blok[]): OdevSoru[] {
  const out: OdevSoru[] = [];
  for (const b of bloklar) {
    if (b.tip === "bilgi") continue;
    if (b.tip === "coktan_secmeli") {
      const sec = (b.secenekler || ["A","B","C","D"]).slice(0,5).map((m,i)=>({ id: harf(i), metin: m }));
      const dogru = harf(Math.min(b.dogruIndex ?? 0, sec.length-1));
      out.push({ id: b.id, tip: "coktan_secmeli", metinHtml: b.metin, secenekler: sec, dogru, puan: 1 });
    } else if (b.tip === "bosluk_doldurma") {
      const kelimeler = parantezKelimeler(b.metin);
      const bosluklar = kelimeler.map((k)=>({ id: yeniKimlik("b"), cevaplar: k }));
      out.push({ id: b.id, tip: "bosluk_doldurma", metinHtml: boslukMetni(b.metin), bosluklar, puan: 1 });
    } else if (b.tip === "eslestirme") {
      const c = (b.ciftler || []).filter(x=>x.sol.trim()&&x.sag.trim()).map(x=>({ id: x.id || yeniKimlik("c"), sol: x.sol, sag: x.sag }));
      out.push({ id: b.id, tip: "eslestirme", metinHtml: b.metin, ciftler: c, puan: 1 });
    } else if (b.tip === "dogru_yanlis") {
      out.push({ id: b.id, tip: "dogru_yanlis", metinHtml: b.metin, dogru: b.dogruYanlis === "Doğru" ? "D" : "Y", puan: 1 });
    } else {
      out.push({ id: b.id, tip: "kisa_cevap", metinHtml: b.metin, puan: 1 });
    }
  }
  return out;
}

export default function OdevOlusturSayfasi() {
  const router = useRouter();
  const [baslik, setBaslik] = useState("Yeni Ödev");
  const [aciklama, setAciklama] = useState("");
  const [tur, setTur] = useState<"odev"|"deneme"|"etkinlik"|"calisma">("odev");
  const [ders, setDers] = useState("Matematik");
  const [sureDk, setSureDk] = useState(0);
  const [sinifSeviyesi, setSinifSeviyesi] = useState("8");
  const [kagit, setKagit] = useState<Kagit>("A4");
  const [yon, setYon] = useState<Yon>("dikey");
  const [kenar, setKenar] = useState<Kenar>("normal");
  const [bloklar, setBloklar] = useState<Blok[]>(() => sablonUret("klasik").bloklar);
  const [seciliId, setSeciliId] = useState<string | null>(null);
  const [kaydediliyor, setKaydediliyor] = useState<"taslak"|"yayinla"|null>(null);
  const [mesaj, setMesaj] = useState<string | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [duzenlenenId, setDuzenlenenId] = useState<string | null>(null);
  const [duzenlenenDurum, setDuzenlenenDurum] = useState<OdevDurumu | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    if (!id) return;
    (async () => {
      const yanit = await ogretmenIstek<any>(`/api/odev?id=${encodeURIComponent(id)}`);
      if (!yanit.ok || !yanit.veri?.odev) return;
      const o = yanit.veri.odev;
      setDuzenlenenId(o.id); setDuzenlenenDurum(o.durum);
      setBaslik(o.baslik || "Ödev"); setAciklama(o.aciklama || ""); setTur(o.tur || "odev");
      setDers(o.ders || "Matematik"); setSureDk(o.sureDk || 0); setSinifSeviyesi(o.sinifSeviyesi || "8");
      // Basit geri-yükleme: mevcut soruları bloklara çevir.
      const yuklenen: Blok[] = [{ ...varsayilanBlok("bilgi") }];
      for (const s of (o.sorular || []) as OdevSoru[]) {
        if (s.tip === "coktan_secmeli") {
          const sec = (s.secenekler || []).map(x=>x.metin);
          const dogruIndex = Math.max(0, (s.secenekler||[]).findIndex(x=>x.id===s.dogru));
          yuklenen.push({ id:s.id, tip:"coktan_secmeli", metin:s.metinHtml || "", secenekler: sec.length?sec:["A","B","C","D"], dogruIndex, cevapAnahtari:false });
        } else if (s.tip === "bosluk_doldurma") {
          const cevaplar = (s.bosluklar||[]).map(b=>b.cevaplar).filter(Boolean);
          const metin = (s.metinHtml || "") + (cevaplar.length ? " " + cevaplar.map(c=>`[${c}]`).join(" ") : "");
          yuklenen.push({ id:s.id, tip:"bosluk_doldurma", metin, kelimeBankasi:true, cevapAnahtari:false });
        } else if (s.tip === "eslestirme") {
          const c = (s.ciftler||[]).map(x=>({id:x.id||uid(), sol:x.sol, sag:x.sag}));
          yuklenen.push({ id:s.id, tip:"eslestirme", metin:s.metinHtml||"", ciftler:c, karisikSag:karistir(c.map(x=>x.sag)), cevapAnahtari:false });
        } else if (s.tip === "dogru_yanlis") {
          yuklenen.push({ id:s.id, tip:"dogru_yanlis", metin:s.metinHtml||"", dogruYanlis: s.dogru==="D" ? "Doğru":"Yanlış", cevapAnahtari:false });
        } else {
          yuklenen.push({ id:s.id, tip:"acik_uclu", metin:s.metinHtml||"" });
        }
      }
      if (yuklenen.length > 0) setBloklar(yuklenen);
    })();
  }, []);

  const sayfaBoyut = useMemo(() => {
    const b = KAGIT[kagit];
    const en = yon === "dikey" ? b.w : b.h;
    const boy = yon === "dikey" ? b.h : b.w;
    return { en, boy, kenar: KENAR[kenar].mm };
  }, [kagit, yon, kenar]);

  const secili = bloklar.find(b => b.id === seciliId) || null;

  function guncelle(id: string, patch: Partial<Blok>) {
    setBloklar(prev => prev.map(b => b.id === id ? { ...b, ...patch } : b));
  }
  function ekle(tip: BlokTip) {
    const b = varsayilanBlok(tip);
    setBloklar(prev => [...prev, b]);
    setSeciliId(b.id);
  }
  function sil(id: string) { setBloklar(prev => prev.filter(b => b.id !== id)); if (seciliId===id) setSeciliId(null); }
  function tasi(id: string, yonu: -1|1) {
    setBloklar(prev => { const i = prev.findIndex(b=>b.id===id); const j=i+yonu; if(i<0||j<0||j>=prev.length) return prev; const a=[...prev]; const [x]=a.splice(i,1); a.splice(j,0,x); return a; });
  }
  function sablonUygula(ad: string) {
    const s = sablonUret(ad);
    setBaslik(s.baslik); setBloklar(s.bloklar); setSeciliId(null); setMesaj(`"${s.baslik}" şablonu uygulandı.`);
  }

  function boslukYap() {
    const el = textareaRef.current;
    if (!secili || secili.tip !== "bosluk_doldurma" || !el) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const secilen = secili.metin.slice(start, end).trim();
    if (!secilen) { setHata("Önce boşluk yapılacak kelimeyi seçin."); return; }
    const yeni = secili.metin.slice(0,start) + `[${secilen}]` + secili.metin.slice(end);
    guncelle(secili.id, { metin: yeni });
    setHata(null);
  }

  function ciftGuncelle(blokId: string, ciftId: string, alan: "sol"|"sag", deger: string) {
    setBloklar(prev => prev.map(b => {
      if (b.id !== blokId) return b;
      const ciftler = (b.ciftler||[]).map(c => c.id===ciftId ? {...c,[alan]:deger} : c);
      return { ...b, ciftler, karisikSag: karistir(ciftler.map(x=>x.sag).filter(Boolean)) };
    }));
  }
  function ciftEkle(blokId: string) {
    setBloklar(prev => prev.map(b => {
      if (b.id !== blokId) return b;
      const ciftler = [...(b.ciftler||[]), {id:uid(), sol:"", sag:""}];
      return { ...b, ciftler };
    }));
  }
  function ciftSil(blokId: string, ciftId: string) {
    setBloklar(prev => prev.map(b => {
      if (b.id !== blokId) return b;
      const ciftler = (b.ciftler||[]).filter(c=>c.id!==ciftId);
      return { ...b, ciftler, karisikSag: karistir(ciftler.map(x=>x.sag).filter(Boolean)) };
    }));
  }
  function yenidenKaristir(blokId: string) {
    setBloklar(prev => prev.map(b => b.id!==blokId ? b : { ...b, karisikSag: karistir((b.ciftler||[]).map(x=>x.sag).filter(Boolean)) }));
  }

  async function kaydet(durum: "taslak"|"yayinla") {
    setHata(null); setMesaj(null);
    if (!baslik.trim()) { setHata("Başlık gerekli."); return; }
    const sorular = bloklariSorularaDonustur(bloklar);
    if (sorular.length === 0) { setHata("Kaydetmek için en az bir soru bloğu ekleyin."); return; }
    setKaydediliyor(durum);
    const govde = { baslik: baslik.trim(), aciklama: aciklama.trim() || undefined, tur, ders, sinifSeviyesi, sureDk, durum: durum === "yayinla" ? "yayinda" : "taslak", sorular };
    const url = duzenlenenId ? `/api/odev?id=${encodeURIComponent(duzenlenenId)}` : "/api/odev";
    const yontem = duzenlenenId ? "PATCH" : "POST";
    const yanit = await ogretmenIstek<any>(url, { method: yontem, body: JSON.stringify(govde) });
    setKaydediliyor(null);
    if (!yanit.ok) { setHata(yanit.mesaj || "Kaydedilemedi."); return; }
    setMesaj(durum === "yayinla" ? "Ödev yayınlandı." : "Taslak kaydedildi.");
    if (!duzenlenenId && yanit.veri?.odev?.id) { setDuzenlenenId(yanit.veri.odev.id); setDuzenlenenDurum(yanit.veri.odev.durum); }
    if (durum === "yayinla") setTimeout(()=> router.push("/ogretmen/odevler/"), 700);
  }

  const yazdir = () => window.print();

  return (
    <div className="studio-sayfa">
      <div className="studio-ust no-print">
        <div>
          <p className="eyebrow" style={{marginBottom:6}}>ÖDEV STÜDYOSU</p>
          <h1 className="h-sec" style={{fontSize:28, margin:0}}>Ödev Oluştur</h1>
          <p className="small muted" style={{marginTop:6}}>Yazıcı odaklı, temiz çalışma kağıdı hazırlayın.</p>
        </div>
        <div className="row wrap" style={{gap:10}}>
          <button type="button" className="btn btn-ghost" onClick={()=>kaydet("taslak")} disabled={!!kaydediliyor}>{kaydediliyor==="taslak"?"Kaydediliyor…":"Taslak Kaydet"}</button>
          <button type="button" className="btn btn-ghost" onClick={()=>kaydet("yayinla")} disabled={!!kaydediliyor}>{kaydediliyor==="yayinla"?"Yayınlanıyor…":"Yayınla"}</button>
          <button type="button" className="btn btn-primary" onClick={yazdir}>Yazdır / PDF İndir</button>
        </div>
      </div>

      {hata && <div className="uyari uyari-kirmizi no-print" style={{marginBottom:12}}>{hata}</div>}
      {mesaj && <div className="uyari uyari-yesil no-print" style={{marginBottom:12}}>{mesaj}</div>}

      <div className="studio-grid">
        <aside className="studio-sol no-print">
          <div className="studio-panel">
            <h3 className="studio-panel-baslik">Kağıt Ayarları</h3>
            <label className="studio-label">Başlık<input className="studio-input" value={baslik} onChange={e=>setBaslik(e.target.value)} /></label>
            <div className="studio-iki">
              <label className="studio-label">Kağıt boyutu
                <select className="studio-input" value={kagit} onChange={e=>setKagit(e.target.value as Kagit)}>
                  <option value="A4">A4</option><option value="A5">A5</option><option value="Letter">Letter</option>
                </select>
              </label>
              <label className="studio-label">Yönelim
                <select className="studio-input" value={yon} onChange={e=>setYon(e.target.value as Yon)}>
                  <option value="dikey">Dikey</option><option value="yatay">Yatay</option>
                </select>
              </label>
            </div>
            <label className="studio-label">Kenar boşluğu
              <select className="studio-input" value={kenar} onChange={e=>setKenar(e.target.value as Kenar)}>
                <option value="dar">Dar</option><option value="normal">Normal</option><option value="genis">Geniş</option>
              </select>
            </label>
            <div className="studio-iki">
              <label className="studio-label">Ders
                <select className="studio-input" value={ders} onChange={e=>setDers(e.target.value)}>
                  {["Türkçe","Matematik","Fen Bilimleri","İnkılap Tarihi","Din Kültürü","İngilizce"].map(d=><option key={d} value={d}>{d}</option>)}
                </select>
              </label>
              <label className="studio-label">Tür
                <select className="studio-input" value={tur} onChange={e=>setTur(e.target.value as any)}>
                  <option value="odev">Ödev</option><option value="deneme">Deneme</option><option value="etkinlik">Etkinlik</option><option value="calisma">Çalışma Kağıdı</option>
                </select>
              </label>
            </div>
          </div>

          <div className="studio-panel">
            <h3 className="studio-panel-baslik">Hazır Şablonlar</h3>
            <div className="studio-sablonlar">
              {[["klasik","Klasik Çalışma Kağıdı"],["mini","LGS Mini Deneme"],["foyu","Konu Tekrar Föyü"],["bos","Boş Şablon"]].map(([id,ad])=>(
                <button key={id} type="button" className="studio-sablon-btn" onClick={()=>sablonUygula(id)}>{ad}</button>
              ))}
            </div>
          </div>

          <div className="studio-panel">
            <h3 className="studio-panel-baslik">Blok Ekle</h3>
            <div className="studio-sablonlar">
              <button type="button" className="studio-sablon-btn" onClick={()=>ekle("bilgi")}>Öğrenci Bilgi Başlığı</button>
              <button type="button" className="studio-sablon-btn" onClick={()=>ekle("coktan_secmeli")}>Çoktan Seçmeli</button>
              <button type="button" className="studio-sablon-btn" onClick={()=>ekle("bosluk_doldurma")}>Boşluk Doldurma</button>
              <button type="button" className="studio-sablon-btn" onClick={()=>ekle("eslestirme")}>Eşleştirme</button>
              <button type="button" className="studio-sablon-btn" onClick={()=>ekle("dogru_yanlis")}>Doğru / Yanlış</button>
              <button type="button" className="studio-sablon-btn" onClick={()=>ekle("acik_uclu")}>Açık Uçlu</button>
            </div>
          </div>

          {secili && (
            <div className="studio-panel">
              <h3 className="studio-panel-baslik">Seçili Bloğu Düzenle</h3>
              <label className="studio-label">Metin
                <textarea ref={textareaRef} className="studio-input" rows={secili.tip==="bosluk_doldurma"?4:3} value={secili.metin} onChange={e=>guncelle(secili.id,{metin:e.target.value})} />
              </label>

              {secili.tip === "bosluk_doldurma" && (
                <>
                  <div className="row wrap" style={{gap:8, marginTop:8}}>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={boslukYap}>Boşluk Yap</button>
                  </div>
                  <p className="small muted" style={{marginTop:8}}>Kelimeyi seçip “Boşluk Yap”a basın veya köşeli parantez kullanın: [kelime]</p>
                  <label className="studio-check"><input type="checkbox" checked={!!secili.kelimeBankasi} onChange={e=>guncelle(secili.id,{kelimeBankasi:e.target.checked})} /> Kelime Bankası Ekle</label>
                  <label className="studio-check"><input type="checkbox" checked={!!secili.cevapAnahtari} onChange={e=>guncelle(secili.id,{cevapAnahtari:e.target.checked})} /> Cevap Anahtarı Göster</label>
                </>
              )}

              {secili.tip === "coktan_secmeli" && (
                <div style={{marginTop:8, display:"grid", gap:8}}>
                  {(secili.secenekler||[]).map((opt,i)=>(
                    <div key={i} className="studio-sec-satir">
                      <input type="radio" name={`dogru-${secili.id}`} checked={secili.dogruIndex===i} onChange={()=>guncelle(secili.id,{dogruIndex:i})} />
                      <span className="studio-harf">{harf(i)}</span>
                      <input className="studio-input" value={opt} onChange={e=>{ const ns=[...(secili.secenekler||[])]; ns[i]=e.target.value; guncelle(secili.id,{secenekler:ns}); }} />
                    </div>
                  ))}
                  <label className="studio-check"><input type="checkbox" checked={!!secili.cevapAnahtari} onChange={e=>guncelle(secili.id,{cevapAnahtari:e.target.checked})} /> Cevap Anahtarı Göster</label>
                </div>
              )}

              {secili.tip === "eslestirme" && (
                <div style={{marginTop:8, display:"grid", gap:8}}>
                  <div className="studio-es-baslik"><span>Sol İfade</span><span>Sağ Karşılık</span><span></span></div>
                  {(secili.ciftler||[]).map((c,idx)=>(
                    <div key={c.id} className="studio-es-satir">
                      <input className="studio-input" value={c.sol} placeholder={`Sol ${idx+1}`} onChange={e=>ciftGuncelle(secili.id,c.id,"sol",e.target.value)} />
                      <input className="studio-input" value={c.sag} placeholder={`Sağ ${idx+1}`} onChange={e=>ciftGuncelle(secili.id,c.id,"sag",e.target.value)} onKeyDown={e=>{ if(e.key==="Enter"){ e.preventDefault(); ciftEkle(secili.id); } }} />
                      <button type="button" className="studio-mini-btn" onClick={()=>ciftSil(secili.id,c.id)}>Sil</button>
                    </div>
                  ))}
                  <div className="row wrap" style={{gap:8}}>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={()=>ciftEkle(secili.id)}>+ Yeni Çift Ekle</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={()=>yenidenKaristir(secili.id)}>Yeniden Karıştır</button>
                  </div>
                  <label className="studio-check"><input type="checkbox" checked={!!secili.cevapAnahtari} onChange={e=>guncelle(secili.id,{cevapAnahtari:e.target.checked})} /> Cevap Anahtarı Göster</label>
                </div>
              )}

              {secili.tip === "dogru_yanlis" && (
                <div style={{marginTop:8, display:"grid", gap:8}}>
                  <div className="row" style={{gap:10}}>
                    <label className="studio-check"><input type="radio" name={`dy-${secili.id}`} checked={secili.dogruYanlis==="Doğru"} onChange={()=>guncelle(secili.id,{dogruYanlis:"Doğru"})} /> Doğru</label>
                    <label className="studio-check"><input type="radio" name={`dy-${secili.id}`} checked={secili.dogruYanlis==="Yanlış"} onChange={()=>guncelle(secili.id,{dogruYanlis:"Yanlış"})} /> Yanlış</label>
                  </div>
                  <label className="studio-check"><input type="checkbox" checked={!!secili.cevapAnahtari} onChange={e=>guncelle(secili.id,{cevapAnahtari:e.target.checked})} /> Cevap Anahtarı Göster</label>
                </div>
              )}
            </div>
          )}
        </aside>

        <main className="studio-orta">
          <div className="studio-canvas">
            <div className="studio-kagit" style={{ width: `${sayfaBoyut.en}mm`, minHeight: `${sayfaBoyut.boy}mm`, padding: `${sayfaBoyut.kenar}mm` }}>
              <div className="studio-kagit-ic">
                <div className="studio-kagit-baslik">
                  <div>
                    <div className="studio-kagit-okul">EGA LGS</div>
                    <h2>{baslik || "Çalışma Kağıdı"}</h2>
                    <div className="studio-kagit-meta">{ders} • {tur === "deneme" ? "Mini Deneme" : tur === "etkinlik" ? "Etkinlik" : tur === "calisma" ? "Konu Tekrar Föyü" : "Ödev"}</div>
                  </div>
                  <div className="studio-kagit-sag">{sureDk > 0 ? `${sureDk} dk` : ""}</div>
                </div>

                {bloklar.map((b, index) => {
                  const soruNo = bloklar.slice(0,index).filter(x=>x.tip!=="bilgi").length + 1;
                  return (
                    <div key={b.id} className={`studio-blok ${seciliId===b.id ? "secili":""}`} onClick={()=>setSeciliId(b.id)}>
                      <div className="studio-blok-kontrol no-print">
                        <button type="button" onClick={(e)=>{e.stopPropagation(); tasi(b.id,-1);}}>Yukarı</button>
                        <button type="button" onClick={(e)=>{e.stopPropagation(); tasi(b.id,1);}}>Aşağı</button>
                        <button type="button" onClick={(e)=>{e.stopPropagation(); sil(b.id);}}>Sil</button>
                      </div>

                      {b.tip === "bilgi" ? (
                        <div className="studio-bilgi-satir">{b.metin}</div>
                      ) : (
                        <div className="studio-soru">
                          <div className="studio-soru-metin"><span className="studio-soru-no">{soruNo}.</span><span>{b.tip==="bosluk_doldurma" ? boslukMetni(b.metin) : b.metin}</span></div>

                          {b.tip === "coktan_secmeli" && (
                            <div className="studio-secenekler">
                              {(b.secenekler||[]).map((opt,i)=>(
                                <div key={i} className="studio-secenek"><span className="studio-harf">{harf(i)})</span><span>{opt}</span>{b.cevapAnahtari && b.dogruIndex===i ? <span className="studio-cevap"> (Cevap)</span> : null}</div>
                              ))}
                            </div>
                          )}

                          {b.tip === "bosluk_doldurma" && (
                            <div className="studio-bosluk-alan">
                              {b.kelimeBankasi && (
                                <div className="studio-kelime-bankasi"><span className="studio-kelime-baslik">Kelime Bankası</span><div className="studio-kelimeler">{karistir(parantezKelimeler(b.metin)).map((k,i)=><span key={i} className="studio-kelime">{k}</span>)}</div></div>
                              )}
                              {b.cevapAnahtari && <div className="studio-cevap">Cevap: {parantezKelimeler(b.metin).join(", ") || "—"}</div>}
                            </div>
                          )}

                          {b.tip === "eslestirme" && (
                            <div className="studio-eslestirme">
                              <div className="studio-es-grid">
                                <div className="studio-es-col">
                                  {(b.ciftler||[]).map((c,i)=>(<div key={c.id} className="studio-es-item"><b>{i+1}.</b> <span>{c.sol || "—"}</span> <span className="studio-es-bosluk">(   )</span></div>))}
                                </div>
                                <div className="studio-es-col">
                                  {(b.karisikSag && b.karisikSag.length ? b.karisikSag : (b.ciftler||[]).map(c=>c.sag)).map((s,i)=>(<div key={i} className="studio-es-item"><b>{harf(i)}.</b> <span>{s || "—"}</span></div>))}
                                </div>
                              </div>
                              {b.cevapAnahtari && <div className="studio-cevap">Cevap anahtarı: {(b.ciftler||[]).map((c,i)=>`${i+1}-${harf((b.karisikSag||[]).indexOf(c.sag))}`).join("  ")}</div>}
                            </div>
                          )}

                          {b.tip === "dogru_yanlis" && (
                            <div className="studio-dy">
                              <span>( ) Doğru</span><span>( ) Yanlış</span>
                              {b.cevapAnahtari && <span className="studio-cevap">Cevap: {b.dogruYanlis}</span>}
                            </div>
                          )}

                          {b.tip === "acik_uclu" && <div className="studio-acik-cizgi"><span /><span /><span /></div>}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </main>
      </div>

      <style jsx>{`
        .studio-sayfa{width:100%;}
        .studio-ust{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;margin-bottom:18px;flex-wrap:wrap;}
        .studio-grid{display:grid;grid-template-columns:320px minmax(0,1fr);gap:20px;align-items:start;}
        .studio-sol{display:grid;gap:14px;position:sticky;top:16px;}
        .studio-panel{background:var(--panel);border:1px solid var(--line);padding:16px;}
        .studio-panel-baslik{margin:0 0 12px;font-size:13px;font-family:var(--font-display);letter-spacing:.02em;}
        .studio-label{display:grid;gap:6px;font-size:12px;color:var(--muted);margin-bottom:10px;}
        .studio-input{width:100%;padding:10px 12px;border:1px solid var(--line-2);background:#0f0f12;color:var(--text);font:inherit;font-size:14px;}
        .studio-iki{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
        .studio-sablonlar{display:grid;gap:8px;}
        .studio-sablon-btn{padding:10px 12px;text-align:left;background:transparent;border:1px solid var(--line-2);color:var(--text);font-size:13px;cursor:pointer;}
        .studio-sablon-btn:hover{border-color:var(--acc);background:rgba(255,212,0,.05);}
        .studio-check{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--muted);margin-top:8px;}
        .studio-sec-satir{display:grid;grid-template-columns:auto auto 1fr;gap:8px;align-items:center;}
        .studio-harf{font-weight:700;color:var(--acc);min-width:18px;}
        .studio-es-baslik,.studio-es-satir{display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:center;}
        .studio-es-baslik{font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.06em;}
        .studio-mini-btn{padding:10px 10px;border:1px solid var(--line-2);background:transparent;color:var(--muted);cursor:pointer;}
        .studio-orta{min-width:0;}
        .studio-canvas{background:#1a1a1e;border:1px solid var(--line);padding:24px;overflow:auto;}
        .studio-kagit{margin:0 auto;background:#fff;color:#111;box-shadow:0 8px 28px rgba(0,0,0,.35);position:relative;}
        .studio-kagit-ic{min-height:100%;border:1px dashed #d7dbe2;}
        .studio-kagit-baslik{display:flex;justify-content:space-between;gap:16px;padding-bottom:14px;border-bottom:2px solid #111;margin-bottom:18px;}
        .studio-kagit-okul{font-size:11px;font-weight:800;letter-spacing:.12em;color:#666;margin-bottom:6px;}
        .studio-kagit-baslik h2{margin:0;font-size:24px;color:#111;font-family:var(--font-display);}
        .studio-kagit-meta{margin-top:6px;font-size:12px;color:#555;}
        .studio-kagit-sag{font-size:13px;color:#444;font-weight:700;}
        .studio-blok{position:relative;padding:10px 8px;margin:0 0 8px;border:1px solid transparent;break-inside:avoid;}
        .studio-blok:hover,.studio-blok.secili{border-color:#d7dbe2;background:#fafafa;}
        .studio-blok-kontrol{position:absolute;top:6px;right:6px;display:none;gap:6px;}
        .studio-blok:hover .studio-blok-kontrol,.studio-blok.secili .studio-blok-kontrol{display:flex;}
        .studio-blok-kontrol button{padding:4px 8px;font-size:11px;border:1px solid #d0d4da;background:#fff;color:#333;cursor:pointer;}
        .studio-bilgi-satir{font-size:13px;color:#222;padding:8px 0;border-bottom:1px solid #ddd;white-space:pre-wrap;}
        .studio-soru-metin{display:flex;gap:8px;font-size:14px;line-height:1.7;color:#111;}
        .studio-soru-no{font-weight:800;min-width:22px;}
        .studio-secenekler{display:grid;grid-template-columns:1fr 1fr;gap:8px 18px;margin-top:10px;padding-left:30px;}
        .studio-secenek{font-size:13px;color:#1a1a1a;line-height:1.6;}
        .studio-bosluk-alan{margin-top:10px;padding-left:30px;}
        .studio-kelime-bankasi{border:1px solid #d6d9de;padding:10px 12px;margin-bottom:8px;background:#fcfcfc;}
        .studio-kelime-baslik{display:block;font-size:11px;font-weight:800;color:#555;margin-bottom:8px;text-transform:uppercase;}
        .studio-kelimeler{display:flex;flex-wrap:wrap;gap:8px;}
        .studio-kelime{padding:4px 10px;border:1px solid #cfd4da;font-size:13px;background:#fff;}
        .studio-cevap{margin-top:8px;font-size:12px;color:#555;font-style:italic;}
        .studio-es-grid{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:10px;padding-left:30px;}
        .studio-es-item{display:flex;gap:8px;align-items:baseline;font-size:13px;padding:4px 0;color:#1a1a1a;}
        .studio-es-bosluk{margin-left:auto;color:#444;}
        .studio-dy{display:flex;gap:24px;margin-top:10px;padding-left:30px;font-size:13px;color:#1a1a1a;}
        .studio-acik-cizgi{display:grid;gap:14px;margin-top:16px;padding-left:30px;}
        .studio-acik-cizgi span{border-bottom:1px solid #999;height:18px;}
        @media (max-width: 1100px){ .studio-grid{grid-template-columns:1fr;} .studio-sol{position:static;} }
        @media print {
          .no-print { display:none !important; }
          .studio-grid{display:block;}
          .studio-canvas{background:#fff;padding:0;border:0;overflow:visible;}
          .studio-kagit{box-shadow:none;margin:0;width:auto !important;min-height:auto !important;}
          .studio-kagit-ic{border:0;}
          .studio-blok{border:0 !important;background:transparent !important;padding:6px 0;}
        }
      `}</style>
      <style jsx global>{`
        @media print {
          body { background:#fff !important; }
          .ogt-sidebar, .ogt-ust, .ogt-alt, .ogt-menu-mobil, .nav, .footer, .eg-kayan, .bg-fx { display:none !important; }
          .ogt-icerik, main { padding:0 !important; margin:0 !important; max-width:none !important; }
          @page { margin: 10mm; }
        }
      `}</style>
    </div>
  );
}
