export type UserRole = "super_admin" | "coordinator" | "teacher";
export type TemplateStatus = "official" | "recommended" | "seasonal" | "archived";
export type Orientation = "landscape" | "portrait" | "square";
export type SizeUnit = "cm" | "px" | "mm";
export type EventPriority = "normal" | "important" | "urgent";

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: "Super Admin",
  coordinator: "Koordinator Publikasi",
  teacher: "Guru & Staf",
};

export const TASK_STATUS_META = {
  todo: {
    label: "Belum dibuat",
    dot: "○",
    bgClass: "bg-[#FAFAFA] text-[#525252] border-[#D4D4D4]",
  },
  in_progress: {
    label: "Sedang dikerjakan",
    dot: "◐",
    bgClass: "bg-[#F5F5F5] text-[#0A0A0A] border-[#A3A3A3]",
  },
  in_review: {
    label: "Menunggu review",
    dot: "◈",
    bgClass: "bg-white text-[#0A0A0A] border-[#0A0A0A] border-dashed",
  },
  done: {
    label: "Selesai",
    dot: "●",
    bgClass: "bg-[#EFEFEF] text-[#0A0A0A] border-[#BDBDBD]",
  },
  overdue: {
    label: "Terlambat",
    dot: "!",
    bgClass: "bg-[#0A0A0A] text-white border-[#0A0A0A]",
  },
  cancelled: {
    label: "Dibatalkan",
    dot: "×",
    bgClass: "bg-[#FAFAFA] text-[#8A8A8A] border-[#E5E5E5]",
  },
} as const;

export const TEMPLATE_STATUS_META: Record<TemplateStatus, { label: string; bgClass: string }> = {
  official: {
    label: "Official",
    bgClass: "bg-[#0A0A0A] text-white border-[#0A0A0A]",
  },
  recommended: {
    label: "Recommended",
    bgClass: "bg-white text-[#0A0A0A] border-[#0A0A0A]",
  },
  seasonal: {
    label: "Seasonal",
    bgClass: "bg-[#F5F5F5] text-[#404040] border-[#D4D4D4]",
  },
  archived: {
    label: "Archived",
    bgClass: "bg-[#FAFAFA] text-[#737373] border-[#E5E5E5]",
  },
};

export const PRIORITY_META: Record<EventPriority, { label: string; bgClass: string }> = {
  normal: {
    label: "Normal",
    bgClass: "bg-[#FAFAFA] text-[#525252] border-[#D4D4D4]",
  },
  important: {
    label: "Penting",
    bgClass: "bg-white text-[#0A0A0A] border-[#0A0A0A]",
  },
  urgent: {
    label: "Sangat Penting",
    bgClass: "bg-[#0A0A0A] text-white border-[#0A0A0A]",
  },
};

export interface DefaultCategorySeed {
  codeNum: string;
  name: string;
  slug: string;
  icon: string;
  description: string;
  subcategories: string[];
}

export const OFFICIAL_CATEGORIES: DefaultCategorySeed[] = [
  {
    codeNum: "01",
    name: "Akademik & Pembelajaran",
    slug: "akademik-pembelajaran",
    icon: "BookOpen",
    description: "Jadwal pelajaran, ujian, asesmen, literasi, numerasi, dan seminar pendidikan.",
    subcategories: [
      "Pengumuman Akademik",
      "Jadwal Pelajaran",
      "Ujian & Asesmen",
      "Remedial & Pengayaan",
      "Literasi & Numerasi",
      "Proyek Pembelajaran",
      "Seminar & Workshop Pendidikan",
    ],
  },
  {
    codeNum: "02",
    name: "Kegiatan Sekolah",
    slug: "kegiatan-sekolah",
    icon: "Sparkles",
    description: "MPLS, rapat dinas, kunjungan, kegiatan tahunan, dan HUT sekolah.",
    subcategories: [
      "MPLS",
      "Rapat & Sosialisasi",
      "Workshop & Seminar",
      "Kunjungan Tamu",
      "Kegiatan Tahunan",
      "Anniversary Sekolah",
    ],
  },
  {
    codeNum: "03",
    name: "Prestasi & Kompetisi",
    slug: "prestasi-kompetisi",
    icon: "Trophy",
    description: "Ucapan selamat prestasi siswa/guru, olimpiade, lomba, dan kejuaraan.",
    subcategories: [
      "Prestasi Siswa",
      "Prestasi Guru",
      "Lomba & Olimpiade",
      "Kejuaraan Daerah & Nasional",
      "Penghargaan & Ucapan Selamat",
    ],
  },
  {
    codeNum: "04",
    name: "Seni & Budaya",
    slug: "seni-budaya",
    icon: "Palette",
    description: "Pentas seni, tari, karawitan, batik, budaya Jawa, dan gelar karya.",
    subcategories: [
      "Pentas Seni",
      "Tari & Musik",
      "Teater & Karawitan",
      "Batik & Budaya Jawa",
      "Pameran & Gelar Karya",
    ],
  },
  {
    codeNum: "05",
    name: "Olahraga & Kesehatan",
    slug: "olahraga-kesehatan",
    icon: "Activity",
    description: "Class meeting, POPDA, senam, jalan sehat, UKS, dan kesehatan siswa.",
    subcategories: [
      "Class Meeting",
      "POPDA & Turnamen Olahraga",
      "Senam & Jalan Sehat",
      "UKS & Kesehatan Siswa",
    ],
  },
  {
    codeNum: "06",
    name: "Keagamaan",
    slug: "keagamaan",
    icon: "MoonStar",
    description:
      "Ramadan, pesantren kilat, Idul Fitri, Idul Adha, Isra Mi'raj, Maulid, Halal Bihalal.",
    subcategories: [
      "Ramadan & Pesantren Kilat",
      "Idul Fitri & Halal Bihalal",
      "Idul Adha",
      "Isra Mi'raj & Maulid Nabi",
      "Kajian & Santunan",
    ],
  },
  {
    codeNum: "07",
    name: "Hari Nasional",
    slug: "hari-nasional",
    icon: "Flag",
    description: "HUT RI, Hardiknas, Hari Guru, Hari Pahlawan, Kartini, Sumpah Pemuda, Hari Batik.",
    subcategories: [
      "HUT Kemerdekaan RI",
      "Hari Guru Nasional",
      "Hardiknas",
      "Hari Pahlawan",
      "Hari Kartini",
      "Sumpah Pemuda",
      "Hari Pramuka & Hari Batik",
      "Hari Ibu, Hari Anak & Hari Santri",
    ],
  },
  {
    codeNum: "08",
    name: "Kesiswaan",
    slug: "kesiswaan",
    icon: "Users",
    description:
      "OSIS, MPK, Pilketos Smart Election, pelantikan, LDKS, anti-bullying, dan karakter.",
    subcategories: [
      "OSIS & MPK",
      "Pemilihan & Pelantikan Pengurus",
      "LDKS & Pendidikan Karakter",
      "Kampanye Anti Bullying & Disiplin",
    ],
  },
  {
    codeNum: "09",
    name: "Ekstrakurikuler",
    slug: "ekstrakurikuler",
    icon: "Compass",
    description: "Pramuka, PMR, Informatika, klub olahraga, seni, dan akademik.",
    subcategories: [
      "Pramuka",
      "PMR",
      "Informatika & Robotik",
      "Ekstrakurikuler Olahraga & Seni",
      "Klub Akademik & Keagamaan",
    ],
  },
  {
    codeNum: "10",
    name: "Perjalanan & Luar Sekolah",
    slug: "perjalanan-luar-sekolah",
    icon: "MapPin",
    description: "Study tour, outing class, field trip, kunjungan edukasi, dan kemah.",
    subcategories: [
      "Study Tour & Outing Class",
      "Field Trip & Kunjungan Edukasi",
      "Camping & Kemah",
    ],
  },
  {
    codeNum: "11",
    name: "Kelulusan & Perpisahan",
    slug: "kelulusan-perpisahan",
    icon: "GraduationCap",
    description: "Pengumuman kelulusan, pelepasan kelas 9, wisuda, backdrop, dan siswa terbaik.",
    subcategories: [
      "Pengumuman Kelulusan",
      "Pelepasan & Wisuda",
      "Backdrop & Ucapan Kelulusan",
      "Siswa Berprestasi Terbaik",
    ],
  },
  {
    codeNum: "12",
    name: "Guru & Tendik",
    slug: "guru-tendik",
    icon: "Award",
    description: "Apresiasi guru, guru baru, purna tugas/pensiun, pelatihan, dan rapat guru.",
    subcategories: [
      "Hari Guru & Apresiasi",
      "Guru Baru, Mutasi & Pensiun",
      "Pelatihan, Workshop & Rapat Guru",
    ],
  },
  {
    codeNum: "13",
    name: "Orang Tua & Komite",
    slug: "orang-tua-komite",
    icon: "Handshake",
    description: "Rapat wali murid, parenting, komite sekolah, penerimaan rapor, dan undangan.",
    subcategories: [
      "Rapat Wali Murid & Komite",
      "Parenting & Sosialisasi",
      "Penerimaan Rapor & Undangan",
    ],
  },
  {
    codeNum: "14",
    name: "Informasi & Pengumuman",
    slug: "informasi-pengumuman",
    icon: "Megaphone",
    description: "Pengumuman resmi, perubahan jadwal, libur sekolah, reminder, dan imbauan.",
    subcategories: ["Pengumuman Resmi", "Perubahan Jadwal & Libur", "Reminder & Imbauan Penting"],
  },
  {
    codeNum: "15",
    name: "Sosial & Lingkungan",
    slug: "sosial-lingkungan",
    icon: "Leaf",
    description: "Adiwiyata, bakti sosial, donasi, penghijauan, Jumat bersih, dan gotong royong.",
    subcategories: [
      "Adiwiyata & Penghijauan",
      "Bakti Sosial & Donasi",
      "Jumat Bersih & Gotong Royong",
    ],
  },
];

export interface DefaultThemeSeed {
  name: string;
  slug: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  bgSoftHex: string;
  usageHint: string;
}

export const OFFICIAL_THEMES: DefaultThemeSeed[] = [
  {
    name: "Dawe Blue",
    slug: "dawe-blue",
    primaryHex: "#0F2942",
    secondaryHex: "#1D4ED8",
    accentHex: "#38BDF8",
    bgSoftHex: "#EFF6FF",
    usageHint: "Identitas utama sekolah, pengumuman resmi, dan portal akademik.",
  },
  {
    name: "Education Green",
    slug: "education-green",
    primaryHex: "#065F46",
    secondaryHex: "#10B981",
    accentHex: "#A7F3D0",
    bgSoftHex: "#ECFDF5",
    usageHint: "Adiwiyata, lingkungan asri, UKS, keagamaan, dan pembelajaran.",
  },
  {
    name: "Achievement Gold",
    slug: "achievement-gold",
    primaryHex: "#92400E",
    secondaryHex: "#D97706",
    accentHex: "#FDE68A",
    bgSoftHex: "#FFFBEB",
    usageHint: "Ucapan prestasi lomba, olimpiade, POPDA, dan penghargaan guru/siswa.",
  },
  {
    name: "Youth Orange",
    slug: "youth-orange",
    primaryHex: "#C2410C",
    secondaryHex: "#F97316",
    accentHex: "#FED7AA",
    bgSoftHex: "#FFF7ED",
    usageHint: "MPLS, Class Meeting, OSIS/MPK, ekstrakurikuler, dan semangat siswa.",
  },
  {
    name: "Creative Purple",
    slug: "creative-purple",
    primaryHex: "#5B21B6",
    secondaryHex: "#8B5CF6",
    accentHex: "#DDD6FE",
    bgSoftHex: "#F5F3FF",
    usageHint: "Pentas seni, gelar karya, literasi kreatif, dan seminar inovasi.",
  },
  {
    name: "Heritage Earth",
    slug: "heritage-earth",
    primaryHex: "#78350F",
    secondaryHex: "#B45309",
    accentHex: "#FDE68A",
    bgSoftHex: "#FEFCE8",
    usageHint: "Hari Batik, budaya Jawa, karawitan, Kartini, dan kearifan lokal Kudus.",
  },
  {
    name: "Navy Gold",
    slug: "navy-gold",
    primaryHex: "#0F2942",
    secondaryHex: "#B45309",
    accentHex: "#F59E0B",
    bgSoftHex: "#F8FAFC",
    usageHint: "Acara formal sekolah, kelulusan kelas 9, pelantikan, dan Hari Guru.",
  },
  {
    name: "Sky Blue",
    slug: "sky-blue",
    primaryHex: "#0369A1",
    secondaryHex: "#0EA5E9",
    accentHex: "#BAE6FD",
    bgSoftHex: "#F0F9FF",
    usageHint: "Konten sosial media harian, Instagram Feed/Story, dan sapaan pagi.",
  },
  {
    name: "Soft Pastel",
    slug: "soft-pastel",
    primaryHex: "#475569",
    secondaryHex: "#EC4899",
    accentHex: "#FBCFE8",
    bgSoftHex: "#FDF2F8",
    usageHint: "Parenting, Hari Anak, Hari Ibu, dan informasi ramah wali murid.",
  },
  {
    name: "Custom School Theme",
    slug: "custom-school-theme",
    primaryHex: "#1E293B",
    secondaryHex: "#DC2626",
    accentHex: "#FCA5A5",
    bgSoftHex: "#FEF2F2",
    usageHint: "Tema khusus event insidental atau Hari Kemerdekaan RI (Merah Putih).",
  },
];

export interface DefaultFormatSeed {
  name: string;
  slug: string;
  mediaType: string;
  defaultWidth: number;
  defaultHeight: number;
  defaultUnit: SizeUnit;
  defaultOrientation: Orientation;
  defaultRatio: string;
  icon: string;
  printGuideline: string;
  isQuickAction: boolean;
}

export const OFFICIAL_FORMATS: DefaultFormatSeed[] = [
  {
    name: "Banner",
    slug: "banner",
    mediaType: "Banner / Spanduk Cetak",
    defaultWidth: 300,
    defaultHeight: 100,
    defaultUnit: "cm",
    defaultOrientation: "landscape",
    defaultRatio: "3:1",
    icon: "RectangleHorizontal",
    printGuideline:
      "Bahan Flexi 280–340 gsm, resolusi ekspor PDF Print / 150 dpi skala 1:1, tambah mata ayam tiap 50 cm.",
    isQuickAction: true,
  },
  {
    name: "Poster",
    slug: "poster",
    mediaType: "Poster Cetak / Digital",
    defaultWidth: 29.7,
    defaultHeight: 42,
    defaultUnit: "cm",
    defaultOrientation: "portrait",
    defaultRatio: "A3",
    icon: "FileImage",
    printGuideline:
      "Kertas Art Carton 210–260 gsm ukuran A3, simpan PDF Print CMYK dengan bleed 3 mm.",
    isQuickAction: true,
  },
  {
    name: "Flyer",
    slug: "flyer",
    mediaType: "Selebaran / Flyer",
    defaultWidth: 14.8,
    defaultHeight: 21,
    defaultUnit: "cm",
    defaultOrientation: "portrait",
    defaultRatio: "A5",
    icon: "Newspaper",
    printGuideline:
      "Art Paper 120–150 gsm ukuran A5, cocok untuk dibagikan atau ditempel di mading.",
    isQuickAction: true,
  },
  {
    name: "Instagram Feed",
    slug: "instagram-feed",
    mediaType: "Media Sosial Instagram",
    defaultWidth: 1080,
    defaultHeight: 1350,
    defaultUnit: "px",
    defaultOrientation: "portrait",
    defaultRatio: "4:5",
    icon: "Instagram",
    printGuideline:
      "Ekspor PNG/JPG kualitas tinggi 1080×1350 px (rasio 4:5 optimal di feed Instagram).",
    isQuickAction: true,
  },
  {
    name: "WhatsApp",
    slug: "whatsapp",
    mediaType: "Broadcast WhatsApp Wali Murid / Guru",
    defaultWidth: 1080,
    defaultHeight: 1080,
    defaultUnit: "px",
    defaultOrientation: "square",
    defaultRatio: "1:1",
    icon: "MessageCircle",
    printGuideline:
      "Ekspor JPG resolusi 1080×1080 px agar teks tetap tajam meski dikompresi WhatsApp.",
    isQuickAction: true,
  },
  {
    name: "Story",
    slug: "story",
    mediaType: "IG Story / WhatsApp Status",
    defaultWidth: 1080,
    defaultHeight: 1920,
    defaultUnit: "px",
    defaultOrientation: "portrait",
    defaultRatio: "9:16",
    icon: "Smartphone",
    printGuideline:
      "Sisakan area aman 250 px dari tepi atas & bawah agar tidak tertutup profil/kolom balas.",
    isQuickAction: true,
  },
  {
    name: "Backdrop",
    slug: "backdrop",
    mediaType: "Backdrop Panggung / Aula",
    defaultWidth: 400,
    defaultHeight: 250,
    defaultUnit: "cm",
    defaultOrientation: "landscape",
    defaultRatio: "16:10",
    icon: "Presentation",
    printGuideline:
      "Flexi Korea Matte 340–440 gsm (anti silau lampu panggung), finishing selongsong/lipat.",
    isQuickAction: true,
  },
  {
    name: "Sertifikat",
    slug: "sertifikat",
    mediaType: "Piagam / Sertifikat Resmi",
    defaultWidth: 29.7,
    defaultHeight: 21,
    defaultUnit: "cm",
    defaultOrientation: "landscape",
    defaultRatio: "A4",
    icon: "Award",
    printGuideline:
      "Kertas Linen / Concorde / Art Carton 260 gsm A4 Landscape, sediakan ruang TTD Kepala Sekolah.",
    isQuickAction: true,
  },
  {
    name: "Undangan",
    slug: "undangan",
    mediaType: "Undangan Digital & Cetak",
    defaultWidth: 14.8,
    defaultHeight: 21,
    defaultUnit: "cm",
    defaultOrientation: "portrait",
    defaultRatio: "A5",
    icon: "Mail",
    printGuideline:
      "Ekspor PDF untuk surat resmi & PNG untuk undangan digital grup WhatsApp komite/orang tua.",
    isQuickAction: true,
  },
  {
    name: "Spanduk",
    slug: "spanduk",
    mediaType: "Spanduk Jalan / Gerbang Sekolah",
    defaultWidth: 400,
    defaultHeight: 100,
    defaultUnit: "cm",
    defaultOrientation: "landscape",
    defaultRatio: "4:1",
    icon: "Flag",
    printGuideline:
      "Flexi Outdoor 280 gsm, warna kontras tinggi agar mudah terbaca dari jalan raya Kudus–Colo.",
    isQuickAction: true,
  },
  {
    name: "Presentasi",
    slug: "presentasi",
    mediaType: "Slide Rapat / Pembelajaran",
    defaultWidth: 1920,
    defaultHeight: 1080,
    defaultUnit: "px",
    defaultOrientation: "landscape",
    defaultRatio: "16:9",
    icon: "MonitorPlay",
    printGuideline:
      "Rasio 16:9 widescreen untuk proyektor aula/kelas; ekspor PDF atau PPTX dari Canva.",
    isQuickAction: false,
  },
  {
    name: "Thumbnail",
    slug: "thumbnail",
    mediaType: "Thumbnail YouTube / Website Sekolah",
    defaultWidth: 1280,
    defaultHeight: 720,
    defaultUnit: "px",
    defaultOrientation: "landscape",
    defaultRatio: "16:9",
    icon: "Youtube",
    printGuideline:
      "Ekspor JPG/PNG maksimal 2 MB ukuran 1280×720 px untuk sampul video atau artikel berita.",
    isQuickAction: false,
  },
  {
    name: "X-Banner",
    slug: "x-banner",
    mediaType: "Standing X-Banner Lobi",
    defaultWidth: 60,
    defaultHeight: 160,
    defaultUnit: "cm",
    defaultOrientation: "portrait",
    defaultRatio: "3:8",
    icon: "PanelTop",
    printGuideline: "Bahan Albatros + laminasi doff/glossy 60×160 cm lengkap ring 4 sudut.",
    isQuickAction: false,
  },
  {
    name: "Brosur",
    slug: "brosur",
    mediaType: "Brosur SPMB / Profil Sekolah",
    defaultWidth: 29.7,
    defaultHeight: 21,
    defaultUnit: "cm",
    defaultOrientation: "landscape",
    defaultRatio: "A4 Lipat 3",
    icon: "BookOpenText",
    printGuideline:
      "Art Paper 150 gsm cetak bolak-balik ukuran A4 dengan panduan garis lipat 3 bagian.",
    isQuickAction: false,
  },
];

export const DEFAULT_SCHOOL_BRAND = {
  schoolName: "SMP Negeri 1 Dawe Kudus",
  shortName: "SPENSADA",
  appTitle: "SPENSADA HUB",
  appSubtitle: "Official Design & Publication Center",
  tagline: "Design. Organize. Publish.",
  motto: "PRIMA — Pintar, Religius, Inovatif, Maju, dan Asri",
  address: "Jl. Raya Kudus - Colo, Piji Wetan, Lau, Kec. Dawe, Kab. Kudus, Jawa Tengah",
  websiteUrl: "https://smp1dawekudus.sch.id",
  instagramUrl: "https://www.instagram.com/smp1dawe/",
  instagramHandle: "@smp1dawe",
  officialHashtags: "#SpensadaPrima #SMP1DaweKudus #SpensadaHub",
  headingFont: "Plus Jakarta Sans (Bold / ExtraBold)",
  bodyFont: "Plus Jakarta Sans / Inter (Regular / Medium)",
  captionFont: "Plus Jakarta Sans (Medium, Uppercase Tracking)",
  primaryColorHex: "#0F2942",
  secondaryColorHex: "#1D4ED8",
  accentColorHex: "#D97706",
  logoAssetId: null as string | null,
  faviconAssetId: null as string | null,
  brandRules: [
    "Selalu gunakan logo resmi SMP Negeri 1 Dawe Kudus pada pojok atas atau header utama desain.",
    "Jangan mengubah proporsi, memutar, atau mengganti warna emblem resmi logo sekolah.",
    "Buat salinan (Make a copy) di Canva sebelum mengedit agar template master tidak tertimpa.",
    "Pertahankan kontras teks agar nyaman dibaca di layar HP maupun hasil cetak luar ruang.",
    "Tandai akun Instagram resmi @smp1dawe serta sertakan tagar #SpensadaPrima dan #SMP1DaweKudus untuk publikasi media sosial.",
  ],
};
