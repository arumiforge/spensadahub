export type UserRole = "super_admin" | "coordinator" | "teacher";
export type TemplateStatus = "official" | "recommended" | "seasonal" | "archived";
export type Orientation = "landscape" | "portrait" | "square";
export type SizeUnit = "cm" | "px" | "mm";
export type EventPriority = "normal" | "important" | "urgent";

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: "Super Admin",
  coordinator: "Publication Coordinator",
  teacher: "Teacher & Staff",
};

export const TASK_STATUS_META = {
  todo: {
    label: "To Do",
    dot: "○",
    bgClass: "bg-[#FAFAFA] text-[#525252] border-[#D4D4D4]",
  },
  in_progress: {
    label: "In Progress",
    dot: "◐",
    bgClass: "bg-[#F5F5F5] text-[#0A0A0A] border-[#A3A3A3]",
  },
  in_review: {
    label: "In Review",
    dot: "◈",
    bgClass: "bg-white text-[#0A0A0A] border-[#0A0A0A] border-dashed",
  },
  done: {
    label: "Completed",
    dot: "●",
    bgClass: "bg-[#EFEFEF] text-[#0A0A0A] border-[#BDBDBD]",
  },
  overdue: {
    label: "Overdue",
    dot: "!",
    bgClass: "bg-[#0A0A0A] text-white border-[#0A0A0A]",
  },
  cancelled: {
    label: "Cancelled",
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
    label: "Important",
    bgClass: "bg-white text-[#0A0A0A] border-[#0A0A0A]",
  },
  urgent: {
    label: "Urgent",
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
    name: "Academic & Learning",
    slug: "academic-learning",
    icon: "BookOpen",
    description:
      "Class schedules, exams, assessments, literacy, numeracy, and educational seminars.",
    subcategories: [
      "Academic Announcements",
      "Class Schedules",
      "Exams & Assessments",
      "Remedial & Enrichment",
      "Literacy & Numeracy",
      "Learning Projects",
      "Educational Seminars & Workshops",
    ],
  },
  {
    codeNum: "02",
    name: "School Events",
    slug: "school-events",
    icon: "Sparkles",
    description:
      "Student orientation (MPLS), staff meetings, guest visits, annual events, and school anniversary.",
    subcategories: [
      "Student Orientation (MPLS)",
      "Staff Meetings & Briefings",
      "Workshops & Seminars",
      "Guest Visits",
      "Annual Events",
      "School Anniversary",
    ],
  },
  {
    codeNum: "03",
    name: "Achievements & Competitions",
    slug: "achievements-competitions",
    icon: "Trophy",
    description: "Student and teacher achievement spotlights, olympiads, contests, and awards.",
    subcategories: [
      "Student Achievements",
      "Teacher Achievements",
      "Competitions & Olympiads",
      "Regional & National Championships",
      "Awards & Congratulations",
    ],
  },
  {
    codeNum: "04",
    name: "Arts & Culture",
    slug: "arts-culture",
    icon: "Palette",
    description:
      "Art performances, dance, karawitan, batik, Javanese heritage, and student showcases.",
    subcategories: [
      "Art Performances",
      "Dance & Music",
      "Theater & Karawitan",
      "Batik & Javanese Heritage",
      "Exhibitions & Student Showcases",
    ],
  },
  {
    codeNum: "05",
    name: "Sports & Health",
    slug: "sports-health",
    icon: "Activity",
    description:
      "Class meetings, POPDA tournaments, gymnastics, healthy walks, school clinic (UKS), and student wellness.",
    subcategories: [
      "Class Meeting",
      "POPDA & Sports Tournaments",
      "Gymnastics & Healthy Walk",
      "School Clinic (UKS) & Student Health",
    ],
  },
  {
    codeNum: "06",
    name: "Religious Affairs",
    slug: "religious-affairs",
    icon: "MoonStar",
    description:
      "Ramadan programs, Eid al-Fitr, Eid al-Adha, Isra Mi'raj, Mawlid, and Halal Bihalal gatherings.",
    subcategories: [
      "Ramadan & Boarding Camp",
      "Eid al-Fitr & Halal Bihalal",
      "Eid al-Adha",
      "Isra Mi'raj & Mawlid",
      "Religious Studies & Charity",
    ],
  },
  {
    codeNum: "07",
    name: "National Days",
    slug: "national-days",
    icon: "Flag",
    description:
      "Independence Day, National Education Day, Teachers' Day, Heroes' Day, Kartini Day, Youth Pledge, and Batik Day.",
    subcategories: [
      "Indonesian Independence Day",
      "National Teachers' Day",
      "National Education Day",
      "Heroes' Day",
      "Kartini Day",
      "Youth Pledge Day",
      "Scout Day & National Batik Day",
      "Mother's Day, Children's Day & Santri Day",
    ],
  },
  {
    codeNum: "08",
    name: "Student Affairs",
    slug: "student-affairs",
    icon: "Users",
    description:
      "Student Council (OSIS & MPK), Pilketos Smart Election, inaugurations, LDKS, anti-bullying, and character building.",
    subcategories: [
      "Student Council (OSIS & MPK)",
      "Council Election & Inauguration",
      "Leadership Training (LDKS) & Character",
      "Anti-Bullying & Discipline Campaigns",
    ],
  },
  {
    codeNum: "09",
    name: "Extracurriculars",
    slug: "extracurriculars",
    icon: "Compass",
    description:
      "Scouts (Pramuka), Youth Red Cross (PMR), Informatics, sports, arts, and academic clubs.",
    subcategories: [
      "Scouts (Pramuka)",
      "Youth Red Cross (PMR)",
      "Informatics & Robotics",
      "Sports & Arts Clubs",
      "Academic & Religious Clubs",
    ],
  },
  {
    codeNum: "10",
    name: "Field Trips & Outings",
    slug: "field-trips-outings",
    icon: "MapPin",
    description:
      "Study tours, outing classes, field trips, educational visits, and school camping.",
    subcategories: ["Study Tour & Outing Class", "Educational Field Trips", "School Camping"],
  },
  {
    codeNum: "11",
    name: "Graduation & Farewell",
    slug: "graduation-farewell",
    icon: "GraduationCap",
    description:
      "Graduation announcements, Grade 9 farewell ceremonies, commencement backdrops, and honor roll tributes.",
    subcategories: [
      "Graduation Announcements",
      "Grade 9 Farewell & Commencement",
      "Graduation Backdrops & Tributes",
      "Top Graduating Students",
    ],
  },
  {
    codeNum: "12",
    name: "Teachers & Staff",
    slug: "teachers-staff",
    icon: "Award",
    description:
      "Teacher appreciation, new staff onboarding, retirements, training sessions, and faculty meetings.",
    subcategories: [
      "Teacher Appreciation",
      "New Staff, Transfers & Retirement",
      "Teacher Training, Workshops & Meetings",
    ],
  },
  {
    codeNum: "13",
    name: "Parents & Committee",
    slug: "parents-committee",
    icon: "Handshake",
    description:
      "Parent-teacher meetings, parenting workshops, school committee sessions, report card pickups, and invitations.",
    subcategories: [
      "Parent & Committee Meetings",
      "Parenting & Briefings",
      "Report Card Distribution & Invitations",
    ],
  },
  {
    codeNum: "14",
    name: "Announcements & Info",
    slug: "announcements-info",
    icon: "Megaphone",
    description:
      "Official notices, schedule updates, school holidays, reminders, and urgent advisories.",
    subcategories: [
      "Official Announcements",
      "Schedule Changes & Holidays",
      "Important Reminders & Notices",
    ],
  },
  {
    codeNum: "15",
    name: "Social & Environment",
    slug: "social-environment",
    icon: "Leaf",
    description:
      "Adiwiyata green initiatives, charity drives, tree planting, Clean Friday, and community service.",
    subcategories: [
      "Adiwiyata & Green Campus",
      "Social Outreach & Donations",
      "Clean Friday & Community Service",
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
    usageHint: "Primary school identity, official notices, and academic portal.",
  },
  {
    name: "Education Green",
    slug: "education-green",
    primaryHex: "#065F46",
    secondaryHex: "#10B981",
    accentHex: "#A7F3D0",
    bgSoftHex: "#ECFDF5",
    usageHint: "Adiwiyata green campus, UKS health, religious programs, and learning.",
  },
  {
    name: "Achievement Gold",
    slug: "achievement-gold",
    primaryHex: "#92400E",
    secondaryHex: "#D97706",
    accentHex: "#FDE68A",
    bgSoftHex: "#FFFBEB",
    usageHint: "Competition awards, olympiads, POPDA victories, and student/teacher honors.",
  },
  {
    name: "Youth Orange",
    slug: "youth-orange",
    primaryHex: "#C2410C",
    secondaryHex: "#F97316",
    accentHex: "#FED7AA",
    bgSoftHex: "#FFF7ED",
    usageHint: "MPLS orientation, Class Meeting, OSIS/MPK, clubs, and student spirit.",
  },
  {
    name: "Creative Purple",
    slug: "creative-purple",
    primaryHex: "#5B21B6",
    secondaryHex: "#8B5CF6",
    accentHex: "#DDD6FE",
    bgSoftHex: "#F5F3FF",
    usageHint: "Art showcases, student exhibitions, creative literacy, and innovation workshops.",
  },
  {
    name: "Heritage Earth",
    slug: "heritage-earth",
    primaryHex: "#78350F",
    secondaryHex: "#B45309",
    accentHex: "#FDE68A",
    bgSoftHex: "#FEFCE8",
    usageHint: "Batik Day, Javanese culture, karawitan, Kartini Day, and Kudus local heritage.",
  },
  {
    name: "Navy Gold",
    slug: "navy-gold",
    primaryHex: "#0F2942",
    secondaryHex: "#B45309",
    accentHex: "#F59E0B",
    bgSoftHex: "#F8FAFC",
    usageHint: "Formal ceremonies, Grade 9 graduation, inaugurations, and Teachers' Day.",
  },
  {
    name: "Sky Blue",
    slug: "sky-blue",
    primaryHex: "#0369A1",
    secondaryHex: "#0EA5E9",
    accentHex: "#BAE6FD",
    bgSoftHex: "#F0F9FF",
    usageHint: "Daily social media posts, Instagram Feed/Story updates, and morning briefings.",
  },
  {
    name: "Soft Pastel",
    slug: "soft-pastel",
    primaryHex: "#475569",
    secondaryHex: "#EC4899",
    accentHex: "#FBCFE8",
    bgSoftHex: "#FDF2F8",
    usageHint: "Parenting events, Children's Day, Mother's Day, and parent-friendly notices.",
  },
  {
    name: "Custom School Theme",
    slug: "custom-school-theme",
    primaryHex: "#1E293B",
    secondaryHex: "#DC2626",
    accentHex: "#FCA5A5",
    bgSoftHex: "#FEF2F2",
    usageHint: "Special ad-hoc events or Indonesian Independence Day (Red & White).",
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
    mediaType: "Print Banner",
    defaultWidth: 300,
    defaultHeight: 100,
    defaultUnit: "cm",
    defaultOrientation: "landscape",
    defaultRatio: "3:1",
    icon: "RectangleHorizontal",
    printGuideline:
      "Flexi 280–340 gsm vinyl, export as PDF Print at 150 dpi (1:1 scale), add grommets every 50 cm.",
    isQuickAction: true,
  },
  {
    name: "Poster",
    slug: "poster",
    mediaType: "Print / Digital Poster",
    defaultWidth: 29.7,
    defaultHeight: 42,
    defaultUnit: "cm",
    defaultOrientation: "portrait",
    defaultRatio: "A3",
    icon: "FileImage",
    printGuideline:
      "Art Carton 210–260 gsm A3 paper, export as CMYK PDF Print with a 3 mm bleed margin.",
    isQuickAction: true,
  },
  {
    name: "Flyer",
    slug: "flyer",
    mediaType: "Handout Flyer",
    defaultWidth: 14.8,
    defaultHeight: 21,
    defaultUnit: "cm",
    defaultOrientation: "portrait",
    defaultRatio: "A5",
    icon: "Newspaper",
    printGuideline: "Art Paper 120–150 gsm A5 size, ideal for handouts or school bulletin boards.",
    isQuickAction: true,
  },
  {
    name: "Instagram Feed",
    slug: "instagram-feed",
    mediaType: "Instagram Social Media",
    defaultWidth: 1080,
    defaultHeight: 1350,
    defaultUnit: "px",
    defaultOrientation: "portrait",
    defaultRatio: "4:5",
    icon: "Instagram",
    printGuideline:
      "Export high-quality PNG/JPG at 1080×1350 px (4:5 portrait ratio optimal for Instagram Feed).",
    isQuickAction: true,
  },
  {
    name: "WhatsApp",
    slug: "whatsapp",
    mediaType: "Parent / Teacher WhatsApp Broadcast",
    defaultWidth: 1080,
    defaultHeight: 1080,
    defaultUnit: "px",
    defaultOrientation: "square",
    defaultRatio: "1:1",
    icon: "MessageCircle",
    printGuideline:
      "Export 1080×1080 px JPG so typography stays crisp even after WhatsApp compression.",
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
      "Leave a 250 px safe margin at top and bottom so text is never covered by UI overlays.",
    isQuickAction: true,
  },
  {
    name: "Backdrop",
    slug: "backdrop",
    mediaType: "Stage / Hall Backdrop",
    defaultWidth: 400,
    defaultHeight: 250,
    defaultUnit: "cm",
    defaultOrientation: "landscape",
    defaultRatio: "16:10",
    icon: "Presentation",
    printGuideline:
      "Flexi Korea Matte 340–440 gsm (anti-glare under stage lights) with pocket or hem finishing.",
    isQuickAction: true,
  },
  {
    name: "Certificate",
    slug: "certificate",
    mediaType: "Official Award / Certificate",
    defaultWidth: 29.7,
    defaultHeight: 21,
    defaultUnit: "cm",
    defaultOrientation: "landscape",
    defaultRatio: "A4",
    icon: "Award",
    printGuideline:
      "Linen / Concorde / Art Carton 260 gsm A4 Landscape; reserve signature block for the Principal.",
    isQuickAction: true,
  },
  {
    name: "Invitation",
    slug: "invitation",
    mediaType: "Digital & Print Invitation",
    defaultWidth: 14.8,
    defaultHeight: 21,
    defaultUnit: "cm",
    defaultOrientation: "portrait",
    defaultRatio: "A5",
    icon: "Mail",
    printGuideline:
      "Export PDF for official printed letters and PNG for parent/committee WhatsApp groups.",
    isQuickAction: true,
  },
  {
    name: "Street Banner",
    slug: "street-banner",
    mediaType: "Roadside / School Gate Banner",
    defaultWidth: 400,
    defaultHeight: 100,
    defaultUnit: "cm",
    defaultOrientation: "landscape",
    defaultRatio: "4:1",
    icon: "Flag",
    printGuideline:
      "Outdoor Flexi 280 gsm with high-contrast text for clear visibility from Jalan Raya Kudus–Colo.",
    isQuickAction: true,
  },
  {
    name: "Presentation",
    slug: "presentation",
    mediaType: "Meeting / Classroom Slides",
    defaultWidth: 1920,
    defaultHeight: 1080,
    defaultUnit: "px",
    defaultOrientation: "landscape",
    defaultRatio: "16:9",
    icon: "MonitorPlay",
    printGuideline:
      "16:9 widescreen ratio for hall/classroom projectors; export PDF or PPTX from Canva.",
    isQuickAction: false,
  },
  {
    name: "Thumbnail",
    slug: "thumbnail",
    mediaType: "YouTube / School Website Thumbnail",
    defaultWidth: 1280,
    defaultHeight: 720,
    defaultUnit: "px",
    defaultOrientation: "landscape",
    defaultRatio: "16:9",
    icon: "Youtube",
    printGuideline:
      "Export JPG/PNG under 2 MB at 1280×720 px for video covers or news article headers.",
    isQuickAction: false,
  },
  {
    name: "X-Banner",
    slug: "x-banner",
    mediaType: "Lobby Standing X-Banner",
    defaultWidth: 60,
    defaultHeight: 160,
    defaultUnit: "cm",
    defaultOrientation: "portrait",
    defaultRatio: "3:8",
    icon: "PanelTop",
    printGuideline:
      "Albatros material with matte/glossy lamination at 60×160 cm and 4 corner eyelets.",
    isQuickAction: false,
  },
  {
    name: "Brochure",
    slug: "brochure",
    mediaType: "Admissions / School Profile Brochure",
    defaultWidth: 29.7,
    defaultHeight: 21,
    defaultUnit: "cm",
    defaultOrientation: "landscape",
    defaultRatio: "A4 Tri-Fold",
    icon: "BookOpenText",
    printGuideline:
      "Art Paper 150 gsm double-sided A4 print using the 3-panel tri-fold layout guides.",
    isQuickAction: false,
  },
];

export const DEFAULT_SCHOOL_BRAND = {
  schoolName: "SMP Negeri 1 Dawe Kudus",
  shortName: "SPENSADA",
  appTitle: "SPENSADA HUB",
  appSubtitle: "Official Design & Publication Center",
  tagline: "Design. Organize. Publish.",
  motto: "PRIMA — Smart, Religious, Innovative, Progressive, and Green",
  address: "Jl. Raya Kudus - Colo, Piji Wetan, Lau, Dawe, Kudus, Central Java",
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
    "Always place the official SMP Negeri 1 Dawe Kudus emblem in the top corner or primary header of every design.",
    "Never distort proportions, rotate, or recolor the official school emblem.",
    "Always select 'Use template' or 'Make a copy' in Canva before editing so the master template is never overwritten.",
    "Maintain high text contrast for comfortable legibility on both mobile screens and outdoor print media.",
    "Tag the official Instagram account @smp1dawe and include #SpensadaPrima and #SMP1DaweKudus on social media publications.",
  ],
};
