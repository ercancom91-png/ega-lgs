#!/usr/bin/python3
# -*- coding: utf-8 -*-
"""EGA · Demo / test kullanıcıları PDF üreticisi.

Girdi : build/test-kullanicilari-ozet.json  (tools/demo-kullanicilar.mjs üretir)
Çıktı : EGA-Test-Kullanicilari.pdf           (proje kökü)

Türkçe karakterlerin eksiksiz görünmesi için Arial TTF fontları gömülür.
"""
import json
import os
import sys
from datetime import datetime

import fitz  # PyMuPDF

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OZET = os.path.join(KOK, "build", "test-kullanicilari-ozet.json")
CIKTI = os.path.join(KOK, "EGA-Test-Kullanicilari.pdf")

ARIAL = "/System/Library/Fonts/Supplemental/Arial.ttf"
ARIAL_B = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
ARIAL_I = "/System/Library/Fonts/Supplemental/Arial Italic.ttf"

# EGA paleti
YESIL = (1.0, 0.831, 0.0)       # #FFD400
SIYAH = (0.043, 0.043, 0.047)   # #0B0B0C
METIN = (0.10, 0.11, 0.13)
GRI = (0.42, 0.45, 0.50)
KOYU_GRI = (0.20, 0.22, 0.25)
ARKA = (0.965, 0.967, 0.973)
ARKA2 = (0.925, 0.933, 0.945)
CERCEVE = (0.86, 0.875, 0.895)
BEYAZ = (1, 1, 1)
YESIL_KOYU = (0.05, 0.48, 0.28)
YESIL_ARKA = (0.91, 0.97, 0.93)
SARI_ARKA = (1.0, 0.975, 0.86)

W, H = fitz.paper_size("a4")  # 595.28 x 841.89
KENAR = 40.0
IC_GENISLIK = W - 2 * KENAR

FONT_DOSYALARI = {"R": ARIAL, "B": ARIAL_B, "I": ARIAL_I}
FONT_ADLARI = {"R": "EgArial", "B": "EgArialB", "I": "EgArialI"}
_FONT_NESNELERI = {}


def font_olc(stil):
    if stil not in _FONT_NESNELERI:
        _FONT_NESNELERI[stil] = fitz.Font(fontfile=FONT_DOSYALARI[stil])
    return _FONT_NESNELERI[stil]


def genislik(metin, stil, boyut):
    return font_olc(stil).text_length(metin, fontsize=boyut)


def sarla(metin, stil, boyut, azami_genislik):
    """Metni kelime sınırlarından bölerek satırlara ayırır."""
    satirlar = []
    for paragraf in str(metin).split("\n"):
        kelimeler = paragraf.split()
        if not kelimeler:
            satirlar.append("")
            continue
        mevcut = kelimeler[0]
        for kelime in kelimeler[1:]:
            deneme = mevcut + " " + kelime
            if genislik(deneme, stil, boyut) <= azami_genislik:
                mevcut = deneme
            else:
                satirlar.append(mevcut)
                mevcut = kelime
        satirlar.append(mevcut)
    return satirlar


class Sayfa:
    def __init__(self, doc, numara, toplam):
        self.doc = doc
        self.sayfa = doc.new_page(width=W, height=H)
        self.numara = numara
        self.toplam = toplam
        self.p = self.sayfa
        for anahtar, ad in FONT_ADLARI.items():
            self.p.insert_font(fontname=ad, fontfile=FONT_DOSYALARI[anahtar])

    def kutu(self, x0, y0, x1, y1, dolgu, cizgi=None, kalinlik=0.6, yuvarlak=0):
        sekil = self.p.new_shape()
        rect = fitz.Rect(x0, y0, x1, y1)
        if yuvarlak > 0:
            sekil.draw_rect(rect, radius=yuvarlak)
        else:
            sekil.draw_rect(rect)
        sekil.finish(color=cizgi, fill=dolgu, width=kalinlik if cizgi else 0)
        sekil.commit()

    def cizgi(self, x0, y0, x1, y1, renk=CERCEVE, kalinlik=0.6):
        self.p.draw_line(fitz.Point(x0, y0), fitz.Point(x1, y1), color=renk, width=kalinlik)

    def yazi(self, x, y, metin, stil="R", boyut=9, renk=METIN):
        """y = taban çizgisi (baseline)."""
        self.p.insert_text((x, y), metin, fontname=FONT_ADLARI[stil], fontsize=boyut, color=renk)

    def ortalı(self, x0, x1, y, metin, stil="R", boyut=9, renk=METIN):
        g = genislik(metin, stil, boyut)
        self.yazi(x0 + (x1 - x0 - g) / 2, y, metin, stil, boyut, renk)

    def sag_yazi(self, x_sag, y, metin, stil="R", boyut=9, renk=METIN):
        self.yazi(x_sag - genislik(metin, stil, boyut), y, metin, stil, boyut, renk)

    def paragraf(self, x, y, metin, stil="R", boyut=9, renk=METIN, azami=None, satir_bosluk=1.42):
        """(x, y) taban çizgisinden başlayarak sarılı metin yazar; yeni y döner."""
        azami = azami or IC_GENISLIK
        satirlar = sarla(metin, stil, boyut, azami)
        for i, satir in enumerate(satirlar):
            if satir:
                self.yazi(x, y + i * boyut * satir_bosluk, satir, stil, boyut, renk)
        return y + len(satirlar) * boyut * satir_bosluk

    # --- ortak bileşenler ------------------------------------------------
    def ust_bant(self, buyuk_mu=True):
        h = 148 if buyuk_mu else 62
        self.kutu(0, 0, W, h, SIYAH)
        self.kutu(0, h - 3, W, h, YESIL)
        if buyuk_mu:
            self.kutu(KENAR, 28, KENAR + 34, 62, YESIL)
            self.ortalı(KENAR, KENAR + 34, 54, "E", "B", 24, SIYAH)
            self.yazi(KENAR + 46, 46, "EGA", "B", 20, BEYAZ)
            self.yazi(KENAR + 46, 60, "LGS HAZIRLIK PLATFORMU", "B", 7.2, YESIL)
            self.yazi(KENAR, 112, "Test Kullanıcıları ve Giriş Bilgileri", "B", 25, BEYAZ)
            self.sag_yazi(
                W - KENAR, 44, "Demo / test hesap listesi", "R", 8.5, (0.68, 0.70, 0.74)
            )
            self.sag_yazi(
                W - KENAR, 58, "Öğretmen + Öğrenci hesapları · 2 sayfa", "R", 8.5, (0.68, 0.70, 0.74)
            )
        else:
            self.kutu(KENAR, 18, KENAR + 26, 44, YESIL)
            self.ortalı(KENAR, KENAR + 26, 37, "E", "B", 18, SIYAH)
            self.yazi(KENAR + 36, 36, "EGA", "B", 14, BEYAZ)
            self.yazi(KENAR + 72, 36, "·  Test Kullanıcıları ve Giriş Bilgileri", "R", 10, (0.82, 0.84, 0.87))
            self.sag_yazi(
                W - KENAR, 36, f"Sayfa {self.numara} / {self.toplam}", "R", 8.5, (0.68, 0.70, 0.74)
            )
        return h + 3

    def bolum_basligi(self, y, numara, baslik, sag_not=None):
        self.kutu(KENAR, y, KENAR + 22, y + 16, YESIL)
        self.ortalı(KENAR, KENAR + 22, y + 11.5, numara, "B", 8.5, SIYAH)
        self.yazi(KENAR + 30, y + 12, baslik, "B", 12, METIN)
        if sag_not:
            self.sag_yazi(W - KENAR, y + 11.5, sag_not, "R", 8, GRI)
        return y + 26

    def alt_bilgi(self, not_metni=None):
        y = H - 34
        self.cizgi(KENAR, y - 10, W - KENAR, y - 10)
        if not_metni:
            self.yazi(KENAR, y, not_metni, "I", 7.2, GRI)
        self.sag_yazi(
            W - KENAR,
            y,
            f"EGA · Test Kullanıcıları · {self.numara} / {self.toplam}",
            "R",
            7.2,
            GRI,
        )

    def tablo(self, x, y, kolonlar, satirlar, satir_yuksekligi=25, baslik_yuksekligi=20):
        """kolonlar: [(baslik, genislik, hizalama)]; satirlar: [[hucre,...]]"""
        toplam = sum(k[1] for k in kolonlar)
        # başlık
        self.kutu(x, y, x + toplam, y + baslik_yuksekligi, SIYAH)
        cx = x
        for baslik, gen, _h in kolonlar:
            self.yazi(cx + 8, y + 13.4, baslik.upper(), "B", 7.0, YESIL)
            cx += gen
        yy = y + baslik_yuksekligi
        for i, satir in enumerate(satirlar):
            if i % 2 == 1:
                self.kutu(x, yy, x + toplam, yy + satir_yuksekligi, ARKA)
            cx = x
            for j, (hucre, (_b, gen, hiza)) in enumerate(zip(satir, kolonlar)):
                if isinstance(hucre, dict):
                    metin = hucre.get("metin", "")
                    stil = hucre.get("stil", "R")
                    boyut = hucre.get("boyut", 8.6)
                    renk = hucre.get("renk", METIN)
                else:
                    metin, stil, boyut, renk = str(hucre), "R", 8.6, METIN
                taban = yy + satir_yuksekligi / 2 + boyut * 0.34
                if hiza == "orta":
                    self.ortalı(cx, cx + gen, taban, metin, stil, boyut, renk)
                elif hiza == "sag":
                    self.sag_yazi(cx + gen - 8, taban, metin, stil, boyut, renk)
                else:
                    self.yazi(cx + 8, taban, metin, stil, boyut, renk)
                cx += gen
            yy += satir_yuksekligi
        self.cizgi(x, yy, x + toplam, yy, CERCEVE, 0.8)
        self.cizgi(x, y + baslik_yuksekligi, x, yy, CERCEVE, 0.6)
        self.cizgi(x + toplam, y + baslik_yuksekligi, x + toplam, yy, CERCEVE, 0.6)
        return yy


def _taban(yukseklik, boyut):
    return yukseklik / 2 + boyut * 0.34


def kod_kutusu(sayfa, x, y, kod, gen=62, yukseklik=19, boyut=10):
    sayfa.kutu(x, y, x + gen, y + yukseklik, YESIL)
    sayfa.ortalı(x, x + gen, y + _taban(yukseklik, boyut), kod, "B", boyut, SIYAH)


def tarih_metni(iso):
    try:
        d = datetime.fromisoformat(iso.replace("Z", "+00:00"))
        aylar = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]
        return f"{d.day} {aylar[d.month - 1]} {d.year}"
    except Exception:
        return ""


def sayfa_1(doc, veri, toplam):
    s = Sayfa(doc, 1, toplam)
    y = s.ust_bant(True) + 26

    # Giriş açıklaması
    y = s.paragraf(
        KENAR,
        y,
        "Aşağıdaki hesaplar EGA · LGS Hazırlık Platformu'nu test etmek ve tanıtmak için hazırlanmıştır. "
        "Her hesap kendi kullanıcı adı (e-posta adresinin @ işaretinden önceki bölümü) veya e-posta adresiyle giriş yapar.",
        "R", 9.2, KOYU_GRI,
    )
    y += 8

    # Rol ayrımı bilgi kutusu
    kutu_h = 50
    s.kutu(KENAR, y, W - KENAR, y + kutu_h, SARI_ARKA)
    s.kutu(KENAR, y, KENAR + 4, y + kutu_h, YESIL)
    s.yazi(KENAR + 14, y + 16, "ÖNEMLİ · ÖĞRETMEN VE ÖĞRENCİ GİRİŞLERİ AYRIDIR", "B", 7.8, METIN)
    s.paragraf(
        KENAR + 14, y + 29,
        "Öğretmen kullanıcı adı öğrenci girişinde girilirse \"Böyle bir öğrenci yok.\" hatası alınır. "
        "Öğrenci kullanıcı adı da öğretmen girişinde \"Böyle bir öğretmen hesabı yok.\" hatası verir.",
        "R", 8.5, KOYU_GRI, azami=IC_GENISLIK - 28,
    )
    y += kutu_h + 24

    # 01 · Öğretmen hesapları
    y = s.bolum_basligi(y, "01", "ÖĞRETMEN HESAPLARI", f"{len(veri['ogretmenler'])} hesap · Giriş: /ogretmen/giris/")
    kolonlar = [
        ("Ad Soyad", 92, "sol"),
        ("Kullanıcı Adı", 90, "sol"),
        ("Parola", 88, "sol"),
        ("E-posta", 138, "sol"),
        ("Branş / Okul", IC_GENISLIK - 92 - 90 - 88 - 138, "sol"),
    ]
    satirlar = []
    for o in veri["ogretmenler"]:
        satirlar.append([
            {"metin": f"{o['ad']} {o['soyad']}", "stil": "B", "boyut": 8.6},
            {"metin": o["kullaniciAdi"], "stil": "B", "boyut": 8.8, "renk": SIYAH},
            {"metin": o["parola"], "stil": "B", "boyut": 8.6, "renk": SIYAH},
            {"metin": o["eposta"], "stil": "R", "boyut": 8.0, "renk": KOYU_GRI},
            {"metin": o["brans"], "stil": "R", "boyut": 8.2},
        ])
    y = s.tablo(KENAR, y, kolonlar, satirlar, satir_yuksekligi=28)
    s.yazi(
        KENAR, y + 14,
        f"Öğretmen girişi:  http://localhost:3000/ogretmen/giris/   ·   Tüm öğretmen hesaplarının parolası: {veri['ogretmenParolasi']}",
        "R", 8, GRI,
    )
    y += 34

    # 02 · Öğrenci hesapları
    y = s.bolum_basligi(y, "02", "ÖĞRENCİ HESAPLARI", f"{len(veri['ogrenciler'])} hesap · Giriş: /giris/")
    kolonlar = [
        ("Ad Soyad", 92, "sol"),
        ("Kullanıcı Adı", 90, "sol"),
        ("Parola", 88, "sol"),
        ("E-posta", 138, "sol"),
        ("Sınıf / Grup", IC_GENISLIK - 92 - 90 - 88 - 138, "sol"),
    ]
    satirlar = []
    for o in veri["ogrenciler"]:
        satirlar.append([
            {"metin": f"{o['ad']} {o['soyad']}", "stil": "B", "boyut": 8.6},
            {"metin": o["kullaniciAdi"], "stil": "B", "boyut": 8.8, "renk": SIYAH},
            {"metin": o["parola"], "stil": "B", "boyut": 8.6, "renk": SIYAH},
            {"metin": o["eposta"], "stil": "R", "boyut": 8.0, "renk": KOYU_GRI},
            {"metin": o["sinif"], "stil": "R", "boyut": 8.2},
        ])
    y = s.tablo(KENAR, y, kolonlar, satirlar, satir_yuksekligi=26)
    s.yazi(
        KENAR, y + 14,
        f"Öğrenci girişi:  http://localhost:3000/giris/   ·   Tüm öğrenci hesaplarının parolası: {veri['ogrenciParolasi']}",
        "R", 8, GRI,
    )
    y += 26

    # Alt not
    s.kutu(KENAR, y, W - KENAR, y + 42, ARKA, CERCEVE)
    s.yazi(KENAR + 12, y + 15, "GÜVENLİK NOTU", "B", 7.4, METIN)
    s.paragraf(
        KENAR + 12, y + 27,
        "Bu sayfadaki bilgiler yalnızca demo/test hesaplarına aittir. Gerçek kullanıma geçmeden önce parolaları değiştirin "
        "veya demo hesaplarını silin. Parolalar veritabanında düz metin olarak değil, tuz + hash ile saklanır.",
        "R", 7.8, GRI, azami=IC_GENISLIK - 24,
    )

    olusturma = tarih_metni(veri.get("olusturmaTarihi", ""))
    s.alt_bilgi(f"Oluşturma: {olusturma} · Demo komutu: node tools/demo-kullanicilar.mjs")
    return s


def sayfa_2(doc, veri, toplam):
    s = Sayfa(doc, 2, toplam)
    y = s.ust_bant(False) + 26

    # 03 · Sınıflar
    y = s.bolum_basligi(y, "03", "SINIFLAR / GRUPLAR", "Öğrenciler katılım koduyla veya öğretmen tarafından eklenir")
    kart_gen = (IC_GENISLIK - 14) / 2
    kart_h = 74
    for i, sinif in enumerate(veri["siniflar"]):
        x = KENAR + i * (kart_gen + 14)
        s.kutu(x, y, x + kart_gen, y + kart_h, ARKA, CERCEVE)
        s.kutu(x, y, x + 4, y + kart_h, YESIL)
        s.yazi(x + 16, y + 22, sinif["ad"], "B", 11.2, METIN)
        s.yazi(
            x + 16, y + 38,
            f"Öğretmen: {sinif['ogretmen']}  ·  {sinif['seviye']}. sınıf  ·  {sinif['ogrenciSayisi']} öğrenci",
            "R", 8.2, GRI,
        )
        s.yazi(x + 16, y + 58, "KATILIM KODU", "B", 7, GRI)
        kod_kutusu(s, x + 92, y + 45, sinif["kod"], gen=66, yukseklik=20, boyut=10.5)
    y += kart_h + 26

    # 04 · Ödevler
    y = s.bolum_basligi(y, "04", "ÖDEV, DENEME VE İLK TESLİMLER", "Öğretmen panelinden atanmış, yayında içerikler")
    kolonlar = [
        ("Ödev / Sınav Adı", 186, "sol"),
        ("Tür", 86, "sol"),
        ("Ders", 62, "sol"),
        ("Öğretmen", 76, "sol"),
        ("Soru", 38, "orta"),
        ("Atanan", 67.28, "orta"),
    ]
    satirlar = []
    turler = {"odev": "Ödev", "deneme": "Deneme Sınavı", "calisma": "Çalışma Kağıdı", "etkinlik": "Etkinlik"}
    for o in veri["odevler"]:
        satirlar.append([
            {"metin": o["baslik"], "stil": "B", "boyut": 8.4},
            {"metin": turler.get(o.get("tur"), o.get("tur", "")), "stil": "R", "boyut": 8.2},
            {"metin": o.get("ders") or ("Matematik" if str(o["ogretmen"]).startswith("Ayşe") else "Türkçe"), "stil": "R", "boyut": 8.2},
            {"metin": o["ogretmen"], "stil": "R", "boyut": 8.2},
            {"metin": str(o.get("soruSayisi", "—")), "stil": "B", "boyut": 8.4, "renk": METIN},
            {"metin": f"{o['atamaSayisi']} öğrenci", "stil": "R", "boyut": 8.2},
        ])
    y = s.tablo(KENAR, y, kolonlar, satirlar, satir_yuksekligi=25)

    # Teslimler
    y += 16
    s.yazi(KENAR, y, "ÖRNEK TESLİMLER", "B", 8.2, METIN)
    y += 10
    for t in veri.get("teslimler", []):
        kutu_h = 30
        s.kutu(KENAR, y, W - KENAR, y + kutu_h, YESIL_ARKA, (0.76, 0.9, 0.81))
        s.yazi(KENAR + 12, y + 19, f"{t['ogrenci']}", "B", 8.8, METIN)
        s.yazi(KENAR + 118, y + 19, f"→  {t['odev']}", "R", 8.6, KOYU_GRI)
        s.sag_yazi(
            W - KENAR - 12, y + 19,
            f"{t['dogru']} Doğru  ·  {t['yanlis']} Yanlış  ·  {t['bos']} Boş   |   {t['puan']} P",
            "B", 8.6, YESIL_KOYU,
        )
        y += kutu_h + 8

    y += 12

    # 05 · Nasıl test edilir
    y = s.bolum_basligi(y, "05", "NASIL TEST EDİLİR?", "Yerel sunucu: http://localhost:3000")
    adimlar = [
        ("Sunucuyu başlat", "Proje klasöründe  npm run dev  komutunu çalıştırın; uygulama http://localhost:3000 adresinde açılır."),
        ("Öğrenci girişi", "http://localhost:3000/giris/  →  Kullanıcı Adı: elif.kaya   Parola: Ogrenci2026!   →  Profil ve Ödevlerim sayfalarında 2 atama görünür (1 bekleyen, 1 tamamlanan: 80 P)."),
        ("Öğretmen girişi", "http://localhost:3000/ogretmen/giris/  →  Kullanıcı Adı: ayse.yilmaz   Parola: Ogretmen2026!   →  4 öğrenci, 1 sınıf (8-A Matematik Grubu), 2 yayında ödev ve öğrenci takibi."),
        ("Rol ayrımı kontrolü", "Öğretmen kullanıcı adı ayse.yilmaz ile öğrenci girişi denenirse \"Böyle bir öğrenci yok.\" hatası alınır. Aynı şekilde elif.kaya ile öğretmen girişi denenirse \"Böyle bir öğretmen hesabı yok.\" hatası verilir."),
        ("Sıfırdan üretme", "node tools/demo-kullanicilar.mjs  komutu eski @ega.test demo kayıtlarını temizleyip bu hesapları, sınıfları ve ödevleri yeniden oluşturur; ardından PDF: /usr/bin/python3 tools/test-kullanicilari-pdf.py"),
    ]
    for i, (baslik, aciklama) in enumerate(adimlar, 1):
        s.kutu(KENAR, y, KENAR + 20, y + 20, SIYAH)
        s.ortalı(KENAR, KENAR + 20, y + 13.8, str(i), "B", 9, YESIL)
        s.yazi(KENAR + 30, y + 9.6, baslik, "B", 9.2, METIN)
        yeni_y = s.paragraf(KENAR + 30, y + 21.5, aciklama, "R", 8.3, KOYU_GRI, azami=IC_GENISLIK - 36, satir_bosluk=1.38)
        y = max(y + 26, yeni_y) + 9

    s.alt_bilgi("Demo hesapları @ega.test alan adını kullanır; gerçek kullanıcı hesaplarından ayrı tutulur.")
    return s, y


def main():
    if not os.path.exists(OZET):
        sys.exit(f"Özet dosyası bulunamadı: {OZET}\nÖnce: node tools/demo-kullanicilar.mjs")
    with open(OZET, encoding="utf-8") as f:
        veri = json.load(f)

    toplam = 2
    doc = fitz.open()
    sayfa_1(doc, veri, toplam)
    _, son_y = sayfa_2(doc, veri, toplam)
    if son_y > H - 46:
        print(f"UYARI: 2. sayfa içeriği alt bilgiye çok yaklaştı (y={son_y:.0f} / {H - 46:.0f})")

    doc.set_metadata({
        "title": "EGA · Test Kullanıcıları ve Giriş Bilgileri",
        "author": "EGA LGS Hazırlık Platformu",
        "subject": "Demo öğretmen ve öğrenci hesapları",
        "keywords": "EGA, LGS, test kullanıcıları, demo hesaplar",
        "creator": "EGA · tools/test-kullanicilari-pdf.py",
    })
    doc.save(CIKTI, garbage=4, deflate=True)
    doc.close()
    print(f"PDF oluşturuldu: {CIKTI} ({os.path.getsize(CIKTI) / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
