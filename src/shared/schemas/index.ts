import { z } from "zod";

export const userRoleSchema = z.enum(["super_admin", "coordinator", "teacher"]);
export const templateStatusSchema = z.enum(["official", "recommended", "seasonal", "archived"]);
export const orientationSchema = z.enum(["landscape", "portrait", "square"]);
export const sizeUnitSchema = z.enum(["cm", "px", "mm"]);
export const eventPrioritySchema = z.enum(["normal", "important", "urgent"]);
export const taskDbStatusSchema = z.enum(["todo", "in_progress", "in_review", "done", "cancelled"]);
export const requestStatusSchema = z.enum(["pending", "in_progress", "fulfilled", "declined"]);

/**
 * Validates that a Canva URL uses HTTPS and points to canva.com.
 */
export function isValidCanvaUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return host === "canva.com" || host.endsWith(".canva.com");
  } catch {
    return false;
  }
}

export function detectCanvaLinkType(raw: string): "template" | "design_view" {
  const lower = raw.toLowerCase();
  if (lower.includes("/view") || lower.includes("utm_content") || lower.includes("mode=preview")) {
    return "template";
  }
  return "design_view";
}

export const canvaUrlSchema = z
  .string()
  .trim()
  .url("Canva URL must be a valid web link.")
  .refine(isValidCanvaUrl, "Link must belong to the official https://www.canva.com/ domain.");

export const optionalHttpsUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || /^https?:\/\/.+/.test(val),
    "URL must start with http:// or https://",
  )
  .optional()
  .nullable();

export const setupBootstrapSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().toLowerCase().email("Invalid email address"),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9._-]{3,32}$/,
      "Username must be 3–32 characters (lowercase letters, numbers, dot, - or _)",
    )
    .optional(),
  whatsapp: z.string().trim().max(25).optional(),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  seedInitialData: z.boolean().default(true),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(2, "Enter your email or username").max(150),
  password: z.string().min(1, "Enter your password").max(128),
  turnstileToken: z.string().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8, "New password must be at least 8 characters").max(128),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100),
  email: z.string().trim().toLowerCase().email("Invalid email address"),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,32}$/)
    .optional(),
  nipOrUnit: z.string().trim().max(80).optional().nullable(),
  whatsapp: z.string().trim().max(25).optional().nullable(),
  role: userRoleSchema.default("teacher"),
  password: z.string().min(8).max(128).optional(),
  isActive: z.boolean().default(true),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().toLowerCase().email().optional(),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,32}$/)
    .optional()
    .nullable(),
  nipOrUnit: z.string().trim().max(80).optional().nullable(),
  whatsapp: z.string().trim().max(25).optional().nullable(),
  role: userRoleSchema.optional(),
  isActive: z.boolean().optional(),
});

export const bulkUserCsvRowSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email(),
  whatsapp: z.string().trim().max(25).optional().default(""),
  nipOrUnit: z.string().trim().max(80).optional().default(""),
  role: userRoleSchema.optional().default("teacher"),
  password: z.string().min(8).max(128).optional(),
});

export const bulkImportUsersSchema = z.object({
  rows: z.array(bulkUserCsvRowSchema).min(1).max(300),
});

export const academicYearSchema = z.object({
  name: z.string().trim().min(4).max(30),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  isActive: z.boolean().default(false),
});

export const duplicateCalendarSchema = z.object({
  targetName: z.string().trim().min(4).max(30),
  targetStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  targetEndDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  yearShift: z.number().int().min(-5).max(10).default(1),
  includeTaskBlueprints: z.boolean().default(true),
  activateTarget: z.boolean().default(false),
});

export const categorySchema = z.object({
  parentId: z.string().optional().nullable(),
  codeNum: z.string().trim().max(10).default("99"),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(400).optional().default(""),
  icon: z.string().trim().max(40).optional().default("Folder"),
  sortOrder: z.number().int().min(0).max(999).default(50),
  isActive: z.boolean().default(true),
});

export const themeSchema = z.object({
  name: z.string().trim().min(2).max(80),
  primaryHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  secondaryHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  accentHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  bgSoftHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  usageHint: z.string().trim().max(300).optional().default(""),
  sortOrder: z.number().int().min(0).max(999).default(20),
  isActive: z.boolean().default(true),
});

export const formatSchema = z.object({
  name: z.string().trim().min(2).max(80),
  mediaType: z.string().trim().min(2).max(100),
  defaultWidth: z.number().positive().max(100000),
  defaultHeight: z.number().positive().max(100000),
  defaultUnit: sizeUnitSchema,
  defaultOrientation: orientationSchema,
  defaultRatio: z.string().trim().min(1).max(40),
  icon: z.string().trim().max(40).default("LayoutTemplate"),
  printGuideline: z.string().trim().max(500).optional().default(""),
  isQuickAction: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(999).default(20),
});

export const templatePreviewSlideInputSchema = z.object({
  assetId: z.string().min(1),
  caption: z.string().trim().max(200).optional().default(""),
});

export const templateInputSchema = z.object({
  title: z.string().trim().min(2, "Template title must be at least 2 characters").max(160),
  categoryId: z.string().min(1, "Category is required"),
  subcategoryId: z.string().optional().nullable(),
  formatId: z.string().min(1, "Format is required"),
  themeId: z.string().min(1, "Color theme is required"),
  width: z.number().positive("Width must be greater than 0"),
  height: z.number().positive("Height must be greater than 0"),
  unit: sizeUnitSchema,
  orientation: orientationSchema,
  ratio: z.string().trim().min(1).max(40),
  mediaLabel: z.string().trim().min(1).max(100),
  canvaUrl: canvaUrlSchema,
  coverAssetId: z.string().optional().nullable(),
  slides: z.array(templatePreviewSlideInputSchema).max(12).optional().default([]),
  description: z.string().trim().min(5, "Short description is required").max(2000),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  printSpecs: z.string().trim().max(1000).optional().default(""),
  captionTemplate: z.string().trim().max(2000).optional().default(""),
  status: templateStatusSchema.default("official"),
  isFeatured: z.boolean().default(false),
  isRecommended: z.boolean().default(false),
  createNewVersion: z.boolean().optional().default(false),
  versionLabel: z.string().trim().max(60).optional(),
  versionChangelog: z.string().trim().max(500).optional(),
});

export const bulkTemplateCsvRowSchema = z.object({
  title: z.string().trim().min(2).max(160),
  category: z.string().trim().min(1),
  subcategory: z.string().trim().optional().default(""),
  format: z.string().trim().min(1),
  theme: z.string().trim().min(1),
  canvaUrl: canvaUrlSchema,
  width: z.coerce.number().positive().optional(),
  height: z.coerce.number().positive().optional(),
  unit: sizeUnitSchema.optional(),
  orientation: orientationSchema.optional(),
  ratio: z.string().trim().max(40).optional(),
  description: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .default("Official template of SMP Negeri 1 Dawe Kudus."),
  tags: z.string().trim().optional().default(""),
  printSpecs: z.string().trim().max(1000).optional().default(""),
  captionTemplate: z.string().trim().max(2000).optional().default(""),
  status: templateStatusSchema.optional().default("official"),
});

export const bulkImportTemplatesSchema = z.object({
  rows: z.array(bulkTemplateCsvRowSchema).min(1).max(300),
});

export const templatePackInputSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(1500).default(""),
  categoryId: z.string().min(1),
  themeId: z.string().min(1),
  academicYearId: z.string().optional().nullable(),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  items: z
    .array(
      z.object({
        templateId: z.string().min(1),
        itemLabel: z.string().trim().min(1).max(120),
      }),
    )
    .min(1, "Include at least 1 template in the pack")
    .max(30),
});

export const eventInputSchema = z.object({
  academicYearId: z.string().min(1),
  categoryId: z.string().min(1),
  packId: z.string().optional().nullable(),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).default(""),
  location: z.string().trim().max(200).default("SMP Negeri 1 Dawe Kudus"),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  priority: eventPrioritySchema.default("normal"),
  picUserId: z.string().optional().nullable(),
  isArchived: z.boolean().default(false),
});

export const applyPackToEventSchema = z.object({
  packId: z.string().min(1),
  defaultPicUserId: z.string().optional().nullable(),
  daysBeforeEvent: z.number().int().min(0).max(60).default(3),
});

export const eventTaskInputSchema = z.object({
  eventId: z.string().min(1),
  title: z.string().trim().min(2).max(160),
  formatId: z.string().optional().nullable(),
  templateId: z.string().optional().nullable(),
  picUserId: z.string().optional().nullable(),
  deadlineDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: taskDbStatusSchema.default("todo"),
  notes: z.string().trim().max(1500).optional().default(""),
  submissionCanvaUrl: optionalHttpsUrlSchema,
  publishedUrl: optionalHttpsUrlSchema,
  printStatusNotes: z.string().trim().max(500).optional().default(""),
});

export const taskProgressSchema = z.object({
  status: z.enum(["todo", "in_progress", "in_review"]),
  submissionCanvaUrl: optionalHttpsUrlSchema,
  notes: z.string().trim().max(1500).optional(),
  comment: z.string().trim().max(1500).optional(),
});

export const taskReviewSchema = z.object({
  decision: z.enum(["approve", "request_revision"]),
  reviewNotes: z.string().trim().max(1500).optional().default(""),
});

export const taskCommentSchema = z.object({
  message: z.string().trim().min(1, "Comment cannot be empty").max(1500),
});

export const taskPublicationSchema = z.object({
  publishedUrl: optionalHttpsUrlSchema,
  printStatusNotes: z.string().trim().max(500).optional().default(""),
});

export const templateRequestInputSchema = z.object({
  title: z.string().trim().min(3, "Request title must be at least 3 characters").max(160),
  eventName: z.string().trim().max(160).optional().default(""),
  categoryId: z.string().optional().nullable(),
  formatId: z.string().optional().nullable(),
  neededByDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable(),
  description: z.string().trim().min(5, "Briefly describe your design requirements").max(2000),
  referenceNotes: z.string().trim().max(1000).optional().default(""),
});

export const resolveTemplateRequestSchema = z.object({
  status: requestStatusSchema,
  fulfilledTemplateId: z.string().optional().nullable(),
  adminNotes: z.string().trim().max(1000).optional().default(""),
});

export const schoolSettingsSchema = z.object({
  schoolName: z.string().trim().min(2).max(120),
  shortName: z.string().trim().min(2).max(40),
  appTitle: z.string().trim().min(2).max(60),
  appSubtitle: z.string().trim().min(2).max(120),
  tagline: z.string().trim().min(2).max(120),
  motto: z.string().trim().min(2).max(200),
  address: z.string().trim().max(300),
  websiteUrl: optionalHttpsUrlSchema.transform((v) => v ?? ""),
  instagramUrl: optionalHttpsUrlSchema.transform((v) => v ?? "https://www.instagram.com/smp1dawe/"),
  instagramHandle: z.string().trim().max(80).optional().default("@smp1dawe"),
  officialHashtags: z.string().trim().max(300),
  headingFont: z.string().trim().max(120),
  bodyFont: z.string().trim().max(120),
  captionFont: z.string().trim().max(120),
  primaryColorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  secondaryColorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  accentColorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  logoAssetId: z.string().optional().nullable(),
  faviconAssetId: z.string().optional().nullable(),
  brandRules: z.array(z.string().trim().min(2).max(300)).max(20),
});

export const brandAssetInputSchema = z.object({
  category: z.enum(["logo", "graphic_element", "typography", "guideline_doc"]),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(600).default(""),
  assetId: z.string().optional().nullable(),
  externalFontUrl: optionalHttpsUrlSchema,
  downloadable: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(10),
});

export const presignUploadSchema = z.object({
  filename: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(3).max(120),
  sizeBytes: z.number().int().positive().max(26_214_400),
  purpose: z.enum(["template_preview", "brand_asset", "school_logo"]),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  hasThumb: z.boolean().optional().default(false),
  thumbMimeType: z.string().trim().optional(),
  thumbSizeBytes: z.number().int().positive().max(5_242_880).optional(),
});

export const confirmUploadSchema = z.object({
  assetId: z.string().min(1),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
});

export const backupSnapshotSchema = z.object({
  schemaVersion: z.number().int().min(1).max(10),
  exportedAt: z.string(),
  schoolName: z.string().optional(),
  data: z.object({
    settings: z.array(z.record(z.string(), z.unknown())).optional().default([]),
    academicYears: z.array(z.record(z.string(), z.unknown())).optional().default([]),
    categories: z.array(z.record(z.string(), z.unknown())).optional().default([]),
    themes: z.array(z.record(z.string(), z.unknown())).optional().default([]),
    formats: z.array(z.record(z.string(), z.unknown())).optional().default([]),
    users: z.array(z.record(z.string(), z.unknown())).optional().default([]),
    templates: z.array(z.record(z.string(), z.unknown())).optional().default([]),
    templatePacks: z.array(z.record(z.string(), z.unknown())).optional().default([]),
    templatePackItems: z.array(z.record(z.string(), z.unknown())).optional().default([]),
    events: z.array(z.record(z.string(), z.unknown())).optional().default([]),
    eventTasks: z.array(z.record(z.string(), z.unknown())).optional().default([]),
    templateRequests: z.array(z.record(z.string(), z.unknown())).optional().default([]),
    brandAssets: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  }),
});
