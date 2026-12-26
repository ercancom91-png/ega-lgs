import type { Ders, Soru } from "./types";

export interface KonuMetaBilgi {
  ad: string;
  uniteKodu: string;
  ikon: string;
  renk: string;
  aciklama: string;
  etiketler: string[];
  anahtarKelimeler: string[];
}

export interface KonuTestPaketi {
  testNo: number;
  id: string;
  baslik: string;
  altBaslik: string;
  etiket: string;
  renk: string;
  ikon: string;
  sorular: Soru[];
  kolaySayi: number;
  ortaSayi: number;
  zorSayi: number;
  gorselliSayi: number;
}

export const DERS_KONU_KATALOGU: Record<Ders, KonuMetaBilgi[]> = {
  Turkce: [
    {
      ad: "Sözcükte Anlam ve Söz Varlığı",
      uniteKodu: "KONU 01",
      ikon: "🔤",
      renk: "#ffd400",
      aciklama:
        "Gerçek, mecaz ve terim anlam; çok anlamlılık, deyimler, atasözleri ve bağlama göre sözcük yorumlama.",
      etiketler: ["Çok Anlamlılık", "Deyim & Atasözü", "Söz Varlığı"],
      anahtarKelimeler: [
        "sözcükte anlam",
        "kelimede anlam",
        "gerçek - mecaz",
        "çok anlamlılık",
        "altı çizili söz",
        "deyim",
        "atasöz",
        "sözcüğün anlamı",
        "kelimenin anlamı",
        "anlamca karşılık",
      ],
    },
    {
      ad: "Cümlede Anlam",
      uniteKodu: "KONU 02",
      ikon: "💬",
      renk: "#4aa3ff",
      aciklama:
        "Neden-sonuç, amaç-sonuç, koşul, karşılaştırma, öznel ve nesnel yargılar ile örtülü anlam ilişkileri.",
      etiketler: ["Neden-Sonuç", "Öznel & Nesnel", "Anlam İlişkileri"],
      anahtarKelimeler: [
        "cümlede anlam",
        "neden-sonuç",
        "amaç-sonuç",
        "koşul",
        "karşılaştırma",
        "öznel",
        "nesnel",
        "varsayım",
        "öneri",
        "yakınma",
        "hayıflanma",
        "kesinlik",
        "olasılık anlamı",
        "yakın anlamlı",
      ],
    },
    {
      ad: "Paragrafta Anlam ve Ana Düşünce",
      uniteKodu: "KONU 03",
      ikon: "📖",
      renk: "#3ddc97",
      aciklama:
        "Metnin konusu, ana düşüncesi, yardımcı fikirler, başlık bulma ve metinden çıkarılabilecek yargılar.",
      etiketler: ["Ana Düşünce", "Yardımcı Fikir", "Metin Yorumu"],
      anahtarKelimeler: [
        "paragrafta anlam",
        "parçada anlam",
        "ana düşünce",
        "ana fikir",
        "konusu",
        "vurgulanan",
        "değinilmemiştir",
        "ulaşılamaz",
        "çıkarılamaz",
        "söylenemez",
        "başlık",
      ],
    },
    {
      ad: "Paragrafta Yapı ve Metin Tamamlama",
      uniteKodu: "KONU 04",
      ikon: "🧩",
      renk: "#b57cff",
      aciklama:
        "Düşüncenin akışını bozan cümle, paragrafı ikiye bölme, cümle sıralama ve metin tamamlama.",
      etiketler: ["Akışı Bozan", "Metin Tamamlama", "Paragraf Bölme"],
      anahtarKelimeler: [
        "paragrafta yapı",
        "yapı bilgisi",
        "akışını bozan",
        "iki paragrafa",
        "yer değiştir",
        "hangisi getirilebilir",
        "hangisiyle tamamlan",
        "sıralandığında",
        "(i)",
        "(ii)",
        "(iii)",
        "(iv)",
        "numaralanmış cümle",
      ],
    },
    {
      ad: "Sözel Mantık, Muhakeme ve Görsel Yorumlama",
      uniteKodu: "KONU 05",
      ikon: "🧠",
      renk: "#ff9f43",
      aciklama:
        "Sözel mantık kurguları, tablo-grafik ve infografik okuma, görsel yorumlama ve çıkarım yapma.",
      etiketler: ["Sözel Mantık", "İnfografik", "Tablo & Grafik"],
      anahtarKelimeler: [
        "sözel mant",
        "akil yürütme",
        "akıl yürütme",
        "muhakeme",
        "grafik",
        "tablo",
        "afiş",
        "infografik",
        "görsel",
        "veri analizi",
        "nöbet",
        "oturma düzeni",
      ],
    },
    {
      ad: "Fiilimsiler (Eylemsiler)",
      uniteKodu: "KONU 06",
      ikon: "⚡",
      renk: "#ff6b6b",
      aciklama:
        "İsim-fiil (mastar), sıfat-fiil (ortaç) ve zarf-fiil (ulaç) ekleri ile cümledeki görevleri.",
      etiketler: ["İsim-Fiil", "Sıfat-Fiil", "Zarf-Fiil"],
      anahtarKelimeler: [
        "fiilimsi",
        "filimsi",
        "eylemsi",
        "isim-fiil",
        "sıfat-fiil",
        "zarf-fiil",
        "ortaç",
        "ulaç",
        "mastar",
      ],
    },
    {
      ad: "Cümlenin Ögeleri ve Fiilde Çatı",
      uniteKodu: "KONU 07",
      ikon: "🏗️",
      renk: "#00d2d3",
      aciklama:
        "Yüklem, özne, nesne, yer tamlayıcısı, zarf tamlayıcısı ile öznesine ve nesnesine göre fiil çatıları.",
      etiketler: ["Temel Ögeler", "Yardımcı Ögeler", "Fiilde Çatı"],
      anahtarKelimeler: [
        "cümlenin ögeleri",
        "fiilde çat",
        "özne",
        "yüklem",
        "nesne",
        "yer tamlayıcısı",
        "zarf tamlayıcısı",
        "dolaylı tümleç",
        "etken",
        "edilgen",
        "geçişli",
        "geçişsiz",
      ],
    },
    {
      ad: "Cümle Türleri ve Anlatım Bozuklukları",
      uniteKodu: "KONU 08",
      ikon: "🔍",
      renk: "#ff6b81",
      aciklama:
        "Yüklemin türüne, yerine, anlamına ve yapısına göre cümleler ile anlama ve yapıya dayalı bozukluklar.",
      etiketler: ["Cümle Çeşitleri", "Anlam Bozukluğu", "Yapı Bozukluğu"],
      anahtarKelimeler: [
        "cümle türleri",
        "anlatım bozuk",
        "anlatim bozuk",
        "isim cümlesi",
        "fiil cümlesi",
        "kurallı",
        "devrik",
        "birleşik cümle",
        "sıralı cümle",
        "bağlı cümle",
      ],
    },
    {
      ad: "Yazım Kuralları ve Noktalama İşaretleri",
      uniteKodu: "KONU 09",
      ikon: "✍️",
      renk: "#54a0ff",
      aciklama:
        "Büyük harflerin, sayıların, birleşik kelimelerin ve eklerin yazımı ile noktalama işaretlerinin kullanımı.",
      etiketler: ["Yazım Kuralları", "Noktalama", "Büyük Harfler"],
      anahtarKelimeler: [
        "yazım kural",
        "yazim kural",
        "noktalama",
        "yazımı yanlıştır",
        "yazım yanlışı",
        "büyük harf",
        "virgül",
        "noktalı virgül",
        "iki nokta",
        "kesme işareti",
        "yay ayraç",
      ],
    },
    {
      ad: "Metin Türleri ve Söz Sanatları",
      uniteKodu: "KONU 10",
      ikon: "🎭",
      renk: "#1dd1a1",
      aciklama:
        "Makale, deneme, fıkra, söyleşi, roman, hikâye türleri; düşünceyi geliştirme yolları ve söz sanatları.",
      etiketler: ["Edebî Türler", "Söz Sanatları", "Anlatım Biçimleri"],
      anahtarKelimeler: [
        "metin türleri",
        "anlatım türleri",
        "söz sanat",
        "benzetme",
        "kişileştirme",
        "abartma",
        "konuşturma",
        "tezat",
        "makale",
        "deneme",
        "fıkra",
        "söyleşi",
        "hikâye",
        "roman",
        "anı (hatıra)",
        "otobiyografi",
        "biyografi",
      ],
    },
  ],
  Matematik: [
    {
      ad: "Çarpanlar ve Katlar (EBOB - EKOK)",
      uniteKodu: "KONU 01",
      ikon: "🔢",
      renk: "#ffd400",
      aciklama:
        "Pozitif tam sayıların asal çarpanları, EBOB ve EKOK problemleri, aralarında asal sayılar.",
      etiketler: ["Asal Çarpanlar", "EBOB - EKOK", "Aralarında Asal"],
      anahtarKelimeler: [
        "çarpanlar ve katlar",
        "ebob",
        "ekok",
        "aralarında asal",
        "asal çarpan",
        "bölen",
        "ortak kat",
        "ortak bölen",
      ],
    },
    {
      ad: "Üslü İfadeler",
      uniteKodu: "KONU 02",
      ikon: "🚀",
      renk: "#4aa3ff",
      aciklama:
        "Tam sayıların tam sayı kuvvetleri, üslü ifadelerle çarpma-bölme, ondalık çözümleme ve bilimsel gösterim.",
      etiketler: ["Negatif Üs", "Üslü İşlemler", "Bilimsel Gösterim"],
      anahtarKelimeler: [
        "üslü",
        "üslo",
        "bilimsel gösterim",
        "kuvvet",
        "10^",
        "2^",
        "3^",
        "5^",
        "üssü",
      ],
    },
    {
      ad: "Kareköklü İfadeler",
      uniteKodu: "KONU 03",
      ikon: "📐",
      renk: "#3ddc97",
      aciklama:
        "Tam kare sayılar, kareköklü tahmin, a√b gösterimi, kareköklü sayılarla dört işlem ve gerçek sayılar.",
      etiketler: ["Tam Kare", "Kareköklü İşlemler", "Gerçek Sayılar"],
      anahtarKelimeler: [
        "kareköklü",
        "karekoklo",
        "gerçek sayılar",
        "tam kare",
        "karekök",
        "√",
        "irrasyonel",
        "rasyonel sayılar",
      ],
    },
    {
      ad: "Veri Analizi",
      uniteKodu: "KONU 04",
      ikon: "📊",
      renk: "#ff9f43",
      aciklama:
        "Çizgi, sütun ve daire grafikleri arasında dönüşüm yapma ve veri gruplarını karşılaştırmalı yorumlama.",
      etiketler: ["Daire Grafiği", "Sütun & Çizgi", "Veri Yorumlama"],
      anahtarKelimeler: [
        "veri analizi",
        "merkezi eğilim",
        "daire grafiği",
        "sütun grafiği",
        "çizgi grafiği",
        "grafik",
        "tablo",
        "gelir miktarı",
      ],
    },
    {
      ad: "Basit Olasılık",
      uniteKodu: "KONU 05",
      ikon: "🎲",
      renk: "#b57cff",
      aciklama:
        "Bir olaya ait olası durumları belirleme, eş olasılık, kesin ve imkânsız olay, basit olayların olasılığı.",
      etiketler: ["Olası Durumlar", "Eş Olasılık", "Olasılık Hesabı"],
      anahtarKelimeler: [
        "olasılık",
        "olasilik",
        "olası durum",
        "rastgele seçilen",
        "torba",
        "çekilen",
        "olasılığı",
      ],
    },
    {
      ad: "Cebirsel İfadeler ve Özdeşlikler",
      uniteKodu: "KONU 06",
      ikon: "🧮",
      renk: "#ff6b6b",
      aciklama:
        "Cebirsel ifadelerin çarpımı, iki terim toplamının/farkının karesi, iki kare farkı ve çarpanlara ayırma.",
      etiketler: ["Tam Kare Özdeşliği", "İki Kare Farkı", "Çarpanlara Ayırma"],
      anahtarKelimeler: [
        "cebirsel",
        "özdeşlik",
        "çarpanlara ayırma",
        "örüntü",
        "x^2",
        "x²",
        "y²",
        "2xy",
      ],
    },
    {
      ad: "Doğrusal Denklemler ve Koordinat Sistemi",
      uniteKodu: "KONU 07",
      ikon: "📈",
      renk: "#00d2d3",
      aciklama:
        "Birinci dereceden bir bilinmeyenli denklemler, koordinat sistemi, doğrusal ilişki grafikleri ve eğim.",
      etiketler: ["Koordinat Düzlemi", "Doğru Grafikleri", "Eğim"],
      anahtarKelimeler: [
        "doğrusal denklem",
        "denklem",
        "koordinat",
        "eğim",
        "eksen",
        "orijin",
        "oran-orantı",
        "problemler",
        "hareket problemleri",
        "terazi",
      ],
    },
    {
      ad: "Eşitsizlikler",
      uniteKodu: "KONU 08",
      ikon: "⚖️",
      renk: "#ff6b81",
      aciklama:
        "Birinci dereceden bir bilinmeyenli eşitsizlik kurma, sayı doğrusunda gösterme ve eşitsizlik çözümü.",
      etiketler: ["Eşitsizlik Çözümü", "Sayı Doğrusu", "Aralık Problemleri"],
      anahtarKelimeler: [
        "eşitsizlik",
        "en az",
        "en fazla",
        "büyüktür",
        "küçüktür",
        "≤",
        "≥",
      ],
    },
    {
      ad: "Üçgenler, Eşlik ve Benzerlik",
      uniteKodu: "KONU 09",
      ikon: "🔺",
      renk: "#54a0ff",
      aciklama:
        "Kenarortay, açıortay, yükseklik, üçgen eşitsizliği, açı-kenar bağıntıları, Pisagor, eşlik ve benzerlik.",
      etiketler: ["Üçgen Eşitsizliği", "Pisagor Bağıntısı", "Eşlik & Benzerlik"],
      anahtarKelimeler: [
        "üçgen",
        "eşlik",
        "benzerlik",
        "pisagor",
        "hipotenüs",
        "kenarortay",
        "açıortay",
        "yükseklik",
        "alan ölçme",
        "çevre ve alan",
        "çokgen",
        "çember",
      ],
    },
    {
      ad: "Dönüşüm Geometrisi ve Geometrik Cisimler",
      uniteKodu: "KONU 10",
      ikon: "🧊",
      renk: "#1dd1a1",
      aciklama:
        "Nokta ve şekillerin öteleme-yansıma hareketleri; dik prizmalar, dik dairesel silindir, piramit ve koni.",
      etiketler: ["Öteleme & Yansıma", "Dik Silindir", "Prizma & Piramit"],
      anahtarKelimeler: [
        "dönüşüm geometrisi",
        "geometrik cisim",
        "prizma",
        "silindir",
        "piramit",
        "koni",
        "öteleme",
        "yansıma",
        "açınım",
      ],
    },
  ],
  Fen: [
    {
      ad: "Mevsimler ve İklim",
      uniteKodu: "KONU 01",
      ikon: "🌍",
      renk: "#4aa3ff",
      aciklama:
        "Dünya'nın eksen eğikliği ve dolanma hareketi, mevsimlerin oluşumu, iklim ve hava hareketleri.",
      etiketler: ["Eksen Eğikliği", "Mevsim Oluşumu", "İklim & Hava Olayları"],
      anahtarKelimeler: [
        "mevsim",
        "iklim",
        "hava olay",
        "eksen",
        "rüzgâr",
        "yağış",
        "yengeç",
        "oğlak",
        "21 haziran",
        "21 aralık",
        "21 mart",
        "23 eylül",
        "dünya bilimleri",
        "deprem",
      ],
    },
    {
      ad: "DNA ve Genetik Kod",
      uniteKodu: "KONU 02",
      ikon: "🧬",
      renk: "#3ddc97",
      aciklama:
        "Hücre çekirdeği, kromozom, DNA'nın yapısı ve kendini eşlemesi, nükleotit ve gen kavramları.",
      etiketler: ["DNA Eşlenmesi", "Nükleotit & Gen", "Kromozom"],
      anahtarKelimeler: [
        "dna",
        "nükleotit",
        "kromozom",
        "adenin",
        "timin",
        "guanin",
        "sitozin",
        "genetik kod",
        "mayoz",
        "mitoz",
        "hücre",
        "sperm",
      ],
    },
    {
      ad: "Kalıtım, Mutasyon, Adaptasyon ve Biyoteknoloji",
      uniteKodu: "KONU 03",
      ikon: "🌱",
      renk: "#1dd1a1",
      aciklama:
        "Bezelyelerde çaprazlama, baskın ve çekinik genler, mutasyon, modifikasyon, adaptasyon ve biyoteknoloji.",
      etiketler: ["Kalıtım & Çaprazlama", "Mutasyon & Adaptasyon", "Biyoteknoloji"],
      anahtarKelimeler: [
        "genetik",
        "kalıtım",
        "çaprazlama",
        "mutasyon",
        "modifikasyon",
        "adaptasyon",
        "biyoteknoloji",
        "klonlama",
        "bezelye",
        "genotip",
        "fenotip",
        "akraba evliliği",
      ],
    },
    {
      ad: "Basınç (Katı, Sıvı ve Gaz Basıncı)",
      uniteKodu: "KONU 04",
      ikon: "🧪",
      renk: "#ffd400",
      aciklama:
        "Katı basıncını etkileyen değişkenler, sıvı basıncı ve Pascal prensibi, açık hava basıncı ve günlük uygulamalar.",
      etiketler: ["Katı Basıncı", "Sıvı Basıncı", "Açık Hava Basıncı"],
      anahtarKelimeler: [
        "basınç",
        "kuvvet ve basınç",
        "katı basıncı",
        "sıvı basıncı",
        "gaz basıncı",
        "açık hava",
        "barometre",
        "torricelli",
        "pascal",
        "yüzey alanı",
      ],
    },
    {
      ad: "Periyodik Sistem ve Kimyasal Değişimler",
      uniteKodu: "KONU 05",
      ikon: "⚛️",
      renk: "#b57cff",
      aciklama:
        "Periyodik tablo, metal-ametal-yarı metal özellikleri, fiziksel ve kimyasal değişimler, kimyasal tepkimeler.",
      etiketler: ["Periyodik Tablo", "Fiziksel & Kimyasal", "Kimyasal Tepkime"],
      anahtarKelimeler: [
        "periyodik",
        "elementlerin sınıflandırılması",
        "kimyasal tepkime",
        "kimyasal bağ",
        "iyonik bağ",
        "grup",
        "periyot",
        "metal",
        "ametal",
        "soygaz",
        "madde değişimleri",
        "madde ve özellikleri",
      ],
    },
    {
      ad: "Asitler, Bazlar ve Kimya Endüstrisi",
      uniteKodu: "KONU 06",
      ikon: "🧫",
      renk: "#ff6b81",
      aciklama:
        "Asit ve bazların genel özellikleri, pH ölçeği, belirteçler, asit yağmurları ve Türkiye'de kimya endüstrisi.",
      etiketler: ["Asit & Baz", "pH Ölçeği", "Kimya Endüstrisi"],
      anahtarKelimeler: [
        "asitler",
        " asit ",
        "asidi",
        "asidik",
        "baz",
        "ph",
        "turnusol",
        "kimya endüstrisi",
        "madde ve endüstri",
      ],
    },
    {
      ad: "Madde ve Isı (Öz Isı ve Hâl Değişimi)",
      uniteKodu: "KONU 07",
      ikon: "🔥",
      renk: "#ff6b6b",
      aciklama:
        "Öz ısı kavramı, erime-donma ve buharlaşma-yoğuşma ısıları, ısınma-soğuma grafikleri ve ısı alışverişi.",
      etiketler: ["Öz Isı", "Hâl Değişimi", "Isınma Grafikleri"],
      anahtarKelimeler: [
        "özısı",
        "öz ısı",
        "ısı ve sıcaklık",
        "erime",
        "donma",
        "kaynama",
        "buharlaşma",
        "termometre",
        "joule",
        "kalori",
        "sıcaklık",
      ],
    },
    {
      ad: "Basit Makineler",
      uniteKodu: "KONU 08",
      ikon: "⚙️",
      renk: "#ff9f43",
      aciklama:
        "Sabit ve hareketli makaralar, palangalar, kaldıraçlar, eğik düzlem, çıkrık, dişli çarklar ve kasnaklar.",
      etiketler: ["Makaralar & Kaldıraç", "Eğik Düzlem & Çıkrık", "Kuvvet Kazancı"],
      anahtarKelimeler: [
        "basit makine",
        "makara",
        "kaldıraç",
        "eğik düzlem",
        "çıkrık",
        "dişli",
        "kasnak",
        "vida",
        "kuvvet kazancı",
        "kuvvet ve hareket",
      ],
    },
    {
      ad: "Enerji Dönüşümleri ve Çevre Bilimi",
      uniteKodu: "KONU 09",
      ikon: "🌿",
      renk: "#54a0ff",
      aciklama:
        "Besin zinciri ve enerji akışı, fotosentez, solunum, madde döngüleri, küresel iklim değişikliği ve geri dönüşüm.",
      etiketler: ["Besin Zinciri", "Fotosentez & Solunum", "Madde Döngüleri"],
      anahtarKelimeler: [
        "besin zinciri",
        "ekosistem",
        "fotosentez",
        "solunum",
        "su döngüsü",
        "madde döngü",
        "enerji dönüşüm",
        "enerji",
        "canlılar",
        "karbon",
        "azot",
        "ozon",
        "küresel ısınma",
        "geri dönüşüm",
      ],
    },
    {
      ad: "Elektrik Yükleri ve Elektrik Enerjisi",
      uniteKodu: "KONU 10",
      ikon: "⚡",
      renk: "#00d2d3",
      aciklama:
        "Elektriklenme çeşitleri, elektrik yüklü cisimler, elektroskop, topraklama ve elektrik enerjisinin dönüşümü.",
      etiketler: ["Elektriklenme", "Elektroskop", "Topraklama & Dönüşüm"],
      anahtarKelimeler: [
        "elektrik",
        "elektroskop",
        "manyetizma",
        "topraklama",
        "negatif yük",
        "pozitif yük",
        "nötr",
        "iletken",
        "yalıtkan",
        "sigorta",
        "ışığın kırılması",
        "mercek",
        "optik",
        "ses",
      ],
    },
  ],
  Inkilap: [
    {
      ad: "Bir Kahraman Doğuyor (Mustafa Kemal'in Hayatı)",
      uniteKodu: "KONU 01",
      ikon: "🎖️",
      renk: "#ffd400",
      aciklama:
        "Uyanan Avrupa ve sarsılan Osmanlı, Mustafa Kemal'in çocukluk ve eğitim hayatı, fikir ve askerlik yaşamı.",
      etiketler: ["Selanik & Eğitim", "Fikir Hayatı", "Askerlik Görevleri"],
      anahtarKelimeler: [
        "bir kahraman",
        "atatürk'ün hayatı",
        "selanik",
        "manastır",
        "sofya",
        "harp okulu",
        "harp akademisi",
        "trablusgarp",
        "balkan savaş",
        "fikir hayatı",
        "çocukluk",
        "şemsi efendi",
        "namık kemal",
        "tevfik fikret",
        "ziya gökalp",
        "fransız ihtilali",
        "sanayi inkılabı",
      ],
    },
    {
      ad: "I. Dünya Savaşı ve Osmanlı Cepheleri",
      uniteKodu: "KONU 02",
      ikon: "🛡️",
      renk: "#ff6b6b",
      aciklama:
        "I. Dünya Savaşı'nın genel ve özel nedenleri, Osmanlı Devleti'nin savaştığı taarruz, savunma ve yardım cepheleri.",
      etiketler: ["Çanakkale Zaferi", "Kafkas & Kanal", "I. Dünya Savaşı"],
      anahtarKelimeler: [
        "i. dünya savaşı",
        "1. dünya savaşı",
        "birinci dünya",
        "çanakkale",
        "kafkas",
        "kanal",
        "hicaz",
        "ırak",
        "itilaf",
        "ittifak",
        "wilson",
        "sarıkamış",
        "kut'ül amare",
      ],
    },
    {
      ad: "Mondros Ateşkesi, Cemiyetler ve Kuvâ-yı Millîye",
      uniteKodu: "KONU 03",
      ikon: "🔥",
      renk: "#ff9f43",
      aciklama:
        "Mondros Ateşkes Antlaşması, Anadolu'nun işgali, yararlı ve zararlı cemiyetler ile Kuvâ-yı Millîye ruhu.",
      etiketler: ["Mondros Ateşkesi", "Millî Cemiyetler", "Kuvâ-yı Millîye"],
      anahtarKelimeler: [
        "mondros",
        "cemiyet",
        "kuvayımilliye",
        "kuvâ-yı millîye",
        "paris barış",
        "izmir'in işgali",
        "hasan tahsin",
        "miting",
        "işgal",
      ],
    },
    {
      ad: "Millî Uyanış: Genelgeler ve Kongreler",
      uniteKodu: "KONU 04",
      ikon: "🏛️",
      renk: "#4aa3ff",
      aciklama:
        "Mustafa Kemal'in Samsun'a çıkışı, Havza ve Amasya Genelgeleri, Erzurum ve Sivas Kongreleri ile Temsil Heyeti.",
      etiketler: ["Samsun & Amasya", "Erzurum Kongresi", "Sivas Kongresi"],
      anahtarKelimeler: [
        "milli uyanış",
        "millî mücadele örgütlenmesi",
        "samsun",
        "havza",
        "amasya",
        "erzurum",
        "sivas",
        "temsil heyeti",
        "manda ve himaye",
      ],
    },
    {
      ad: "Misak-ı Millî ve Büyük Millet Meclisinin Açılışı",
      uniteKodu: "KONU 05",
      ikon: "🇹🇷",
      renk: "#3ddc97",
      aciklama:
        "Son Osmanlı Mebusan Meclisi, Misak-ı Millî kararları, TBMM'nin açılışı, ayaklanmalar ve Sevr Antlaşması.",
      etiketler: ["Misak-ı Millî", "TBMM'nin Açılışı", "Sevr Antlaşması"],
      anahtarKelimeler: [
        "misak-ı millî",
        "misakımillî",
        "tbmm",
        "büyük millet meclisi",
        "ayaklanma",
        "sevr",
        "devletleşme",
        "hıyanet-i vataniye",
        "mebusan meclisi",
      ],
    },
    {
      ad: "Kurtuluş Savaşı: Doğu ve Güney Cepheleri",
      uniteKodu: "KONU 06",
      ikon: "⚔️",
      renk: "#b57cff",
      aciklama:
        "Doğu Cephesi ve Gümrü Antlaşması; Güney Cephesi'nde Antep, Maraş, Urfa savunması ve Ankara Antlaşması.",
      etiketler: ["Doğu Cephesi & Gümrü", "Güney Cephesi", "Antep · Maraş · Urfa"],
      anahtarKelimeler: [
        "doğu cephesi",
        "güney cephesi",
        "gümrü",
        "kazım karabekir",
        "şahin bey",
        "sütçü imam",
        "ali saip",
        "antep",
        "maraş",
        "urfa",
        "ermeni",
        "fransız",
      ],
    },
    {
      ad: "Kurtuluş Savaşı: Batı Cephesi, Mudanya ve Lozan",
      uniteKodu: "KONU 07",
      ikon: "🏆",
      renk: "#00d2d3",
      aciklama:
        "I. ve II. İnönü, Kütahya-Eskişehir, Maarif Kongresi, Tekâlif-i Millîye, Sakarya, Büyük Taarruz ve Lozan Antlaşması.",
      etiketler: ["İnönü & Sakarya", "Büyük Taarruz", "Mudanya & Lozan"],
      anahtarKelimeler: [
        "ya istiklal ya ölüm",
        "batı cephesi",
        "inönü",
        "kütahya-eskişehir",
        "sakarya",
        "büyük taarruz",
        "mudanya",
        "lozan",
        "tekalif-i milliye",
        "maarif kongresi",
        "ankara antlaşması",
        "moskova antlaşması",
      ],
    },
    {
      ad: "Atatürkçülük ve Atatürk İlkeleri",
      uniteKodu: "KONU 08",
      ikon: "🧭",
      renk: "#ff6b81",
      aciklama:
        "Cumhuriyetçilik, Milliyetçilik, Halkçılık, Devletçilik, Laiklik ve İnkılapçılık ilkeleri ile Atatürkçü düşünce sistemi.",
      etiketler: ["Altı İlke", "Millî Egemenlik", "Çağdaşlaşma"],
      anahtarKelimeler: [
        "atatürkçülük",
        "milliyetçilik",
        "cumhuriyetçilik",
        "halkçılık",
        "devletçilik",
        "laiklik",
        "inkılapçılık",
        "millî egemenlik",
        "millî birlik",
        "çağdaşlaşma",
      ],
    },
    {
      ad: "Çağdaş Türkiye Yolunda Adımlar (İnkılaplar)",
      uniteKodu: "KONU 09",
      ikon: "📜",
      renk: "#54a0ff",
      aciklama:
        "Siyasi, hukuki, eğitim-kültür, toplumsal ve ekonomik alanda yapılan inkılaplar ile çok partili hayata geçiş denemeleri.",
      etiketler: ["Hukuk & Eğitim", "Ekonomi & Toplum", "Demokratikleşme"],
      anahtarKelimeler: [
        "çağdaş türkiye",
        "çağdaşlaşan türkiye",
        "inkılâplar",
        "yapısal inkılâplar",
        "demokratikleşme",
        "saltanat",
        "cumhuriyetin ilanı",
        "halifelik",
        "medeni kanun",
        "tevhid-i tedrisat",
        "harf",
        "şapka",
        "soyadı",
        "kabotaj",
        "izmir iktisat",
        "çok partili",
        "serbest cumhuriyet",
        "terakkiperver",
        "menemen",
        "şeyh sait",
        "aşar",
      ],
    },
    {
      ad: "Atatürk Dönemi Türk Dış Politikası ve Atatürk'ün Vefatı",
      uniteKodu: "KONU 10",
      ikon: "🕊️",
      renk: "#1dd1a1",
      aciklama:
        "Dış politikada temel ilkeler, Montrö, Balkan ve Sadabat Paktları, Hatay'ın ana vatana katılması ve Atatürk'ün vefatı.",
      etiketler: ["Montrö & Boğazlar", "Balkan & Sadabat", "Hatay & Eserleri"],
      anahtarKelimeler: [
        "dış politika",
        "diplomasi",
        "montrö",
        "balkan antantı",
        "sadabat",
        "hatay",
        "musul",
        "milletler cemiyeti",
        "nüfus mübadelesi",
        "nutuk",
        "atatürk'ün ölümü",
        "boğazlar",
        "yabancı okullar",
      ],
    },
  ],
  Ingilizce: [
    {
      ad: "Unit 1 · Friendship (Arkadaşlık)",
      uniteKodu: "KONU 01",
      ikon: "🤝",
      renk: "#ffd400",
      aciklama:
        "Accepting and refusing invitations, apologizing, giving explanations, and describing personal traits of true friends.",
      etiketler: ["Invitations", "Accept & Refuse", "Personal Traits"],
      anahtarKelimeler: [
        "friendship",
        "friend",
        "buddy",
        "mate",
        "invitation",
        "accept",
        "refuse",
        "apologize",
        "back up",
        "count on",
        "trust",
        "honest",
        "slumber party",
        "reunion",
      ],
    },
    {
      ad: "Unit 2 · Teen Life (Gençlik Hayatı)",
      uniteKodu: "KONU 02",
      ikon: "🎸",
      renk: "#4aa3ff",
      aciklama:
        "Expressing regular activities, daily routines, preferences, music, books, camping, and teenager lifestyles.",
      etiketler: ["Daily Routines", "Preferences", "Free Time"],
      anahtarKelimeler: [
        "teen life",
        "music",
        "camping",
        "prefer",
        "fond of",
        "keen on",
        "daily routine",
        "band",
        "concert",
        "trendy",
        "snob",
        "ridiculous",
      ],
    },
    {
      ad: "Unit 3 · In the Kitchen (Mutfakta / Cooking)",
      uniteKodu: "KONU 03",
      ikon: "🍳",
      renk: "#ff9f43",
      aciklama:
        "Describing simple cooking processes, recipes, ingredients, kitchen tools, and sequence linkers (First, Then, Finally).",
      etiketler: ["Recipes", "Cooking Methods", "Ingredients"],
      anahtarKelimeler: [
        "in the kitchen",
        "cooking",
        "unit 3",
        "recipe",
        "ingredient",
        "boil",
        "bake",
        "fry",
        "roast",
        "chop",
        "peel",
        "slice",
        "dice",
        "tablespoon",
        "flour",
        "dough",
        "oven",
        "pan",
      ],
    },
    {
      ad: "Unit 4 · On the Phone (İletişim / Communication)",
      uniteKodu: "KONU 04",
      ikon: "📱",
      renk: "#3ddc97",
      aciklama:
        "Following phone conversations, taking and leaving messages, making spontaneous decisions, and communication history.",
      etiketler: ["Phone Calls", "Taking Messages", "Communication"],
      anahtarKelimeler: [
        "on the phone",
        "communication",
        "unit 4",
        "call",
        "dial",
        "hang up",
        "put through",
        "engaged",
        "memo",
        "message",
        "smartphone",
        "text message",
        "hold on",
      ],
    },
    {
      ad: "Unit 5 · The Internet (İnternet)",
      uniteKodu: "KONU 05",
      ikon: "🌐",
      renk: "#b57cff",
      aciklama:
        "Internet habits, online safety rules, social media usage, accepting and refusing online requests.",
      etiketler: ["Internet Habits", "Online Safety", "Social Media"],
      anahtarKelimeler: [
        "the internet",
        "online",
        "unit 5",
        "download",
        "upload",
        "log in",
        "sign up",
        "password",
        "account",
        "social media",
        "search engine",
        "browser",
        "attachment",
        "connection",
      ],
    },
    {
      ad: "Unit 6 · Adventures (Maceralar)",
      uniteKodu: "KONU 06",
      ikon: "🪂",
      renk: "#ff6b6b",
      aciklama:
        "Extreme sports, expressing preferences (prefer / would rather), making comparisons, and sports equipment.",
      etiketler: ["Extreme Sports", "Comparisons", "Would Rather"],
      anahtarKelimeler: [
        "adventures",
        "unit 6",
        "extreme",
        "rafting",
        "paragliding",
        "bungee",
        "caving",
        "kayaking",
        "skydiving",
        "helmet",
        "adrenaline",
        "challenging",
        "fascinating",
      ],
    },
    {
      ad: "Unit 7 · Tourism (Turizm)",
      uniteKodu: "KONU 07",
      ikon: "✈️",
      renk: "#00d2d3",
      aciklama:
        "Describing places, tourist attractions, weather, accommodation, holiday types, and talking about experiences.",
      etiketler: ["Attractions", "Accommodation", "Experiences"],
      anahtarKelimeler: [
        "tourism",
        "unit 7",
        "enjoy a two-night",
        "holiday",
        "vacation",
        "all-inclusive",
        "resort",
        "historic",
        "ancient",
        "castle",
        "accommodation",
        "sightseeing",
        "destination",
        "souvenir",
      ],
    },
    {
      ad: "Unit 8 · Chores (Ev İşleri)",
      uniteKodu: "KONU 08",
      ikon: "🧹",
      renk: "#ff6b81",
      aciklama:
        "Household chores, expressing likes/dislikes, obligations (must / have to), and sharing responsibilities at home and school.",
      etiketler: ["Household Chores", "Obligations", "Responsibilities"],
      anahtarKelimeler: [
        "chores",
        "unit 8",
        "laundry",
        "dishwasher",
        "vacuum",
        "mop",
        "iron",
        "garbage",
        "trash",
        "tidy",
        "neat",
        "responsible",
        "obligation",
        "must",
        "have to",
      ],
    },
    {
      ad: "Unit 9 · Science (Bilim)",
      uniteKodu: "KONU 09",
      ikon: "🔬",
      renk: "#54a0ff",
      aciklama:
        "Describing scientific achievements, inventions, discoveries, scientists, and ongoing actions in the lab.",
      etiketler: ["Inventions", "Discoveries", "Scientists"],
      anahtarKelimeler: [
        "science",
        "scientist",
        "invent",
        "discover",
        "experiment",
        "laboratory",
        "test tube",
        "microscope",
        "vaccine",
        "prize",
        "nobel",
        "bionic",
        "cell",
      ],
    },
    {
      ad: "Unit 10 · Natural Forces (Doğal Afetler)",
      uniteKodu: "KONU 10",
      ikon: "🌪️",
      renk: "#1dd1a1",
      aciklama:
        "Natural disasters, environmental problems, global warming, precautions, and making predictions about the future.",
      etiketler: ["Natural Disasters", "Global Warming", "Precautions"],
      anahtarKelimeler: [
        "natural forces",
        "earthquake",
        "avalanche",
        "landslide",
        "tsunami",
        "flood",
        "drought",
        "hurricane",
        "tornado",
        "global warming",
        "deforestation",
        "disaster",
        "survivor",
      ],
    },
  ],
  Din: [
    {
      ad: "Kader ve Kaza İnancı (Evrendeki Yasalar)",
      uniteKodu: "KONU 01",
      ikon: "🌌",
      renk: "#ffd400",
      aciklama:
        "Kader ve kaza kavramları, Allah'ın her şeyi bir ölçüye göre yaratması, fiziksel, biyolojik ve toplumsal yasalar.",
      etiketler: ["Kader & Kaza", "Fiziksel & Biyolojik Yasa", "Toplumsal Yasalar"],
      anahtarKelimeler: [
        "kader ve kaza",
        "iman ve kader",
        "doğa ve evren",
        "fiziksel yasa",
        "biyolojik yasa",
        "toplumsal yasa",
        "sünnetullah",
        "ölçü",
        "düzen",
      ],
    },
    {
      ad: "İnsanın İradesi, Tevekkül ve Ayetel Kürsi",
      uniteKodu: "KONU 02",
      ikon: "🧭",
      renk: "#4aa3ff",
      aciklama:
        "Cüzi ve külli irade, insanın sorumluluğu, emek ve rızık, ömür ve ecel, tevekkül inancı, Hz. Musa ve Ayetel Kürsi.",
      etiketler: ["İrade & Sorumluluk", "Emek & Tevekkül", "Ayetel Kürsi"],
      anahtarKelimeler: [
        "tevekkül",
        "irade",
        "cüzi",
        "külli",
        "rızık",
        "ecel",
        "ömür",
        "musa",
        "ayetel kürsi",
        "kader",
        "kaza",
      ],
    },
    {
      ad: "İslam'ın Paylaşma ve Yardımlaşmaya Verdiği Önem",
      uniteKodu: "KONU 03",
      ikon: "🤝",
      renk: "#3ddc97",
      aciklama:
        "İslam'da paylaşma ve yardımlaşma bilinci, infak kültürü, toplumsal dayanışma ve kardeşlik.",
      etiketler: ["Paylaşma & Dayanışma", "İnfak Bilinci", "Yardımlaşma"],
      anahtarKelimeler: [
        "paylaşma",
        "yardımlaşma",
        "infak",
        "dayanışma",
        "cömertlik",
        "iyilik",
      ],
    },
    {
      ad: "Zekât, Sadaka İbadeti ve Maûn Suresi",
      uniteKodu: "KONU 04",
      ikon: "🤲",
      renk: "#ff9f43",
      aciklama:
        "Zekât kimlere verilir, nisap miktarı, sadaka, فıtır sadakası (fitre), sadaka-i cariye, Hz. Şuayb ve Maûn Suresi.",
      etiketler: ["Zekât & Nisap", "Sadaka-i Cariye", "Maûn Suresi"],
      anahtarKelimeler: [
        "zekât ve sadaka",
        "ibadetler",
        "zekât",
        "zekat",
        "sadaka",
        "fitre",
        "nisap",
        "öşür",
        "maun",
        "maûn",
        "şuayb",
      ],
    },
    {
      ad: "Din, Birey ve Toplum İlişkisi",
      uniteKodu: "KONU 05",
      ikon: "🕌",
      renk: "#b57cff",
      aciklama:
        "Dinin birey ve toplum hayatındaki yeri, ahlaki değerlerin korunması, adalet, merhamet ve sosyal huzur.",
      etiketler: ["Din ve Birey", "Din ve Toplum", "Sosyal Huzur"],
      anahtarKelimeler: [
        "din ve hayat",
        "din ve çevre",
        "günlük hayatta din",
        "inanç",
        "birey",
        "toplum",
      ],
    },
    {
      ad: "Dinin Temel Gayesi, Hz. Yusuf ve Asr Suresi",
      uniteKodu: "KONU 06",
      ikon: "⚖️",
      renk: "#ff6b6b",
      aciklama:
        "İslam'da korunması gereken beş temel hak (can, nesil, akıl, mal ve din emniyeti), Hz. Yusuf kıssası ve Asr Suresi.",
      etiketler: ["Beş Temel Gaye", "Hz. Yusuf Kıssası", "Asr Suresi"],
      anahtarKelimeler: [
        "canın korunması",
        "aklın korunması",
        "malın korunması",
        "neslin korunması",
        "dinin korunması",
        "yusuf",
        "asr suresi",
        "zarurat",
      ],
    },
    {
      ad: "Hz. Muhammed'in (s.a.v.) Doğruluğu ve Merhameti",
      uniteKodu: "KONU 07",
      ikon: "🌹",
      renk: "#00d2d3",
      aciklama:
        "Hz. Muhammed'in (s.a.v.) Muhammedü'l-Emin oluşu, güvenilirliği, şefkati, merhameti ve insanlara değer vermesi.",
      etiketler: ["Muhammedü'l-Emin", "Doğruluk & Güven", "Şefkat & Merhamet"],
      anahtarKelimeler: [
        "hz. muhammed",
        "peygamberimizin örnekliği",
        "peygamberler",
        "muhammed",
        "resulullah",
        "emin",
        "merhamet",
        "güvenilir",
        "doğruluk",
      ],
    },
    {
      ad: "Hz. Muhammed'in (s.a.v.) İstişaresi, Sabrı ve Kureyş Suresi",
      uniteKodu: "KONU 08",
      ikon: "🌟",
      renk: "#ff6b81",
      aciklama:
        "Hz. Muhammed'in (s.a.v.) danışarak iş yapması (istişare), cesareti, kararlılığı, hakkı gözetmesi ve Kureyş Suresi.",
      etiketler: ["İstişare & Kararlılık", "Hakkı Gözetmesi", "Kureyş Suresi"],
      anahtarKelimeler: [
        "istişare",
        "sabır",
        "hoşgörü",
        "kureyş",
        "hadis",
        "sünnet",
        "mekke",
        "medine",
        "cesaret",
        "kararlılık",
      ],
    },
    {
      ad: "İslam Dininin Temel Kaynakları ve Kur'an-ı Kerim",
      uniteKodu: "KONU 09",
      ikon: "📖",
      renk: "#54a0ff",
      aciklama:
        "İslam'ın temel kaynakları (Kur'an ve Sünnet), Kur'an-ı Kerim'in güzel isimleri (el-Furkan, el-Hâdî, en-Nûr, eş-Şifâ).",
      etiketler: ["Kur'an ve Sünnet", "Kur'an'ın İsimleri", "Vahiy"],
      anahtarKelimeler: [
        "kur'an-ı kerim",
        "kur’an-ı kerim",
        "vahiy",
        "furkan",
        "şifa",
        "hidayet",
        "nur",
        "zikir",
      ],
    },
    {
      ad: "Kur'an-ı Kerim'in Ana Konuları ve Hz. Nuh Kıssası",
      uniteKodu: "KONU 10",
      ikon: "🕊️",
      renk: "#1dd1a1",
      aciklama:
        "Kur'an-ı Kerim'in ana konuları (inanç, ibadet, ahlak, sosyal hayat, kıssalar), Kur'an'da akıl ve bilgi, Hz. Nuh.",
      etiketler: ["Kur'an'ın Ana Konuları", "Akıl ve Bilgi", "Hz. Nuh Kıssası"],
      anahtarKelimeler: [
        "kur’an’da akıl",
        "kur'an'da akıl",
        "kıssa",
        "ibadet",
        "muamelat",
        "ukubat",
        "nuh",
        "ayet",
        "akıl",
      ],
    },
  ],
};

function trKucuk(s: string): string {
  return (s || "")
    .replace(/İ/g, "i")
    .replace(/I/g, "ı")
    .replace(/Ğ/g, "ğ")
    .replace(/Ü/g, "ü")
    .replace(/Ş/g, "ş")
    .replace(/Ö/g, "ö")
    .replace(/Ç/g, "ç")
    .toLowerCase()
    .replace(/\u0307/g, "");
}

const GENEL_ETIKETLER = new Set([
  "genel",
  "türkçe",
  "matematik",
  "fen bilimleri",
  "ingilizce",
  "etkinlikler",
  "etkinlik 2",
  "d/y",
  "doğru",
  "doğrudur?",
  "afternoon",
  "dilek",
  "juliette",
  "then, join us",
  "tuesday, july 30",
  "ankara ölçme değerlendirme merkezi",
  "başlangıç",
  "çoklu kazanimlar",
  "general revision - i",
  "general revision - ii",
  "general revision - 1",
  "revision - i",
  "revision - ii",
  "revision - 1",
  "revision - 2",
  "birey ve toplum",
  "erdemler",
  "doğa ve evren",
  "bilim ve teknoloji",
  "millî kültür",
  "zaman ve mekân",
  "vatandaşlık",
  "millî mücadele",
  "kurtuluş savaşı",
  "ahlak bilgisi",
  "ahlak",
]);

/**
 * Herhangi bir soruyu dersine ait tekil (kanonik) MEB LGS konusuna eşler.
 */
export function kanonikKonuBul(
  ders: Ders,
  hamKonu: string,
  metin?: string,
  secenekMetni?: string,
  siraNo = 0
): string {
  const liste = DERS_KONU_KATALOGU[ders] || [];
  if (!liste.length) return hamKonu;

  const tam = liste.find((k) => k.ad === hamKonu);
  if (tam) return tam.ad;

  const rk = trKucuk(hamKonu).trim();
  if (!GENEL_ETIKETLER.has(rk)) {
    for (const k of liste) {
      if (trKucuk(k.ad) === rk) return k.ad;
      for (const kw of k.anahtarKelimeler) {
        if (rk.includes(kw)) return k.ad;
      }
    }
  }

  const tamMetin = trKucuk(`${hamKonu} ${metin || ""} ${secenekMetni || ""}`);
  let enIyi = liste[0].ad;
  let enSkor = 0;
  for (const k of liste) {
    let skor = 0;
    for (const kw of k.anahtarKelimeler) {
      if (tamMetin.includes(kw)) skor += 1;
    }
    if (skor > enSkor) {
      enSkor = skor;
      enIyi = k.ad;
    }
  }
  if (enSkor > 0) return enIyi;
  return liste[Math.abs(siraNo) % liste.length].ad;
}

export function konuMetaGetir(
  ders: Ders,
  konuAdi: string
): KonuMetaBilgi | undefined {
  const liste = DERS_KONU_KATALOGU[ders] || [];
  return liste.find((k) => k.ad === konuAdi);
}

const TEST_TEMALARI: {
  altBaslik: string;
  etiket: string;
  ikon: string;
  renk: string;
}[] = [
  {
    altBaslik: "Kazanım & Kavrama Testi",
    etiket: "KAZANIM",
    ikon: "🎯",
    renk: "#ffd400",
  },
  {
    altBaslik: "Yeni Nesil & Beceri Temelli Test",
    etiket: "BECERİ TEMELLİ",
    ikon: "🚀",
    renk: "#4aa3ff",
  },
  {
    altBaslik: "Görsel & Muhakeme Odaklı Test",
    etiket: "MUHAKEME",
    ikon: "🧠",
    renk: "#3ddc97",
  },
  {
    altBaslik: "MEB Çalışma Kitabı Seçkisi",
    etiket: "MEB SEÇKİSİ",
    ikon: "📘",
    renk: "#ff9f43",
  },
  {
    altBaslik: "İleri Düzey & Sentez Testi",
    etiket: "İLERİ DÜZEY",
    ikon: "⚡",
    renk: "#b57cff",
  },
  {
    altBaslik: "LGS Simülasyon & Çıkmış Tarzı",
    etiket: "LGS PROVASI",
    ikon: "🏆",
    renk: "#ff6b6b",
  },
];

/**
 * Seçilen konuya ait soru havuzunu, HER TESTTE TAM 20 SORU olacak şekilde
 * test paketlerine böler.
 */
export function konuTestleriniOlustur(
  ders: Ders,
  konuAdi: string,
  konuSorulari: Soru[],
  sabitTestBoyutu = 20
): KonuTestPaketi[] {
  if (!konuSorulari.length) return [];

  const sirali = [...konuSorulari];
  const testSayisi = Math.max(1, Math.floor(sirali.length / sabitTestBoyutu));

  const paketler: KonuTestPaketi[] = [];

  for (let i = 0; i < testSayisi; i++) {
    const baslangic = i * sabitTestBoyutu;
    let dilim = sirali.slice(baslangic, baslangic + sabitTestBoyutu);
    if (dilim.length < sabitTestBoyutu) {
      // Eğer son dilimde 20'den az soru varsa baştan tamamlayarak tam 20 soruya sabitle
      const eksik = sabitTestBoyutu - dilim.length;
      dilim = [...dilim, ...sirali.slice(0, eksik)];
    }

    const tema = TEST_TEMALARI[i % TEST_TEMALARI.length];
    const testNo = i + 1;
    const noStr = String(testNo).padStart(2, "0");

    paketler.push({
      testNo,
      id: `${ders}-${konuAdi}-test-${noStr}`,
      baslik: `Test ${noStr}`,
      altBaslik: tema.altBaslik,
      etiket: tema.etiket,
      renk: tema.renk,
      ikon: tema.ikon,
      sorular: dilim,
      kolaySayi: dilim.filter((s) => s.zorluk === 1).length,
      ortaSayi: dilim.filter((s) => s.zorluk === 2).length,
      zorSayi: dilim.filter((s) => s.zorluk === 3).length,
      gorselliSayi: dilim.filter(
        (s) => Boolean(s.gorselUrl || s.secenekGorselUrl)
      ).length,
    });
  }

  return paketler;
}
