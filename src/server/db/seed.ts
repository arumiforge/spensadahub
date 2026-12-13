import {
  DEFAULT_SCHOOL_BRAND,
  OFFICIAL_CATEGORIES,
  OFFICIAL_FORMATS,
  OFFICIAL_THEMES,
} from "../../shared/constants/school";
import { generateId, slugify } from "../../shared/lib/ulid";
import { addDaysWib, getTodayWib, nowIsoUtc } from "../../shared/lib/wib";
import { syncCounterMinimum } from "../services/counters";
import { rebuildSearchFts } from "../services/search";
import type { Database } from "./client";
import {
  academicYears,
  brandAssets,
  categories,
  events,
  eventTasks,
  formats,
  settings,
  templatePackItems,
  templatePacks,
  templates,
  templateVersions,
  themes,
} from "./schema";

interface SeedTemplateInput {
  code: string;
  title: string;
  categorySlug: string;
  subcategoryName: string;
  formatSlug: string;
  themeSlug: string;
  canvaUrl: string;
  description: string;
  tags: string[];
  printSpecs: string;
  captionTemplate: string;
  status: "official" | "recommended" | "seasonal";
  isFeatured: boolean;
  isRecommended: boolean;
  useCount: number;
}

const SAMPLE_TEMPLATES: SeedTemplateInput[] = [
  {
    code: "TPL-DAWE-001",
    title: "Banner Utama MPLS 2026 SMP 1 Dawe",
    categorySlug: "kegiatan-sekolah",
    subcategoryName: "MPLS",
    formatSlug: "banner",
    themeSlug: "youth-orange",
    canvaUrl: "https://www.canva.com/design/DAGdaweMPLS01/view?mode=preview",
    description:
      "Template banner gerbang & aula utama untuk Masa Pengenalan Lingkungan Sekolah (MPLS) siswa baru kelas VII.",
    tags: ["MPLS", "Siswa Baru", "Banner", "2026"],
    printSpecs: "Flexi 340 gsm ukuran 300×100 cm, mata ayam 6 titik atas-bawah, ekspor PDF Print.",
    captionTemplate:
      "Selamat Datang Siswa-Siswi Baru SMP Negeri 1 Dawe Tahun Pelajaran 2026/2027! Mari bertumbuh bersama menjadi generasi PRIMA. #MPLS2026 #SpensadaPrima #SMP1DaweKudus",
    status: "official",
    isFeatured: true,
    isRecommended: true,
    useCount: 42,
  },
  {
    code: "TPL-DAWE-002",
    title: "Instagram Feed Selamat Datang MPLS",
    categorySlug: "kegiatan-sekolah",
    subcategoryName: "MPLS",
    formatSlug: "instagram-feed",
    themeSlug: "youth-orange",
    canvaUrl: "https://www.canva.com/design/DAGdaweMPLS02/view?mode=preview",
    description:
      "Konten IG Feed 4:5 untuk menyapa murid baru dan menginformasikan jadwal hari pertama MPLS.",
    tags: ["MPLS", "Instagram", "Sosial Media", "2026"],
    printSpecs:
      "Digital PNG 1080×1350 px (rasio 4:5) untuk Instagram @smp1dawe. Jangan menggeser posisi logo sekolah di kanan atas.",
    captionTemplate:
      "Halo Generasi Muda SPENSADA! Simak jadwal & perlengkapan MPLS hari ke-1 di slide berikutnya ya. Tag @smp1dawe #MPLSSpensada #SMP1DaweKudus",
    status: "recommended",
    isFeatured: true,
    isRecommended: true,
    useCount: 38,
  },
  {
    code: "TPL-DAWE-003",
    title: "IG Story & Status WA Info MPLS",
    categorySlug: "kegiatan-sekolah",
    subcategoryName: "MPLS",
    formatSlug: "story",
    themeSlug: "sky-blue",
    canvaUrl: "https://www.canva.com/design/DAGdaweMPLS03/view?mode=preview",
    description:
      "Template vertikal 9:16 untuk pengumuman cepat MPLS melalui Instagram Story dan Status WhatsApp wali kelas.",
    tags: ["MPLS", "Story", "WhatsApp", "2026"],
    printSpecs: "Digital PNG 1080×1920 px. Jaga jarak aman teks 250 px atas/bawah.",
    captionTemplate: "Update MPLS SMP 1 Dawe hari ini — pantau terus informasi resmi sekolah!",
    status: "official",
    isFeatured: false,
    isRecommended: true,
    useCount: 27,
  },
  {
    code: "TPL-DAWE-004",
    title: "Spanduk HUT Kemerdekaan RI ke-81",
    categorySlug: "hari-nasional",
    subcategoryName: "HUT Kemerdekaan RI",
    formatSlug: "spanduk",
    themeSlug: "custom-school-theme",
    canvaUrl: "https://www.canva.com/design/DAGdaweHUTRI04/view?mode=preview",
    description:
      "Spanduk resmi peringatan HUT Kemerdekaan RI di lingkungan SMP Negeri 1 Dawe Kudus.",
    tags: ["HUT RI", "17 Agustus", "Spanduk", "Nasional"],
    printSpecs:
      "Flexi Outdoor 280 gsm ukuran 400×100 cm, pasang di pagar depan sekolah Jl. Raya Kudus–Colo.",
    captionTemplate:
      "Dirgahayu Republik Indonesia! SMP Negeri 1 Dawe Kudus siap melaju mencetak generasi tangguh & berprestasi. #HUTRI #SpensadaPrima",
    status: "seasonal",
    isFeatured: true,
    isRecommended: true,
    useCount: 31,
  },
  {
    code: "TPL-DAWE-005",
    title: "Poster Lomba Agustusan Antar Kelas",
    categorySlug: "hari-nasional",
    subcategoryName: "HUT Kemerdekaan RI",
    formatSlug: "poster",
    themeSlug: "custom-school-theme",
    canvaUrl: "https://www.canva.com/design/DAGdaweHUTRI05/view?mode=preview",
    description:
      "Poster pengumuman cabang lomba HUT RI dan ketentuan pendaftaran untuk mading sekolah serta grup kelas.",
    tags: ["HUT RI", "Lomba", "Poster", "OSIS"],
    printSpecs:
      "Cetak Art Carton A3 (29,7×42 cm) untuk mading kelas & ekspor PNG untuk grup WhatsApp.",
    captionTemplate:
      "Siapkan tim terbaik kelasmu! Daftar lomba peringatan 17 Agustus bersama pengurus OSIS SPENSADA. #Lomba17an #OSISSpensada",
    status: "official",
    isFeatured: false,
    isRecommended: false,
    useCount: 19,
  },
  {
    code: "TPL-DAWE-006",
    title: "Broadcast WhatsApp Info Lomba HUT RI",
    categorySlug: "hari-nasional",
    subcategoryName: "HUT Kemerdekaan RI",
    formatSlug: "whatsapp",
    themeSlug: "achievement-gold",
    canvaUrl: "https://www.canva.com/design/DAGdaweHUTRI06/view?mode=preview",
    description:
      "Kartu informasi persegi 1:1 yang ringan dibaca langsung di WhatsApp kelas dan wali murid.",
    tags: ["HUT RI", "WhatsApp", "Broadcast"],
    printSpecs: "Ekspor JPG 1080×1080 px.",
    captionTemplate:
      "Informasi Jadwal Lomba HUT RI SMP 1 Dawe. Mohon kehadiran seluruh siswa tepat waktu pukul 07.00 WIB.",
    status: "official",
    isFeatured: false,
    isRecommended: false,
    useCount: 15,
  },
  {
    code: "TPL-DAWE-007",
    title: "Banner Spensada Pilketos Smart Election",
    categorySlug: "kesiswaan",
    subcategoryName: "Pemilihan & Pelantikan Pengurus",
    formatSlug: "banner",
    themeSlug: "dawe-blue",
    canvaUrl: "https://www.canva.com/design/DAGdawePilketos07/view?mode=preview",
    description:
      "Banner resmi Pemilihan Ketua & Wakil Ketua OSIS berbasis Digital-Voting SMP 1 Dawe.",
    tags: ["Pilketos", "OSIS", "Demokrasi Digital", "Kesiswaan"],
    printSpecs: "Flexi 340 gsm ukuran 300×100 cm untuk area TPS digital sekolah.",
    captionTemplate:
      "Gunakan hak suaramu secara bijak dalam Spensada Pilketos Smart Election! #PilketosSpensada #DemokrasiSekolah",
    status: "official",
    isFeatured: true,
    isRecommended: true,
    useCount: 34,
  },
  {
    code: "TPL-DAWE-008",
    title: "IG Feed Profil Paslon Ketua OSIS",
    categorySlug: "kesiswaan",
    subcategoryName: "OSIS & MPK",
    formatSlug: "instagram-feed",
    themeSlug: "navy-gold",
    canvaUrl: "https://www.canva.com/design/DAGdawePilketos08/view?mode=preview",
    description:
      "Template multi-slide profil visi & misi pasangan calon Ketua OSIS periode 2026/2027.",
    tags: ["OSIS", "Pilketos", "Instagram", "Visi Misi"],
    printSpecs: "Ekspor PNG 1080×1350 px untuk seluruh slide paslon secara seragam.",
    captionTemplate:
      "Kenali visi, misi, dan program unggulan Calon Ketua & Wakil Ketua OSIS SMP Negeri 1 Dawe! #PilketosSpensada",
    status: "recommended",
    isFeatured: false,
    isRecommended: true,
    useCount: 24,
  },
  {
    code: "TPL-DAWE-009",
    title: "Ucapan Hari Guru Nasional — Navy Gold",
    categorySlug: "hari-nasional",
    subcategoryName: "Hari Guru Nasional",
    formatSlug: "instagram-feed",
    themeSlug: "navy-gold",
    canvaUrl: "https://www.canva.com/design/DAGdaweHGN09/view?mode=preview",
    description:
      "Desain formal elegan untuk ucapan Hari Guru Nasional 25 November serta apresiasi dedikasi Bapak/Ibu Guru.",
    tags: ["Hari Guru", "Guru", "25 November", "Formal"],
    printSpecs: "Digital PNG 1080×1350 px; ganti foto di frame tengah dan simpan salinan baru.",
    captionTemplate:
      "Selamat Hari Guru Nasional! Terima kasih Bapak dan Ibu Guru SMP Negeri 1 Dawe atas ilmu, keteladanan, dan pengabdian tanpa batas. #HariGuruNasional #SpensadaPrima",
    status: "official",
    isFeatured: true,
    isRecommended: true,
    useCount: 51,
  },
  {
    code: "TPL-DAWE-010",
    title: "Sertifikat Penghargaan Guru & Siswa Berprestasi",
    categorySlug: "prestasi-kompetisi",
    subcategoryName: "Penghargaan & Ucapan Selamat",
    formatSlug: "sertifikat",
    themeSlug: "achievement-gold",
    canvaUrl: "https://www.canva.com/design/DAGdaweCert10/view?mode=preview",
    description:
      "Piagam resmi A4 Landscape lengkap area nomor surat, logo sekolah, dan tanda tangan Kepala SMP 1 Dawe.",
    tags: ["Sertifikat", "Piagam", "Prestasi", "POPDA", "Guru"],
    printSpecs: "Kertas Linen / Concorde 260 gsm A4 Landscape, ekspor PDF Print resolusi tinggi.",
    captionTemplate: "Piagam Penghargaan Resmi SMP Negeri 1 Dawe Kudus.",
    status: "official",
    isFeatured: true,
    isRecommended: true,
    useCount: 47,
  },
  {
    code: "TPL-DAWE-011",
    title: "Poster Class Meeting & Turnamen Olahraga",
    categorySlug: "olahraga-kesehatan",
    subcategoryName: "Class Meeting",
    formatSlug: "poster",
    themeSlug: "youth-orange",
    canvaUrl: "https://www.canva.com/design/DAGdaweCM11/view?mode=preview",
    description:
      "Poster jadwal dan cabang lomba Class Meeting akhir semester (futsal, voli, e-sport, kebersihan kelas).",
    tags: ["Class Meeting", "Olahraga", "Poster", "Desember"],
    printSpecs: "Poster A3 Art Carton 210 gsm atau PNG untuk mading dan WhatsApp.",
    captionTemplate:
      "Junjung tinggi sportivitas & kekompakan kelas dalam Class Meeting SPENSADA! #ClassMeeting #SpensadaPrima",
    status: "recommended",
    isFeatured: false,
    isRecommended: true,
    useCount: 29,
  },
  {
    code: "TPL-DAWE-012",
    title: "Ucapan Selamat Juara POPDA & Lomba",
    categorySlug: "prestasi-kompetisi",
    subcategoryName: "Prestasi Siswa",
    formatSlug: "instagram-feed",
    themeSlug: "achievement-gold",
    canvaUrl: "https://www.canva.com/design/DAGdawePrestasi12/view?mode=preview",
    description:
      "Template cepat ucapan selamat atas medali/kejuaraan siswa (POPDA, Karate, Atletik, OSN, FLS2N).",
    tags: ["Prestasi", "POPDA", "Juara", "Selamat"],
    printSpecs: "PNG 1080×1350 px untuk feed IG resmi @smp1dawe & website smp1dawekudus.sch.id.",
    captionTemplate:
      "Bangga! Selamat atas prestasi gemilang siswa SMP Negeri 1 Dawe Kudus (@smp1dawe). Terus menginspirasi! #PrestasiSpensada #SpensadaPrima",
    status: "official",
    isFeatured: true,
    isRecommended: true,
    useCount: 56,
  },
  {
    code: "TPL-DAWE-013",
    title: "Backdrop Pelepasan & Kelulusan Kelas IX",
    categorySlug: "kelulusan-perpisahan",
    subcategoryName: "Backdrop & Ucapan Kelulusan",
    formatSlug: "backdrop",
    themeSlug: "navy-gold",
    canvaUrl: "https://www.canva.com/design/DAGdaweLulus13/view?mode=preview",
    description:
      "Backdrop panggung megah untuk acara pelepasan dan pengumuman kelulusan peserta didik kelas IX.",
    tags: ["Kelulusan", "Pelepasan", "Backdrop", "Wisuda"],
    printSpecs: "Flexi Korea Matte 440 gsm ukuran 400×250 cm, finishing selongsong/rangka.",
    captionTemplate:
      "Selamat dan sukses alumni SMP Negeri 1 Dawe! Raih cita-cita setinggi langit. #KelulusanSpensada",
    status: "official",
    isFeatured: false,
    isRecommended: true,
    useCount: 22,
  },
  {
    code: "TPL-DAWE-014",
    title: "Poster Aksi Adiwiyata & Jumat Bersih",
    categorySlug: "sosial-lingkungan",
    subcategoryName: "Adiwiyata & Penghijauan",
    formatSlug: "poster",
    themeSlug: "education-green",
    canvaUrl: "https://www.canva.com/design/DAGdaweAdiwiyata14/view?mode=preview",
    description:
      "Materi edukasi sekolah asri, pemilahan sampah, hemat energi, dan gerakan Jumat Bersih SPENSADA.",
    tags: ["Adiwiyata", "Lingkungan", "Asri", "PRIMA"],
    printSpecs: "Poster A3 laminasi doff untuk sudut kelas dan taman sekolah.",
    captionTemplate:
      "Jaga kebersihan, rawat penghijauan — wujudkan SMP 1 Dawe yang Asri & Nyaman! #AdiwiyataSpensada #PRIMA",
    status: "official",
    isFeatured: false,
    isRecommended: false,
    useCount: 18,
  },
  {
    code: "TPL-DAWE-015",
    title: "Slide Presentasi Rapat Dinas & Kokurikuler",
    categorySlug: "akademik-pembelajaran",
    subcategoryName: "Proyek Pembelajaran",
    formatSlug: "presentasi",
    themeSlug: "dawe-blue",
    canvaUrl: "https://www.canva.com/design/DAGdaweSlide15/view?mode=preview",
    description:
      "Template slide presentasi resmi guru untuk rapat dewan guru, sosialisasi wali murid, dan materi ajar.",
    tags: ["Presentasi", "Rapat", "Akademik", "Slide"],
    printSpecs: "Ekspor PDF atau PPTX rasio 16:9 widescreen.",
    captionTemplate: "Materi Paparan Resmi SMP Negeri 1 Dawe Kudus.",
    status: "official",
    isFeatured: false,
    isRecommended: true,
    useCount: 33,
  },
  {
    code: "TPL-DAWE-016",
    title: "Undangan Rapat Wali Murid & Penerimaan Rapor",
    categorySlug: "orang-tua-komite",
    subcategoryName: "Penerimaan Rapor & Undangan",
    formatSlug: "undangan",
    themeSlug: "soft-pastel",
    canvaUrl: "https://www.canva.com/design/DAGdaweUndangan16/view?mode=preview",
    description:
      "Undangan digital & cetak rapi untuk mengundang orang tua/wali siswa dan pengurus komite sekolah.",
    tags: ["Undangan", "Wali Murid", "Rapor", "Komite"],
    printSpecs: "Cetak HVS/Art Paper A5 atau ekspor PNG untuk broadcast grup kelas.",
    captionTemplate:
      "Yth. Bapak/Ibu Orang Tua/Wali Murid SMP Negeri 1 Dawe, mohon kehadiran sesuai jadwal terlampir.",
    status: "official",
    isFeatured: false,
    isRecommended: false,
    useCount: 21,
  },
];

export async function seedInitialSchoolData(
  db: Database,
  d1: D1Database,
  adminUserId?: string | null,
): Promise<void> {
  const now = nowIsoUtc();
  const todayWib = getTodayWib();

  // 1. Settings (Brand & School config)
  await db
    .insert(settings)
    .values({
      key: "school_brand",
      valueJson: JSON.stringify(DEFAULT_SCHOOL_BRAND),
      updatedAt: now,
    })
    .onConflictDoNothing();

  // 2. Academic Year 2026/2027
  const existingYear = await db.query.academicYears.findFirst({
    where: (t, { eq }) => eq(t.name, "2026/2027"),
  });
  const academicYearId = existingYear?.id ?? generateId();
  if (!existingYear) {
    await db.insert(academicYears).values({
      id: academicYearId,
      name: "2026/2027",
      startDate: "2026-07-01",
      endDate: "2027-06-30",
      isActive: true,
      createdAt: now,
    });
  }

  // 3. Categories & Subcategories (15 main + children)
  const categoryIdBySlug = new Map<string, string>();
  const subcategoryIdByKey = new Map<string, string>();

  const existingCats = await db.select().from(categories);
  for (const cat of existingCats) {
    categoryIdBySlug.set(cat.slug, cat.id);
    if (cat.parentId) {
      subcategoryIdByKey.set(`${cat.parentId}::${cat.name.toLowerCase()}`, cat.id);
    }
  }

  for (let i = 0; i < OFFICIAL_CATEGORIES.length; i++) {
    const cat = OFFICIAL_CATEGORIES[i]!;
    let parentId = categoryIdBySlug.get(cat.slug);
    if (!parentId) {
      parentId = generateId();
      await db.insert(categories).values({
        id: parentId,
        parentId: null,
        codeNum: cat.codeNum,
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        icon: cat.icon,
        sortOrder: i + 1,
        isActive: true,
      });
      categoryIdBySlug.set(cat.slug, parentId);
    }

    for (let j = 0; j < cat.subcategories.length; j++) {
      const subName = cat.subcategories[j]!;
      const subSlug = `${cat.slug}-${slugify(subName)}`;
      const mapKey = `${parentId}::${subName.toLowerCase()}`;
      if (!subcategoryIdByKey.has(mapKey) && !categoryIdBySlug.has(subSlug)) {
        const subId = generateId();
        await db.insert(categories).values({
          id: subId,
          parentId,
          codeNum: `${cat.codeNum}.${j + 1}`,
          name: subName,
          slug: subSlug,
          description: "",
          icon: cat.icon,
          sortOrder: j + 1,
          isActive: true,
        });
        subcategoryIdByKey.set(mapKey, subId);
        categoryIdBySlug.set(subSlug, subId);
      }
    }
  }

  // 4. 10 Official Color Themes
  const themeIdBySlug = new Map<string, string>();
  const existingThemes = await db.select().from(themes);
  for (const th of existingThemes) {
    themeIdBySlug.set(th.slug, th.id);
  }
  for (let i = 0; i < OFFICIAL_THEMES.length; i++) {
    const th = OFFICIAL_THEMES[i]!;
    if (!themeIdBySlug.has(th.slug)) {
      const id = generateId();
      await db.insert(themes).values({
        id,
        name: th.name,
        slug: th.slug,
        primaryHex: th.primaryHex,
        secondaryHex: th.secondaryHex,
        accentHex: th.accentHex,
        bgSoftHex: th.bgSoftHex,
        usageHint: th.usageHint,
        sortOrder: i + 1,
        isActive: true,
      });
      themeIdBySlug.set(th.slug, id);
    }
  }

  // 5. 14 Official Format Presets
  const formatBySlug = new Map<string, (typeof OFFICIAL_FORMATS)[number] & { id: string }>();
  const existingFormats = await db.select().from(formats);
  const existingFormatMap = new Map(existingFormats.map((f) => [f.slug, f]));
  for (let i = 0; i < OFFICIAL_FORMATS.length; i++) {
    const fmt = OFFICIAL_FORMATS[i]!;
    const existing = existingFormatMap.get(fmt.slug);
    if (existing) {
      formatBySlug.set(fmt.slug, { ...fmt, id: existing.id });
    } else {
      const id = generateId();
      await db.insert(formats).values({
        id,
        name: fmt.name,
        slug: fmt.slug,
        mediaType: fmt.mediaType,
        defaultWidth: fmt.defaultWidth,
        defaultHeight: fmt.defaultHeight,
        defaultUnit: fmt.defaultUnit,
        defaultOrientation: fmt.defaultOrientation,
        defaultRatio: fmt.defaultRatio,
        icon: fmt.icon,
        printGuideline: fmt.printGuideline,
        isQuickAction: fmt.isQuickAction,
        sortOrder: i + 1,
      });
      formatBySlug.set(fmt.slug, { ...fmt, id });
    }
  }

  // 6. Default Brand Kit Guideline Entries (downloadable SVGs served safely from worker)
  const existingBrandAssets = await db.select().from(brandAssets);
  if (existingBrandAssets.length === 0) {
    await db.insert(brandAssets).values([
      {
        id: generateId(),
        category: "logo",
        title: "Logo Horizontal SPENSADA HUB",
        description:
          "Logo resmi horizontal untuk kop banner, header presentasi, dan publikasi digital.",
        assetId: null,
        externalFontUrl: "/api/assets/brand-default/logo",
        downloadable: true,
        sortOrder: 1,
        createdAt: now,
      },
      {
        id: generateId(),
        category: "logo",
        title: "Emblem Perisai SMP 1 Dawe (PRIMA)",
        description:
          "Emblem resmi perisai warna Navy & Emas untuk watermark poster, sertifikat, dan spanduk.",
        assetId: null,
        externalFontUrl: "/api/assets/brand-default/crest",
        downloadable: true,
        sortOrder: 2,
        createdAt: now,
      },
      {
        id: generateId(),
        category: "graphic_element",
        title: "Pattern Geometris Akademik SPENSADA",
        description:
          "Elemen latar transparan bernuansa akademik untuk memperkaya layout poster dan flyer.",
        assetId: null,
        externalFontUrl: "/api/assets/brand-default/pattern",
        downloadable: true,
        sortOrder: 3,
        createdAt: now,
      },
    ]);
  }

  // 7. 16 Realistic Official Templates (only seed if templates table is empty)
  const existingTemplates = await db.select().from(templates);
  const templateIdByCode = new Map(existingTemplates.map((t) => [t.code, t.id]));

  if (existingTemplates.length === 0) {
    for (const tpl of SAMPLE_TEMPLATES) {
      const catId = categoryIdBySlug.get(tpl.categorySlug);
      const subId = catId
        ? subcategoryIdByKey.get(`${catId}::${tpl.subcategoryName.toLowerCase()}`)
        : null;
      const fmt = formatBySlug.get(tpl.formatSlug);
      const themeId = themeIdBySlug.get(tpl.themeSlug);
      if (!catId || !fmt || !themeId) continue;

      const tplId = generateId();
      await db.insert(templates).values({
        id: tplId,
        code: tpl.code,
        title: tpl.title,
        slug: slugify(`${tpl.code}-${tpl.title}`),
        categoryId: catId,
        subcategoryId: subId ?? null,
        formatId: fmt.id,
        themeId,
        width: fmt.defaultWidth,
        height: fmt.defaultHeight,
        unit: fmt.defaultUnit,
        orientation: fmt.defaultOrientation,
        ratio: fmt.defaultRatio,
        mediaLabel: fmt.mediaType,
        canvaUrl: tpl.canvaUrl,
        canvaLinkType: "template",
        coverAssetId: null,
        coverFallbackSvgKey: tpl.code,
        description: tpl.description,
        tagsJson: JSON.stringify(tpl.tags),
        printSpecs: tpl.printSpecs,
        captionTemplate: tpl.captionTemplate,
        status: tpl.status,
        isFeatured: tpl.isFeatured,
        isRecommended: tpl.isRecommended,
        currentVersion: 1,
        useCount: tpl.useCount,
        createdBy: adminUserId ?? null,
        createdAt: now,
        updatedAt: now,
      });

      await db.insert(templateVersions).values({
        id: generateId(),
        templateId: tplId,
        versionNumber: 1,
        versionLabel: "v1.0 — TA 2026/2027",
        canvaUrl: tpl.canvaUrl,
        coverAssetId: null,
        changelog: "Rilis perdana template resmi SMP Negeri 1 Dawe Kudus.",
        createdBy: adminUserId ?? null,
        createdAt: now,
      });

      templateIdByCode.set(tpl.code, tplId);
    }
    await syncCounterMinimum(db, "TPL-DAWE", SAMPLE_TEMPLATES.length);
  }

  // 8. 4 Template Packs
  const existingPacks = await db.select().from(templatePacks);
  const packIdByCode = new Map(existingPacks.map((p) => [p.code, p.id]));

  if (existingPacks.length === 0) {
    const packDefinitions = [
      {
        code: "PCK-DAWE-001",
        title: "Paket Publikasi MPLS 2026",
        description:
          "Paket lengkap penyambutan peserta didik baru: Banner gerbang, Instagram Feed, dan IG/WA Story.",
        categorySlug: "kegiatan-sekolah",
        themeSlug: "youth-orange",
        isFeatured: true,
        items: [
          { tplCode: "TPL-DAWE-001", label: "Banner Utama Gerbang & Aula" },
          { tplCode: "TPL-DAWE-002", label: "Instagram Feed Penyambutan" },
          { tplCode: "TPL-DAWE-003", label: "IG Story / Status WA Harian" },
        ],
      },
      {
        code: "PCK-DAWE-002",
        title: "Paket HUT Kemerdekaan RI ke-81",
        description:
          "Paket desain peringatan 17 Agustus: Spanduk depan sekolah, Poster lomba mading, dan WhatsApp Broadcast.",
        categorySlug: "hari-nasional",
        themeSlug: "custom-school-theme",
        isFeatured: true,
        items: [
          { tplCode: "TPL-DAWE-004", label: "Spanduk Jalan Sekolah" },
          { tplCode: "TPL-DAWE-005", label: "Poster Jadwal Lomba" },
          { tplCode: "TPL-DAWE-006", label: "Broadcast WhatsApp Kelas" },
        ],
      },
      {
        code: "PCK-DAWE-003",
        title: "Paket Spensada Pilketos Smart Election",
        description: "Kebutuhan visual demokrasi digital pemilihan pengurus OSIS 2026/2027.",
        categorySlug: "kesiswaan",
        themeSlug: "dawe-blue",
        isFeatured: true,
        items: [
          { tplCode: "TPL-DAWE-007", label: "Banner Area Digital-Voting" },
          { tplCode: "TPL-DAWE-008", label: "Instagram Feed Profil Paslon" },
          { tplCode: "TPL-DAWE-010", label: "Sertifikat Panitia & Pengurus OSIS" },
        ],
      },
      {
        code: "PCK-DAWE-004",
        title: "Paket Class Meeting & Prestasi Semester 1",
        description: "Poster turnamen antar kelas dan piagam penghargaan pemenang.",
        categorySlug: "olahraga-kesehatan",
        themeSlug: "youth-orange",
        isFeatured: false,
        items: [
          { tplCode: "TPL-DAWE-011", label: "Poster Jadwal Class Meeting" },
          { tplCode: "TPL-DAWE-012", label: "IG Feed Ucapan Juara Kelas" },
          { tplCode: "TPL-DAWE-010", label: "Sertifikat Juara Lomba" },
        ],
      },
    ];

    for (const p of packDefinitions) {
      const catId = categoryIdBySlug.get(p.categorySlug);
      const themeId = themeIdBySlug.get(p.themeSlug);
      if (!catId || !themeId) continue;

      const packId = generateId();
      await db.insert(templatePacks).values({
        id: packId,
        code: p.code,
        title: p.title,
        slug: slugify(`${p.code}-${p.title}`),
        description: p.description,
        categoryId: catId,
        themeId,
        academicYearId,
        isFeatured: p.isFeatured,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });

      for (let idx = 0; idx < p.items.length; idx++) {
        const item = p.items[idx]!;
        const tplId = templateIdByCode.get(item.tplCode);
        if (!tplId) continue;
        await db.insert(templatePackItems).values({
          id: generateId(),
          packId,
          templateId: tplId,
          itemLabel: item.label,
          sortOrder: idx + 1,
        });
      }
      packIdByCode.set(p.code, packId);
    }
    await syncCounterMinimum(db, "PCK-DAWE", packDefinitions.length);
  }

  // 9. 12-Month Academic Calendar 2026/2027 (Juli 2026 - Juni 2027) + Sample Design Checklists
  const existingEvents = await db.select().from(events);
  if (existingEvents.length === 0) {
    const calendarSeeds = [
      {
        code: "EVT-2627-001",
        title: "MPLS & Pengenalan Ekstrakurikuler 2026",
        categorySlug: "kegiatan-sekolah",
        packCode: "PCK-DAWE-001",
        startDate: "2026-07-13",
        endDate: "2026-07-16",
        location: "Lapangan & Aula SMP Negeri 1 Dawe",
        priority: "urgent" as const,
        description:
          "Masa Pengenalan Lingkungan Sekolah bagi peserta didik baru kelas VII TA 2026/2027.",
        tasks: [
          {
            title: "Banner Utama Gerbang & Aula MPLS",
            formatSlug: "banner",
            tplCode: "TPL-DAWE-001",
            deadlineDate: "2026-07-10",
            status: "done" as const,
          },
          {
            title: "Instagram Feed Penyambutan Siswa Baru",
            formatSlug: "instagram-feed",
            tplCode: "TPL-DAWE-002",
            deadlineDate: "2026-07-11",
            status: "done" as const,
          },
          {
            title: "IG & WA Story Jadwal Harian MPLS",
            formatSlug: "story",
            tplCode: "TPL-DAWE-003",
            deadlineDate: "2026-07-12",
            status: "done" as const,
          },
        ],
      },
      {
        code: "EVT-2627-002",
        title: "Peringatan HUT Kemerdekaan RI ke-81",
        categorySlug: "hari-nasional",
        packCode: "PCK-DAWE-002",
        startDate: "2026-08-14",
        endDate: "2026-08-17",
        location: "Halaman Utama SMP 1 Dawe",
        priority: "important" as const,
        description: "Upacara bendera dan rangkaian lomba kemerdekaan antar kelas.",
        tasks: [
          {
            title: "Spanduk HUT RI ke-81 Gerbang Depan",
            formatSlug: "spanduk",
            tplCode: "TPL-DAWE-004",
            deadlineDate: "2026-08-10",
            status: "done" as const,
          },
          {
            title: "Poster Cabang Lomba Kemerdekaan",
            formatSlug: "poster",
            tplCode: "TPL-DAWE-005",
            deadlineDate: "2026-08-12",
            status: "done" as const,
          },
        ],
      },
      {
        code: "EVT-2627-003",
        title: "Rapat Komite & Sosialisasi Kurikulum Wali Murid",
        categorySlug: "orang-tua-komite",
        packCode: null,
        startDate: "2026-09-12",
        endDate: "2026-09-12",
        location: "Aula SMP Negeri 1 Dawe",
        priority: "normal" as const,
        description: "Pertemuan wali murid kelas VII–IX bersama komite sekolah dan tim kurikulum.",
        tasks: [
          {
            title: "Undangan Digital & Cetak Wali Murid",
            formatSlug: "undangan",
            tplCode: "TPL-DAWE-016",
            deadlineDate: "2026-09-09",
            status: "done" as const,
          },
          {
            title: "Slide Paparan Program Sekolah",
            formatSlug: "presentasi",
            tplCode: "TPL-DAWE-015",
            deadlineDate: "2026-09-11",
            status: "done" as const,
          },
        ],
      },
      {
        code: "EVT-2627-004",
        title: "Spensada Pilketos Smart Election & Hari Batik",
        categorySlug: "kesiswaan",
        packCode: "PCK-DAWE-003",
        startDate: "2026-10-24",
        endDate: "2026-10-28",
        location: "TPS Digital & Ruang Lab Informatika",
        priority: "important" as const,
        description:
          "Pemilihan Ketua OSIS periode 2026/2027 berbasis digital-voting serta peringatan Hari Sumpah Pemuda & Hari Batik.",
        tasks: [
          {
            title: "Banner Utama Pilketos Smart Election",
            formatSlug: "banner",
            tplCode: "TPL-DAWE-007",
            deadlineDate: "2026-10-20",
            status: "done" as const,
          },
          {
            title: "Carousel IG Profil Paslon OSIS",
            formatSlug: "instagram-feed",
            tplCode: "TPL-DAWE-008",
            deadlineDate: "2026-10-21",
            status: "done" as const,
          },
        ],
      },
      {
        code: "EVT-2627-005",
        title: "Peringatan Hari Pahlawan & Hari Guru Nasional",
        categorySlug: "hari-nasional",
        packCode: null,
        startDate: "2026-11-25",
        endDate: "2026-11-25",
        location: "Lapangan Upacara SMP 1 Dawe",
        priority: "important" as const,
        description: "Upacara Hari Guru Nasional dan penyerahan penghargaan guru inspiratif.",
        tasks: [
          {
            title: "Feed IG Ucapan Hari Guru Nasional",
            formatSlug: "instagram-feed",
            tplCode: "TPL-DAWE-009",
            deadlineDate: "2026-11-23",
            status: "done" as const,
          },
          {
            title: "Sertifikat Penghargaan Guru Inspiratif",
            formatSlug: "sertifikat",
            tplCode: "TPL-DAWE-010",
            deadlineDate: "2026-11-24",
            status: "done" as const,
          },
        ],
      },
      {
        code: "EVT-2627-006",
        title: "Class Meeting Semester 1 & Pembagian Rapor",
        categorySlug: "olahraga-kesehatan",
        packCode: "PCK-DAWE-004",
        startDate: addDaysWib(todayWib, 4),
        endDate: addDaysWib(todayWib, 8),
        location: "Lapangan Olahraga & Ruang Kelas",
        priority: "important" as const,
        description:
          "Lomba olahraga dan kreativitas antar kelas setelah SAS Semester 1 serta pembagian rapor.",
        tasks: [
          {
            title: "Poster Jadwal Pertandingan Class Meeting",
            formatSlug: "poster",
            tplCode: "TPL-DAWE-011",
            deadlineDate: addDaysWib(todayWib, 1),
            status: "in_review" as const,
          },
          {
            title: "Undangan Penerimaan Rapor Semester 1",
            formatSlug: "undangan",
            tplCode: "TPL-DAWE-016",
            deadlineDate: addDaysWib(todayWib, 3),
            status: "in_progress" as const,
          },
          {
            title: "Sertifikat Juara Class Meeting",
            formatSlug: "sertifikat",
            tplCode: "TPL-DAWE-010",
            deadlineDate: addDaysWib(todayWib, 7),
            status: "todo" as const,
          },
          {
            title: "Broadcast WhatsApp Rekap Skor Harian",
            formatSlug: "whatsapp",
            tplCode: "TPL-DAWE-006",
            deadlineDate: addDaysWib(todayWib, -2),
            status: "in_progress" as const,
          },
        ],
      },
      {
        code: "EVT-2627-007",
        title: "Pembukaan Semester 2 & Aksi Adiwiyata",
        categorySlug: "sosial-lingkungan",
        packCode: null,
        startDate: "2027-01-05",
        endDate: "2027-01-10",
        location: "Lingkungan SMP 1 Dawe",
        priority: "normal" as const,
        description:
          "Gerakan Jumat Bersih, penanaman pohon, dan penataan taman kelas program Adiwiyata.",
        tasks: [
          {
            title: "Poster Edukasi Adiwiyata & Pilah Sampah",
            formatSlug: "poster",
            tplCode: "TPL-DAWE-014",
            deadlineDate: "2027-01-03",
            status: "todo" as const,
          },
        ],
      },
      {
        code: "EVT-2627-008",
        title: "LDKS & Pembinaan Prestasi Olimpiade",
        categorySlug: "kesiswaan",
        packCode: null,
        startDate: "2027-02-12",
        endDate: "2027-02-14",
        location: "SMP 1 Dawe & Area Pegunungan Muria",
        priority: "normal" as const,
        description: "Latihan Dasar Kepemimpinan Siswa serta publikasi pembinaan OSN dan FLS2N.",
        tasks: [
          {
            title: "Ucapan Selamat Finalis Olimpiade",
            formatSlug: "instagram-feed",
            tplCode: "TPL-DAWE-012",
            deadlineDate: "2027-02-10",
            status: "todo" as const,
          },
        ],
      },
      {
        code: "EVT-2627-009",
        title: "Pesantren Kilat Ramadan & Santunan Sosial",
        categorySlug: "keagamaan",
        packCode: null,
        startDate: "2027-03-08",
        endDate: "2027-03-12",
        location: "Masjid & Aula SMP 1 Dawe",
        priority: "important" as const,
        description:
          "Kegiatan amaliah Ramadan, kajian keislaman, dan bakti sosial keluarga besar Spensada.",
        tasks: [
          {
            title: "Banner Pesantren Kilat Ramadan",
            formatSlug: "banner",
            tplCode: "TPL-DAWE-001",
            deadlineDate: "2027-03-04",
            status: "todo" as const,
          },
        ],
      },
      {
        code: "EVT-2627-010",
        title: "Gelar Karya Kokurikuler, Karawitan & Hari Kartini",
        categorySlug: "seni-budaya",
        packCode: null,
        startDate: "2027-04-21",
        endDate: "2027-04-23",
        location: "Halaman & Pendopo Sekolah",
        priority: "important" as const,
        description:
          "Pameran karya siswa kelas VII–IX, pentas karawitan, batik, dan peringatan Hari Kartini.",
        tasks: [
          {
            title: "Backdrop Panggung Gelar Karya Spensada",
            formatSlug: "backdrop",
            tplCode: "TPL-DAWE-013",
            deadlineDate: "2027-04-17",
            status: "todo" as const,
          },
        ],
      },
      {
        code: "EVT-2627-011",
        title: "Kontingen POPDA Kudus & Pelepasan Kelas IX",
        categorySlug: "kelulusan-perpisahan",
        packCode: null,
        startDate: "2027-05-20",
        endDate: "2027-05-29",
        location: "GOR Kudus & Aula SMP 1 Dawe",
        priority: "urgent" as const,
        description:
          "Dukungan atlet POPDA Kudus serta seremonial pelepasan peserta didik kelas IX.",
        tasks: [
          {
            title: "Backdrop Pelepasan Kelas IX",
            formatSlug: "backdrop",
            tplCode: "TPL-DAWE-013",
            deadlineDate: "2027-05-24",
            status: "todo" as const,
          },
          {
            title: "Feed IG Apresiasi Atlet POPDA",
            formatSlug: "instagram-feed",
            tplCode: "TPL-DAWE-012",
            deadlineDate: "2027-05-18",
            status: "todo" as const,
          },
        ],
      },
      {
        code: "EVT-2627-012",
        title: "Pengumuman Kelulusan, Rapor Akhir & Persiapan SPMB",
        categorySlug: "akademik-pembelajaran",
        packCode: null,
        startDate: "2027-06-15",
        endDate: "2027-06-21",
        location: "SMP Negeri 1 Dawe Kudus",
        priority: "important" as const,
        description:
          "Pengumuman resmi kelulusan, penerimaan rapor kenaikan kelas, dan materi publikasi tahun ajaran baru.",
        tasks: [
          {
            title: "Slide Evaluasi Akhir Tahun Ajaran",
            formatSlug: "presentasi",
            tplCode: "TPL-DAWE-015",
            deadlineDate: "2027-06-12",
            status: "todo" as const,
          },
        ],
      },
    ];

    for (const ev of calendarSeeds) {
      const catId = categoryIdBySlug.get(ev.categorySlug);
      if (!catId) continue;
      const evId = generateId();
      await db.insert(events).values({
        id: evId,
        code: ev.code,
        academicYearId,
        categoryId: catId,
        packId: ev.packCode ? (packIdByCode.get(ev.packCode) ?? null) : null,
        title: ev.title,
        slug: slugify(`${ev.code}-${ev.title}`),
        description: ev.description,
        location: ev.location,
        startDate: ev.startDate,
        endDate: ev.endDate,
        priority: ev.priority,
        picUserId: adminUserId ?? null,
        isArchived: false,
        createdBy: adminUserId ?? null,
        createdAt: now,
        updatedAt: now,
      });

      for (let tIdx = 0; tIdx < ev.tasks.length; tIdx++) {
        const t = ev.tasks[tIdx]!;
        const fmt = formatBySlug.get(t.formatSlug);
        const tplId = templateIdByCode.get(t.tplCode) ?? null;
        await db.insert(eventTasks).values({
          id: generateId(),
          eventId: evId,
          title: t.title,
          formatId: fmt?.id ?? null,
          templateId: tplId,
          picUserId: adminUserId ?? null,
          deadlineDate: t.deadlineDate,
          status: t.status,
          notes:
            "Gunakan template resmi sekolah dan periksa ejaan nama kegiatan sebelum cetak/tayang.",
          submissionCanvaUrl:
            t.status === "done" || t.status === "in_review"
              ? "https://www.canva.com/design/DAGdaweResult/edit"
              : null,
          reviewNotes:
            t.status === "done" ? "Desain rapi, logo dan ukuran sesuai standar sekolah." : null,
          reviewedBy: t.status === "done" ? (adminUserId ?? null) : null,
          completedAt: t.status === "done" ? now : null,
          publishedUrl:
            t.status === "done"
              ? t.formatSlug === "instagram-feed" || t.formatSlug === "story"
                ? "https://www.instagram.com/smp1dawe/"
                : "https://smp1dawekudus.sch.id/"
              : null,
          printStatusNotes: t.status === "done" ? "Terpublikasi & terdokumentasi" : null,
          sortOrder: tIdx + 1,
          createdAt: now,
          updatedAt: now,
        });
      }
    }
    await syncCounterMinimum(db, "EVT-2627", calendarSeeds.length);
  }

  await syncCounterMinimum(db, "REQ-DAWE", 0);
  await rebuildSearchFts(d1);
}
