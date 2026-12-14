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
    title: "Main Welcome Banner — Student Orientation (MPLS) 2026",
    categorySlug: "school-events",
    subcategoryName: "Student Orientation (MPLS)",
    formatSlug: "banner",
    themeSlug: "youth-orange",
    canvaUrl: "https://www.canva.com/design/DAGdaweMPLS01/view?mode=preview",
    description:
      "Main gate and school hall banner template for Student Orientation (MPLS) welcoming incoming Grade 7 students.",
    tags: ["MPLS", "New Students", "Banner", "2026"],
    printSpecs: "Flexi 340 gsm vinyl 300×100 cm, 6 grommets top/bottom, export as PDF Print.",
    captionTemplate:
      "Welcome New Students of SMP Negeri 1 Dawe Academic Year 2026/2027! Let us grow together into a PRIMA generation. #MPLS2026 #SpensadaPrima #SMP1DaweKudus",
    status: "official",
    isFeatured: true,
    isRecommended: true,
    useCount: 42,
  },
  {
    code: "TPL-DAWE-002",
    title: "Instagram Feed — Welcome to MPLS 2026",
    categorySlug: "school-events",
    subcategoryName: "Student Orientation (MPLS)",
    formatSlug: "instagram-feed",
    themeSlug: "youth-orange",
    canvaUrl: "https://www.canva.com/design/DAGdaweMPLS02/view?mode=preview",
    description:
      "4:5 Instagram Feed template for welcoming new students and sharing the Day 1 MPLS orientation schedule.",
    tags: ["MPLS", "Instagram", "Social Media", "2026"],
    printSpecs:
      "Digital PNG 1080×1350 px (4:5 ratio) for official Instagram @smp1dawe. Keep the school emblem pinned in the top-right corner.",
    captionTemplate:
      "Hello Future Leaders of SPENSADA! Check out the Day 1 MPLS schedule and essentials on the next slides. Tag @smp1dawe #MPLSSpensada #SMP1DaweKudus",
    status: "recommended",
    isFeatured: true,
    isRecommended: true,
    useCount: 38,
  },
  {
    code: "TPL-DAWE-003",
    title: "IG Story & WA Status — MPLS Daily Briefing",
    categorySlug: "school-events",
    subcategoryName: "Student Orientation (MPLS)",
    formatSlug: "story",
    themeSlug: "sky-blue",
    canvaUrl: "https://www.canva.com/design/DAGdaweMPLS03/view?mode=preview",
    description:
      "Vertical 9:16 template for quick MPLS daily announcements on Instagram Story and homeroom WhatsApp Status.",
    tags: ["MPLS", "Story", "WhatsApp", "2026"],
    printSpecs: "Digital PNG 1080×1920 px. Keep a 250 px top and bottom safe margin for text.",
    captionTemplate: "Today's MPLS update from SMP 1 Dawe — stay tuned for official school news!",
    status: "official",
    isFeatured: false,
    isRecommended: true,
    useCount: 27,
  },
  {
    code: "TPL-DAWE-004",
    title: "Street Banner — 81st Indonesian Independence Day",
    categorySlug: "national-days",
    subcategoryName: "Indonesian Independence Day",
    formatSlug: "street-banner",
    themeSlug: "custom-school-theme",
    canvaUrl: "https://www.canva.com/design/DAGdaweHUTRI04/view?mode=preview",
    description:
      "Official roadside and front-gate banner commemorating Indonesian Independence Day at SMP Negeri 1 Dawe Kudus.",
    tags: ["Independence Day", "August 17", "Street Banner", "National"],
    printSpecs:
      "Outdoor Flexi 280 gsm 400×100 cm, mounted on the school front fence along Jl. Raya Kudus–Colo.",
    captionTemplate:
      "Happy 81st Independence Day, Republic of Indonesia! SMP Negeri 1 Dawe Kudus moves forward nurturing resilient achievers. #HUTRI #SpensadaPrima",
    status: "seasonal",
    isFeatured: true,
    isRecommended: true,
    useCount: 31,
  },
  {
    code: "TPL-DAWE-005",
    title: "Poster — Independence Day Inter-Class Competitions",
    categorySlug: "national-days",
    subcategoryName: "Indonesian Independence Day",
    formatSlug: "poster",
    themeSlug: "custom-school-theme",
    canvaUrl: "https://www.canva.com/design/DAGdaweHUTRI05/view?mode=preview",
    description:
      "Event poster detailing Independence Day competition categories and registration rules for bulletin boards and class chats.",
    tags: ["Independence Day", "Competitions", "Poster", "OSIS"],
    printSpecs:
      "Print on Art Carton A3 (29.7×42 cm) for classroom bulletin boards & export PNG for WhatsApp groups.",
    captionTemplate:
      "Rally your class team! Sign up for the August 17 celebration games with the SPENSADA Student Council. #Lomba17an #OSISSpensada",
    status: "official",
    isFeatured: false,
    isRecommended: false,
    useCount: 19,
  },
  {
    code: "TPL-DAWE-006",
    title: "WhatsApp Card — Independence Day Schedule Broadcast",
    categorySlug: "national-days",
    subcategoryName: "Indonesian Independence Day",
    formatSlug: "whatsapp",
    themeSlug: "achievement-gold",
    canvaUrl: "https://www.canva.com/design/DAGdaweHUTRI06/view?mode=preview",
    description:
      "Square 1:1 information card optimized for crisp readability in class and parent WhatsApp broadcasts.",
    tags: ["Independence Day", "WhatsApp", "Broadcast"],
    printSpecs: "Export as 1080×1080 px JPG.",
    captionTemplate:
      "SMP 1 Dawe Independence Day Competition Schedule. All students are expected to arrive by 07:00 WIB.",
    status: "official",
    isFeatured: false,
    isRecommended: false,
    useCount: 15,
  },
  {
    code: "TPL-DAWE-007",
    title: "Banner — Spensada Pilketos Smart Election",
    categorySlug: "student-affairs",
    subcategoryName: "Council Election & Inauguration",
    formatSlug: "banner",
    themeSlug: "dawe-blue",
    canvaUrl: "https://www.canva.com/design/DAGdawePilketos07/view?mode=preview",
    description:
      "Official banner for the Digital-Voting Student Council (OSIS) Presidential Election at SMP Negeri 1 Dawe.",
    tags: ["Pilketos", "OSIS", "Digital Voting", "Student Affairs"],
    printSpecs: "Flexi 340 gsm vinyl 300×100 cm for the school digital polling area.",
    captionTemplate:
      "Cast your vote wisely in the Spensada Pilketos Smart Election! #PilketosSpensada #SchoolDemocracy",
    status: "official",
    isFeatured: true,
    isRecommended: true,
    useCount: 34,
  },
  {
    code: "TPL-DAWE-008",
    title: "IG Feed — Student Council Candidate Profiles",
    categorySlug: "student-affairs",
    subcategoryName: "Student Council (OSIS & MPK)",
    formatSlug: "instagram-feed",
    themeSlug: "navy-gold",
    canvaUrl: "https://www.canva.com/design/DAGdawePilketos08/view?mode=preview",
    description:
      "Multi-slide carousel template showcasing the vision, mission, and key programs of the 2026/2027 OSIS candidates.",
    tags: ["OSIS", "Pilketos", "Instagram", "Candidate Profiles"],
    printSpecs: "Export PNG at 1080×1350 px across all candidate carousel slides for consistency.",
    captionTemplate:
      "Meet the vision, mission, and flagship programs of SMP Negeri 1 Dawe's Student Council Candidates! #PilketosSpensada",
    status: "recommended",
    isFeatured: false,
    isRecommended: true,
    useCount: 24,
  },
  {
    code: "TPL-DAWE-009",
    title: "National Teachers' Day Tribute — Navy Gold",
    categorySlug: "national-days",
    subcategoryName: "National Teachers' Day",
    formatSlug: "instagram-feed",
    themeSlug: "navy-gold",
    canvaUrl: "https://www.canva.com/design/DAGdaweHGN09/view?mode=preview",
    description:
      "Formal Navy Gold graphic celebrating National Teachers' Day (November 25) and honoring dedicated faculty members.",
    tags: ["Teachers Day", "Faculty", "November 25", "Formal"],
    printSpecs: "Digital PNG 1080×1350 px — replace center photo frame and save as a copy.",
    captionTemplate:
      "Happy National Teachers' Day! Thank you to every teacher at SMP Negeri 1 Dawe for your wisdom, example, and dedication. #NationalTeachersDay #SpensadaPrima",
    status: "official",
    isFeatured: true,
    isRecommended: true,
    useCount: 51,
  },
  {
    code: "TPL-DAWE-010",
    title: "Official Certificate — Outstanding Students & Teachers",
    categorySlug: "achievements-competitions",
    subcategoryName: "Awards & Congratulations",
    formatSlug: "certificate",
    themeSlug: "achievement-gold",
    canvaUrl: "https://www.canva.com/design/DAGdaweCert10/view?mode=preview",
    description:
      "Official A4 Landscape certificate with letter numbering block, school emblem, and Principal signature space.",
    tags: ["Certificate", "Award", "Achievement", "POPDA", "Teachers"],
    printSpecs:
      "Linen / Concorde 260 gsm A4 Landscape cardstock, export as high-resolution PDF Print.",
    captionTemplate: "Official Award Certificate of SMP Negeri 1 Dawe Kudus.",
    status: "official",
    isFeatured: true,
    isRecommended: true,
    useCount: 47,
  },
  {
    code: "TPL-DAWE-011",
    title: "Poster — Class Meeting & Sports Tournament",
    categorySlug: "sports-health",
    subcategoryName: "Class Meeting",
    formatSlug: "poster",
    themeSlug: "youth-orange",
    canvaUrl: "https://www.canva.com/design/DAGdaweCM11/view?mode=preview",
    description:
      "End-of-semester Class Meeting match schedule and event poster (futsal, volleyball, esports, and clean class awards).",
    tags: ["Class Meeting", "Sports", "Poster", "December"],
    printSpecs: "A3 Poster on Art Carton 210 gsm or PNG export for notice boards and WhatsApp.",
    captionTemplate:
      "Celebrate sportsmanship and class teamwork at SPENSADA Class Meeting! #ClassMeeting #SpensadaPrima",
    status: "recommended",
    isFeatured: false,
    isRecommended: true,
    useCount: 29,
  },
  {
    code: "TPL-DAWE-012",
    title: "Instagram Feed — POPDA & Championship Congratulations",
    categorySlug: "achievements-competitions",
    subcategoryName: "Student Achievements",
    formatSlug: "instagram-feed",
    themeSlug: "achievement-gold",
    canvaUrl: "https://www.canva.com/design/DAGdawePrestasi12/view?mode=preview",
    description:
      "Quick-turnaround congratulatory post celebrating student medals and competition victories (POPDA, Karate, Athletics, OSN, FLS2N).",
    tags: ["Achievements", "POPDA", "Champions", "Congratulations"],
    printSpecs:
      "PNG 1080×1350 px for official Instagram @smp1dawe & school website smp1dawekudus.sch.id.",
    captionTemplate:
      "Proud moment! Congratulations to our talented students at SMP Negeri 1 Dawe Kudus (@smp1dawe). Keep inspiring! #PrestasiSpensada #SpensadaPrima",
    status: "official",
    isFeatured: true,
    isRecommended: true,
    useCount: 56,
  },
  {
    code: "TPL-DAWE-013",
    title: "Stage Backdrop — Grade 9 Farewell & Graduation",
    categorySlug: "graduation-farewell",
    subcategoryName: "Graduation Backdrops & Tributes",
    formatSlug: "backdrop",
    themeSlug: "navy-gold",
    canvaUrl: "https://www.canva.com/design/DAGdaweLulus13/view?mode=preview",
    description:
      "Grand stage backdrop design for Grade 9 commencement, farewell ceremony, and graduation announcements.",
    tags: ["Graduation", "Farewell", "Backdrop", "Commencement"],
    printSpecs: "Flexi Korea Matte 440 gsm 400×250 cm, finished with frame pockets.",
    captionTemplate:
      "Congratulations to the graduating class of SMP Negeri 1 Dawe! Reach for the highest stars. #KelulusanSpensada",
    status: "official",
    isFeatured: false,
    isRecommended: true,
    useCount: 22,
  },
  {
    code: "TPL-DAWE-014",
    title: "Poster — Adiwiyata Green Campus & Clean Friday",
    categorySlug: "social-environment",
    subcategoryName: "Adiwiyata & Green Campus",
    formatSlug: "poster",
    themeSlug: "education-green",
    canvaUrl: "https://www.canva.com/design/DAGdaweAdiwiyata14/view?mode=preview",
    description:
      "Visual campaign for green school stewardship, waste sorting, energy conservation, and Clean Friday at SPENSADA.",
    tags: ["Adiwiyata", "Environment", "Green Campus", "PRIMA"],
    printSpecs: "Matte-laminated A3 poster for classroom corners and school garden areas.",
    captionTemplate:
      "Keep it clean, keep it green — building an inspiring and sustainable SMP 1 Dawe! #AdiwiyataSpensada #PRIMA",
    status: "official",
    isFeatured: false,
    isRecommended: false,
    useCount: 18,
  },
  {
    code: "TPL-DAWE-015",
    title: "Presentation Deck — Faculty Meetings & Co-Curriculars",
    categorySlug: "academic-learning",
    subcategoryName: "Learning Projects",
    formatSlug: "presentation",
    themeSlug: "dawe-blue",
    canvaUrl: "https://www.canva.com/design/DAGdaweSlide15/view?mode=preview",
    description:
      "Official teacher slide deck template for faculty meetings, parent briefings, and classroom learning projects.",
    tags: ["Presentation", "Meetings", "Academic", "Slides"],
    printSpecs: "Export as 16:9 widescreen PDF or PPTX.",
    captionTemplate: "Official Presentation Deck of SMP Negeri 1 Dawe Kudus.",
    status: "official",
    isFeatured: false,
    isRecommended: true,
    useCount: 33,
  },
  {
    code: "TPL-DAWE-016",
    title: "Invitation — Parent-Teacher Meeting & Report Card Pickup",
    categorySlug: "parents-committee",
    subcategoryName: "Report Card Distribution & Invitations",
    formatSlug: "invitation",
    themeSlug: "soft-pastel",
    canvaUrl: "https://www.canva.com/design/DAGdaweUndangan16/view?mode=preview",
    description:
      "Clean digital and printable invitation card for inviting parents/guardians and school committee members.",
    tags: ["Invitation", "Parents", "Report Card", "Committee"],
    printSpecs: "Print A5 on HVS/Art Paper or export PNG for homeroom WhatsApp groups.",
    captionTemplate:
      "Dear Parents and Guardians of SMP Negeri 1 Dawe, we warmly invite you to attend according to the attached schedule.",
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
        title: "SPENSADA HUB Horizontal Logo",
        description:
          "Official horizontal lockup for banner headers, presentation title slides, and digital publications.",
        assetId: null,
        externalFontUrl: "/api/assets/brand-default/logo",
        downloadable: true,
        sortOrder: 1,
        createdAt: now,
      },
      {
        id: generateId(),
        category: "logo",
        title: "SMP Negeri 1 Dawe Shield Emblem (PRIMA)",
        description:
          "Official Navy & Gold shield crest for poster watermarks, certificates, and school banners.",
        assetId: null,
        externalFontUrl: "/api/assets/brand-default/crest",
        downloadable: true,
        sortOrder: 2,
        createdAt: now,
      },
      {
        id: generateId(),
        category: "graphic_element",
        title: "SPENSADA Academic Geometric Pattern",
        description:
          "Transparent academic background pattern element to enrich posters and flyers.",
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
        versionLabel: "v1.0 — AY 2026/2027",
        canvaUrl: tpl.canvaUrl,
        coverAssetId: null,
        changelog: "Initial official template release for SMP Negeri 1 Dawe Kudus.",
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
        title: "MPLS 2026 Publication Pack",
        description:
          "Complete new-student orientation kit: Gate Banner, Instagram Feed, and IG/WA Story.",
        categorySlug: "school-events",
        themeSlug: "youth-orange",
        isFeatured: true,
        items: [
          { tplCode: "TPL-DAWE-001", label: "Main Gate & Hall Banner" },
          { tplCode: "TPL-DAWE-002", label: "Welcome Instagram Feed" },
          { tplCode: "TPL-DAWE-003", label: "Daily MPLS IG Story / WA Status" },
        ],
      },
      {
        code: "PCK-DAWE-002",
        title: "81st Independence Day Pack",
        description:
          "August 17 celebration bundle: roadside street banner, competition poster, and WhatsApp broadcast card.",
        categorySlug: "national-days",
        themeSlug: "custom-school-theme",
        isFeatured: true,
        items: [
          { tplCode: "TPL-DAWE-004", label: "School Gate Street Banner" },
          { tplCode: "TPL-DAWE-005", label: "Competition Schedule Poster" },
          { tplCode: "TPL-DAWE-006", label: "Class WhatsApp Broadcast Card" },
        ],
      },
      {
        code: "PCK-DAWE-003",
        title: "Spensada Pilketos Smart Election Pack",
        description: "Digital voting visual kit for the 2026/2027 Student Council (OSIS) election.",
        categorySlug: "student-affairs",
        themeSlug: "dawe-blue",
        isFeatured: true,
        items: [
          { tplCode: "TPL-DAWE-007", label: "Digital Polling Area Banner" },
          { tplCode: "TPL-DAWE-008", label: "Candidate Profile Instagram Feed" },
          { tplCode: "TPL-DAWE-010", label: "Committee & OSIS Officer Certificate" },
        ],
      },
      {
        code: "PCK-DAWE-004",
        title: "Semester 1 Class Meeting & Awards Pack",
        description: "Inter-class sports tournament schedule poster and winners' certificates.",
        categorySlug: "sports-health",
        themeSlug: "youth-orange",
        isFeatured: false,
        items: [
          { tplCode: "TPL-DAWE-011", label: "Class Meeting Schedule Poster" },
          { tplCode: "TPL-DAWE-012", label: "IG Feed Winners Congratulations" },
          { tplCode: "TPL-DAWE-010", label: "Competition Winner Certificate" },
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

  // 9. 12-Month Academic Calendar 2026/2027 (July 2026 - June 2027) + Sample Design Checklists
  const existingEvents = await db.select().from(events);
  if (existingEvents.length === 0) {
    const calendarSeeds = [
      {
        code: "EVT-2627-001",
        title: "Student Orientation (MPLS) & Club Fair 2026",
        categorySlug: "school-events",
        packCode: "PCK-DAWE-001",
        startDate: "2026-07-13",
        endDate: "2026-07-16",
        location: "Courtyard & Main Hall, SMP Negeri 1 Dawe",
        priority: "urgent" as const,
        description:
          "School Orientation Program (MPLS) for incoming Grade 7 students in Academic Year 2026/2027.",
        tasks: [
          {
            title: "Main Gate & Hall MPLS Banner",
            formatSlug: "banner",
            tplCode: "TPL-DAWE-001",
            deadlineDate: "2026-07-10",
            status: "done" as const,
          },
          {
            title: "Welcome New Students Instagram Feed",
            formatSlug: "instagram-feed",
            tplCode: "TPL-DAWE-002",
            deadlineDate: "2026-07-11",
            status: "done" as const,
          },
          {
            title: "Daily MPLS Schedule IG & WA Story",
            formatSlug: "story",
            tplCode: "TPL-DAWE-003",
            deadlineDate: "2026-07-12",
            status: "done" as const,
          },
        ],
      },
      {
        code: "EVT-2627-002",
        title: "81st Indonesian Independence Day Celebration",
        categorySlug: "national-days",
        packCode: "PCK-DAWE-002",
        startDate: "2026-08-14",
        endDate: "2026-08-17",
        location: "Main Field, SMP Negeri 1 Dawe",
        priority: "important" as const,
        description: "Flag-raising ceremony and inter-class Independence Day competition series.",
        tasks: [
          {
            title: "Front-Gate 81st Independence Day Street Banner",
            formatSlug: "street-banner",
            tplCode: "TPL-DAWE-004",
            deadlineDate: "2026-08-10",
            status: "done" as const,
          },
          {
            title: "Independence Day Competition Events Poster",
            formatSlug: "poster",
            tplCode: "TPL-DAWE-005",
            deadlineDate: "2026-08-12",
            status: "done" as const,
          },
        ],
      },
      {
        code: "EVT-2627-003",
        title: "School Committee Meeting & Parent Curriculum Briefing",
        categorySlug: "parents-committee",
        packCode: null,
        startDate: "2026-09-12",
        endDate: "2026-09-12",
        location: "Main Hall, SMP Negeri 1 Dawe",
        priority: "normal" as const,
        description:
          "Gathering for Grade 7–9 parents, the school committee, and the curriculum team.",
        tasks: [
          {
            title: "Digital & Print Parent Meeting Invitation",
            formatSlug: "invitation",
            tplCode: "TPL-DAWE-016",
            deadlineDate: "2026-09-09",
            status: "done" as const,
          },
          {
            title: "School Programs Presentation Slides",
            formatSlug: "presentation",
            tplCode: "TPL-DAWE-015",
            deadlineDate: "2026-09-11",
            status: "done" as const,
          },
        ],
      },
      {
        code: "EVT-2627-004",
        title: "Spensada Pilketos Smart Election & Batik Day",
        categorySlug: "student-affairs",
        packCode: "PCK-DAWE-003",
        startDate: "2026-10-24",
        endDate: "2026-10-28",
        location: "Digital Polling Station & Computer Lab",
        priority: "important" as const,
        description:
          "Digital-voting Student Council (OSIS) election for 2026/2027 alongside Youth Pledge & National Batik Day.",
        tasks: [
          {
            title: "Pilketos Smart Election Main Banner",
            formatSlug: "banner",
            tplCode: "TPL-DAWE-007",
            deadlineDate: "2026-10-20",
            status: "done" as const,
          },
          {
            title: "OSIS Candidate Profiles IG Carousel",
            formatSlug: "instagram-feed",
            tplCode: "TPL-DAWE-008",
            deadlineDate: "2026-10-21",
            status: "done" as const,
          },
        ],
      },
      {
        code: "EVT-2627-005",
        title: "Heroes' Day & National Teachers' Day Commemoration",
        categorySlug: "national-days",
        packCode: null,
        startDate: "2026-11-25",
        endDate: "2026-11-25",
        location: "Ceremony Ground, SMP Negeri 1 Dawe",
        priority: "important" as const,
        description:
          "National Teachers' Day ceremony and award presentation for inspiring educators.",
        tasks: [
          {
            title: "National Teachers' Day Tribute IG Feed",
            formatSlug: "instagram-feed",
            tplCode: "TPL-DAWE-009",
            deadlineDate: "2026-11-23",
            status: "done" as const,
          },
          {
            title: "Inspiring Teacher Award Certificates",
            formatSlug: "certificate",
            tplCode: "TPL-DAWE-010",
            deadlineDate: "2026-11-24",
            status: "done" as const,
          },
        ],
      },
      {
        code: "EVT-2627-006",
        title: "Semester 1 Class Meeting & Report Card Distribution",
        categorySlug: "sports-health",
        packCode: "PCK-DAWE-004",
        startDate: addDaysWib(todayWib, 4),
        endDate: addDaysWib(todayWib, 8),
        location: "Sports Court & Classrooms",
        priority: "important" as const,
        description:
          "Post-exam inter-class sports and creativity tournaments followed by Semester 1 report card pickup.",
        tasks: [
          {
            title: "Class Meeting Match Schedule Poster",
            formatSlug: "poster",
            tplCode: "TPL-DAWE-011",
            deadlineDate: addDaysWib(todayWib, 1),
            status: "in_review" as const,
          },
          {
            title: "Semester 1 Report Card Invitation",
            formatSlug: "invitation",
            tplCode: "TPL-DAWE-016",
            deadlineDate: addDaysWib(todayWib, 3),
            status: "in_progress" as const,
          },
          {
            title: "Class Meeting Winners Certificates",
            formatSlug: "certificate",
            tplCode: "TPL-DAWE-010",
            deadlineDate: addDaysWib(todayWib, 7),
            status: "todo" as const,
          },
          {
            title: "Daily Score Recap WhatsApp Broadcast",
            formatSlug: "whatsapp",
            tplCode: "TPL-DAWE-006",
            deadlineDate: addDaysWib(todayWib, -2),
            status: "in_progress" as const,
          },
        ],
      },
      {
        code: "EVT-2627-007",
        title: "Semester 2 Kickoff & Adiwiyata Green Action",
        categorySlug: "social-environment",
        packCode: null,
        startDate: "2027-01-05",
        endDate: "2027-01-10",
        location: "Campus Grounds, SMP Negeri 1 Dawe",
        priority: "normal" as const,
        description:
          "Clean Friday campaign, tree planting, and Adiwiyata classroom garden beautification.",
        tasks: [
          {
            title: "Adiwiyata & Waste Sorting Campaign Poster",
            formatSlug: "poster",
            tplCode: "TPL-DAWE-014",
            deadlineDate: "2027-01-03",
            status: "todo" as const,
          },
        ],
      },
      {
        code: "EVT-2627-008",
        title: "Student Leadership Camp (LDKS) & Olympiad Coaching",
        categorySlug: "student-affairs",
        packCode: null,
        startDate: "2027-02-12",
        endDate: "2027-02-14",
        location: "SMP 1 Dawe & Muria Highlands",
        priority: "normal" as const,
        description:
          "Basic Student Leadership Training (LDKS) alongside OSN and FLS2N olympiad preparation highlights.",
        tasks: [
          {
            title: "Olympiad Finalists Congratulations Post",
            formatSlug: "instagram-feed",
            tplCode: "TPL-DAWE-012",
            deadlineDate: "2027-02-10",
            status: "todo" as const,
          },
        ],
      },
      {
        code: "EVT-2627-009",
        title: "Ramadan Boarding Camp & Social Charity Drive",
        categorySlug: "religious-affairs",
        packCode: null,
        startDate: "2027-03-08",
        endDate: "2027-03-12",
        location: "School Mosque & Main Hall, SMP 1 Dawe",
        priority: "important" as const,
        description:
          "Ramadan spiritual enrichment, religious study sessions, and Spensada community charity drive.",
        tasks: [
          {
            title: "Ramadan Boarding Camp Welcome Banner",
            formatSlug: "banner",
            tplCode: "TPL-DAWE-001",
            deadlineDate: "2027-03-04",
            status: "todo" as const,
          },
        ],
      },
      {
        code: "EVT-2627-010",
        title: "Student Project Showcase, Karawitan & Kartini Day",
        categorySlug: "arts-culture",
        packCode: null,
        startDate: "2027-04-21",
        endDate: "2027-04-23",
        location: "Courtyard & School Pavilion",
        priority: "important" as const,
        description:
          "Grade 7–9 project exhibition, karawitan traditional ensemble, batik display, and Kartini Day celebration.",
        tasks: [
          {
            title: "Spensada Showcase Stage Backdrop",
            formatSlug: "backdrop",
            tplCode: "TPL-DAWE-013",
            deadlineDate: "2027-04-17",
            status: "todo" as const,
          },
        ],
      },
      {
        code: "EVT-2627-011",
        title: "POPDA Kudus Contingent & Grade 9 Farewell Ceremony",
        categorySlug: "graduation-farewell",
        packCode: null,
        startDate: "2027-05-20",
        endDate: "2027-05-29",
        location: "GOR Kudus & Main Hall, SMP 1 Dawe",
        priority: "urgent" as const,
        description:
          "Athlete support for POPDA Kudus alongside the Grade 9 graduation and farewell ceremony.",
        tasks: [
          {
            title: "Grade 9 Farewell Stage Backdrop",
            formatSlug: "backdrop",
            tplCode: "TPL-DAWE-013",
            deadlineDate: "2027-05-24",
            status: "todo" as const,
          },
          {
            title: "POPDA Athletes Appreciation IG Feed",
            formatSlug: "instagram-feed",
            tplCode: "TPL-DAWE-012",
            deadlineDate: "2027-05-18",
            status: "todo" as const,
          },
        ],
      },
      {
        code: "EVT-2627-012",
        title: "Graduation Results, Final Reports & Admissions Prep",
        categorySlug: "academic-learning",
        packCode: null,
        startDate: "2027-06-15",
        endDate: "2027-06-21",
        location: "SMP Negeri 1 Dawe Kudus",
        priority: "important" as const,
        description:
          "Official graduation announcement, promotion report cards, and new academic year admissions materials.",
        tasks: [
          {
            title: "Year-End Academic Evaluation Slides",
            formatSlug: "presentation",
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
            "Use the official school template and double-check event spelling before printing or publishing.",
          submissionCanvaUrl:
            t.status === "done" || t.status === "in_review"
              ? "https://www.canva.com/design/DAGdaweResult/edit"
              : null,
          reviewNotes:
            t.status === "done"
              ? "Clean layout, emblem placement and dimensions meet school standards."
              : null,
          reviewedBy: t.status === "done" ? (adminUserId ?? null) : null,
          completedAt: t.status === "done" ? now : null,
          publishedUrl:
            t.status === "done"
              ? t.formatSlug === "instagram-feed" || t.formatSlug === "story"
                ? "https://www.instagram.com/smp1dawe/"
                : "https://smp1dawekudus.sch.id/"
              : null,
          printStatusNotes: t.status === "done" ? "Published & documented" : null,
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
