"use client";

import { useEffect, useRef, useState } from "react";
import { gorselDosyasiIsle } from "@/lib/gorselYardimci";

interface ZenginEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
  etiket?: string;
  kompakt?: boolean;
}

const YAZI_TIPLERI: { deger: string; ad: string }[] = [
  { deger: "Inter", ad: "Inter (varsayılan)" },
  { deger: "Space Grotesk", ad: "Space Grotesk (başlık)" },
  { deger: "Georgia", ad: "Georgia (serif)" },
  { deger: "Times New Roman", ad: "Times New Roman" },
  { deger: "Arial", ad: "Arial" },
  { deger: "Verdana", ad: "Verdana" },
  { deger: "Trebuchet MS", ad: "Trebuchet MS" },
  { deger: "Courier New", ad: "Courier New (eş aralık)" },
];

const BOYUTLAR: { deger: string; ad: string }[] = [
  { deger: "2", ad: "Küçük" },
  { deger: "3", ad: "Normal" },
  { deger: "5", ad: "Büyük" },
  { deger: "6", ad: "Çok büyük" },
];

const BICIMLER: { deger: string; ad: string }[] = [
  { deger: "P", ad: "Normal paragraf" },
  { deger: "H2", ad: "Büyük başlık" },
  { deger: "H3", ad: "Orta başlık" },
  { deger: "H4", ad: "Küçük başlık" },
  { deger: "BLOCKQUOTE", ad: "Alıntı" },
  { deger: "PRE", ad: "Ön biçimli metin" },
];

/**
 * Wix benzeri zengin metin editörü: yazı tipi, boyut, renk, kalın/eğik/altı çizili,
 * üst/alt simge, başlıklar, madde ve numaralı listeler, hizalama, çizgi, görsel
 * ekleme ve biçim temizleme araçlarını içerir. Yapıştırılan içerik düz metin olur.
 */
export default function ZenginEditor({
  value,
  onChange,
  placeholder = "Buraya yazın…",
  minHeight = 130,
  etiket,
  kompakt = false,
}: ZenginEditorProps) {
  const alanRef = useRef<HTMLDivElement | null>(null);
  const dosyaRef = useRef<HTMLInputElement | null>(null);
  const sonDeger = useRef<string>(value || "");
  const sonAralik = useRef<Range | null>(null);
  const [gorselYukleniyor, setGorselYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  // Dışarıdan gelen değer değiştiyse (şablon, geri yükleme, kayıttan yükleme) alanı eşitle
  useEffect(() => {
    const el = alanRef.current;
    if (!el) return;
    if (value !== sonDeger.current) {
      el.innerHTML = value || "";
      sonDeger.current = value || "";
    }
  }, [value]);

  // İlk açılışta mevcut değeri yaz
  useEffect(() => {
    const el = alanRef.current;
    if (el && el.innerHTML !== (value || "")) el.innerHTML = value || "";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const senkronize = () => {
    const el = alanRef.current;
    if (!el) return;
    const html = el.innerHTML;
    sonDeger.current = html;
    onChange(html);
  };

  const aralikKaydet = () => {
    const el = alanRef.current;
    const secim = window.getSelection();
    if (!el || !secim || secim.rangeCount === 0) return;
    const aralik = secim.getRangeAt(0);
    if (el.contains(aralik.commonAncestorContainer)) {
      sonAralik.current = aralik.cloneRange();
    }
  };

  const aralikGeriYukle = () => {
    const el = alanRef.current;
    if (!el) return;
    el.focus();
    if (sonAralik.current) {
      const secim = window.getSelection();
      secim?.removeAllRanges();
      secim?.addRange(sonAralik.current);
    }
  };

  const calistir = (komut: string, deger?: string) => {
    const el = alanRef.current;
    if (!el) return;
    setHata(null);
    aralikGeriYukle();
    try {
      document.execCommand("styleWithCSS", false, "true");
      document.execCommand(komut, false, deger);
    } catch {
      /* tarayıcı komutu desteklemiyorsa sessizce geç */
    }
    senkronize();
    aralikKaydet();
  };

  const bicimUygula = (etiketAdi: string) => {
    if (!etiketAdi) return;
    calistir("formatBlock", etiketAdi);
  };

  const gorselSec = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const dosya = e.target.files?.[0];
    e.target.value = "";
    if (!dosya) return;
    setHata(null);
    setGorselYukleniyor(true);
    try {
      const veri = await gorselDosyasiIsle(dosya, kompakt ? 700 : 1000);
      aralikGeriYukle();
      document.execCommand("insertImage", false, veri);
      senkronize();
      aralikKaydet();
    } catch (err) {
      setHata(err instanceof Error ? err.message : "Görsel eklenemedi.");
    } finally {
      setGorselYukleniyor(false);
    }
  };

  const btn = (
    komut: string,
    icerik: React.ReactNode,
    baslik: string,
    deger?: string
  ) => (
    <button
      type="button"
      className="zengin-btn"
      title={baslik}
      aria-label={baslik}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => calistir(komut, deger)}
    >
      {icerik}
    </button>
  );

  return (
    <div className={`zengin-kapsam ${kompakt ? "kompakt" : ""}`}>
      <div className="zengin-arac" role="toolbar" aria-label="Metin biçimlendirme araçları">
        <div className="zengin-grup">
          <select
            className="zengin-secim"
            title="Yazı tipi"
            aria-label="Yazı tipi"
            value=""
            onChange={(e) => {
              if (e.target.value) calistir("fontName", e.target.value);
              e.target.value = "";
            }}
          >
            <option value="">Yazı tipi…</option>
            {YAZI_TIPLERI.map((y) => (
              <option key={y.deger} value={y.deger}>
                {y.ad}
              </option>
            ))}
          </select>
          <select
            className="zengin-secim"
            title="Yazı boyutu"
            aria-label="Yazı boyutu"
            value=""
            onChange={(e) => {
              if (e.target.value) calistir("fontSize", e.target.value);
              e.target.value = "";
            }}
          >
            <option value="">Boyut…</option>
            {BOYUTLAR.map((b) => (
              <option key={b.deger} value={b.deger}>
                {b.ad}
              </option>
            ))}
          </select>
          <select
            className="zengin-secim"
            title="Paragraf / başlık biçimi"
            aria-label="Paragraf veya başlık biçimi"
            value=""
            onChange={(e) => {
              bicimUygula(e.target.value);
              e.target.value = "";
            }}
          >
            <option value="">Paragraf / başlık…</option>
            {BICIMLER.map((b) => (
              <option key={b.deger} value={b.deger}>
                {b.ad}
              </option>
            ))}
          </select>
        </div>

        <div className="zengin-grup">
          {btn("bold", <b>K</b>, "Kalın (Ctrl+B)")}
          {btn("italic", <i>İ</i>, "Eğik (Ctrl+I)")}
          {btn("underline", <u>A</u>, "Altı çizili (Ctrl+U)")}
          {btn("strikeThrough", <s>S</s>, "Üstü çizili")}
          {btn("superscript", <span>x²</span>, "Üst simge")}
          {btn("subscript", <span>x₂</span>, "Alt simge")}
        </div>

        <div className="zengin-grup">
          {btn("insertUnorderedList", "• Liste", "Madde listesi")}
          {btn("insertOrderedList", "1. Liste", "Numaralı liste")}
          {btn("justifyLeft", "≡ Sol", "Sola hizala")}
          {btn("justifyCenter", "≡ Orta", "Ortala")}
          {btn("justifyRight", "≡ Sağ", "Sağa hizala")}
          {btn("outdent", "⇤", "Girintiyi azalt")}
          {btn("indent", "⇥", "Girintiyi artır")}
        </div>

        <div className="zengin-grup">
          <label className="zengin-renk-kap" title="Yazı rengi">
            <span className="zengin-renk-ikon">A</span>
            <input
              type="color"
              className="zengin-renk"
              aria-label="Yazı rengi"
              defaultValue="#ffd400"
              onChange={(e) => calistir("foreColor", e.target.value)}
            />
          </label>
          <label className="zengin-renk-kap" title="Vurgu (fon) rengi">
            <span className="zengin-renk-ikon vurgu">▮</span>
            <input
              type="color"
              className="zengin-renk"
              aria-label="Vurgu rengi"
              defaultValue="#fff08a"
              onChange={(e) => {
                if (!document.execCommand("hiliteColor", false, e.target.value)) {
                  calistir("backColor", e.target.value);
                } else {
                  senkronize();
                  aralikKaydet();
                }
              }}
            />
          </label>
          <button
            type="button"
            className="zengin-btn"
            title="Yatay ayırıcı çizgi ekle"
            aria-label="Yatay ayırıcı çizgi ekle"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => calistir("insertHorizontalRule")}
          >
            ―
          </button>
          <button
            type="button"
            className="zengin-btn"
            title="Görsel ekle"
            aria-label="Görsel ekle"
            disabled={gorselYukleniyor}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              aralikKaydet();
              dosyaRef.current?.click();
            }}
          >
            {gorselYukleniyor ? "…" : "🖼 Görsel"}
          </button>
          <input
            ref={dosyaRef}
            type="file"
            accept="image/*"
            className="zengin-dosya"
            onChange={(e) => void gorselSec(e)}
          />
          <button
            type="button"
            className="zengin-btn"
            title="Seçili biçimi temizle"
            aria-label="Biçimi temizle"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => calistir("removeFormat")}
          >
            🧹 Biçimi temizle
          </button>
        </div>
      </div>

      {hata && (
        <p className="zengin-hata" role="alert">
          {hata}
        </p>
      )}

      <div
        ref={alanRef}
        className="zengin-alan"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={etiket || placeholder}
        data-placeholder={placeholder}
        style={{ minHeight }}
        onInput={() => {
          senkronize();
          aralikKaydet();
        }}
        onBlur={() => senkronize()}
        onKeyUp={aralikKaydet}
        onMouseUp={aralikKaydet}
        onPaste={(e) => {
          e.preventDefault();
          const metin = e.clipboardData.getData("text/plain");
          document.execCommand("insertText", false, metin);
          senkronize();
        }}
        onDrop={(e) => {
          // Sürükle-bırakla gelen HTML'i engelle; yalnızca düz metin kabul et
          const metin = e.dataTransfer.getData("text/plain");
          if (metin) {
            e.preventDefault();
            document.execCommand("insertText", false, metin);
            senkronize();
          }
        }}
      />
    </div>
  );
}
