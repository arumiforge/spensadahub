import {
  type AnySQLiteColumn,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull().unique(),
    username: text("username").unique(),
    name: text("name").notNull(),
    nipOrUnit: text("nip_or_unit"),
    whatsapp: text("whatsapp"),
    role: text("role", { enum: ["super_admin", "coordinator", "teacher"] })
      .notNull()
      .default("teacher"),
    passwordHash: text("password_hash"),
    googleSub: text("google_sub"),
    avatarUrl: text("avatar_url"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    lastLoginAt: text("last_login_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("idx_users_role").on(table.role),
    index("idx_users_google_sub").on(table.googleSub),
  ],
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("idx_sessions_user_id").on(table.userId),
    index("idx_sessions_expires_at").on(table.expiresAt),
  ],
);

export const loginAttempts = sqliteTable(
  "login_attempts",
  {
    id: text("id").primaryKey(),
    ipAddress: text("ip_address").notNull(),
    identifier: text("identifier").notNull(),
    attemptedAt: text("attempted_at").notNull(),
    succeeded: integer("succeeded", { mode: "boolean" }).notNull().default(false),
  },
  (table) => [index("idx_login_attempts_ip_time").on(table.ipAddress, table.attemptedAt)],
);

export const counters = sqliteTable("counters", {
  prefix: text("prefix").primaryKey(),
  currentValue: integer("current_value").notNull().default(0),
});

export const academicYears = sqliteTable("academic_years", {
  id: text("id").primaryKey(),
  name: text("name").notNull().unique(),
  startDate: text("start_date").notNull(),
  endDate: text("end_date").notNull(),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull(),
});

export const categories = sqliteTable(
  "categories",
  {
    id: text("id").primaryKey(),
    parentId: text("parent_id").references((): AnySQLiteColumn => categories.id, {
      onDelete: "cascade",
    }),
    codeNum: text("code_num").notNull().default("99"),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    description: text("description").notNull().default(""),
    icon: text("icon").notNull().default("Folder"),
    sortOrder: integer("sort_order").notNull().default(50),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  },
  (table) => [index("idx_categories_parent").on(table.parentId)],
);

export const themes = sqliteTable("themes", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  primaryHex: text("primary_hex").notNull(),
  secondaryHex: text("secondary_hex").notNull(),
  accentHex: text("accent_hex").notNull(),
  bgSoftHex: text("bg_soft_hex").notNull(),
  usageHint: text("usage_hint").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(10),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
});

export const formats = sqliteTable("formats", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  mediaType: text("media_type").notNull(),
  defaultWidth: real("default_width").notNull(),
  defaultHeight: real("default_height").notNull(),
  defaultUnit: text("default_unit", { enum: ["cm", "px", "mm"] }).notNull(),
  defaultOrientation: text("default_orientation", {
    enum: ["landscape", "portrait", "square"],
  }).notNull(),
  defaultRatio: text("default_ratio").notNull(),
  icon: text("icon").notNull().default("LayoutTemplate"),
  printGuideline: text("print_guideline").notNull().default(""),
  isQuickAction: integer("is_quick_action", { mode: "boolean" }).notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(10),
});

export const mediaAssets = sqliteTable(
  "media_assets",
  {
    id: text("id").primaryKey(),
    r2Key: text("r2_key").notNull(),
    thumbR2Key: text("thumb_r2_key"),
    originalFilename: text("original_filename").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    width: integer("width"),
    height: integer("height"),
    purpose: text("purpose", {
      enum: ["template_preview", "brand_asset", "school_logo"],
    }).notNull(),
    status: text("status", { enum: ["pending", "ready"] })
      .notNull()
      .default("pending"),
    uploadedBy: text("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("idx_media_assets_status_created").on(table.status, table.createdAt)],
);

export const templates = sqliteTable(
  "templates",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull().unique(),
    title: text("title").notNull(),
    slug: text("slug").notNull().unique(),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    subcategoryId: text("subcategory_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    formatId: text("format_id")
      .notNull()
      .references(() => formats.id, { onDelete: "restrict" }),
    themeId: text("theme_id")
      .notNull()
      .references(() => themes.id, { onDelete: "restrict" }),
    width: real("width").notNull(),
    height: real("height").notNull(),
    unit: text("unit", { enum: ["cm", "px", "mm"] }).notNull(),
    orientation: text("orientation", {
      enum: ["landscape", "portrait", "square"],
    }).notNull(),
    ratio: text("ratio").notNull(),
    mediaLabel: text("media_label").notNull(),
    canvaUrl: text("canva_url").notNull(),
    canvaLinkType: text("canva_link_type", { enum: ["template", "design_view"] })
      .notNull()
      .default("template"),
    coverAssetId: text("cover_asset_id").references(() => mediaAssets.id, {
      onDelete: "set null",
    }),
    coverFallbackSvgKey: text("cover_fallback_svg_key"),
    description: text("description").notNull().default(""),
    tagsJson: text("tags_json").notNull().default("[]"),
    printSpecs: text("print_specs").notNull().default(""),
    captionTemplate: text("caption_template").notNull().default(""),
    status: text("status", {
      enum: ["official", "recommended", "seasonal", "archived"],
    })
      .notNull()
      .default("official"),
    isFeatured: integer("is_featured", { mode: "boolean" }).notNull().default(false),
    isRecommended: integer("is_recommended", { mode: "boolean" }).notNull().default(false),
    currentVersion: integer("current_version").notNull().default(1),
    useCount: integer("use_count").notNull().default(0),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("idx_templates_category").on(table.categoryId),
    index("idx_templates_format").on(table.formatId),
    index("idx_templates_theme").on(table.themeId),
    index("idx_templates_status").on(table.status),
    index("idx_templates_featured").on(table.isFeatured, table.useCount),
  ],
);

export const templatePreviews = sqliteTable(
  "template_previews",
  {
    id: text("id").primaryKey(),
    templateId: text("template_id")
      .notNull()
      .references(() => templates.id, { onDelete: "cascade" }),
    assetId: text("asset_id")
      .notNull()
      .references(() => mediaAssets.id, { onDelete: "cascade" }),
    caption: text("caption").notNull().default(""),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [index("idx_template_previews_tpl").on(table.templateId, table.sortOrder)],
);

export const templateVersions = sqliteTable(
  "template_versions",
  {
    id: text("id").primaryKey(),
    templateId: text("template_id")
      .notNull()
      .references(() => templates.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    versionLabel: text("version_label").notNull(),
    canvaUrl: text("canva_url").notNull(),
    coverAssetId: text("cover_asset_id").references(() => mediaAssets.id, {
      onDelete: "set null",
    }),
    changelog: text("changelog").notNull().default(""),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("idx_template_versions_tpl").on(table.templateId, table.versionNumber)],
);

export const templateFavorites = sqliteTable(
  "template_favorites",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    templateId: text("template_id")
      .notNull()
      .references(() => templates.id, { onDelete: "cascade" }),
    createdAt: text("created_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.templateId] })],
);

export const templatePacks = sqliteTable("template_packs", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(),
  title: text("title").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull().default(""),
  categoryId: text("category_id")
    .notNull()
    .references(() => categories.id, { onDelete: "restrict" }),
  themeId: text("theme_id")
    .notNull()
    .references(() => themes.id, { onDelete: "restrict" }),
  academicYearId: text("academic_year_id").references(() => academicYears.id, {
    onDelete: "set null",
  }),
  isFeatured: integer("is_featured", { mode: "boolean" }).notNull().default(false),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const templatePackItems = sqliteTable(
  "template_pack_items",
  {
    id: text("id").primaryKey(),
    packId: text("pack_id")
      .notNull()
      .references(() => templatePacks.id, { onDelete: "cascade" }),
    templateId: text("template_id")
      .notNull()
      .references(() => templates.id, { onDelete: "cascade" }),
    itemLabel: text("item_label").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [index("idx_pack_items_pack").on(table.packId, table.sortOrder)],
);

export const events = sqliteTable(
  "events",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull().unique(),
    academicYearId: text("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "cascade" }),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    packId: text("pack_id").references(() => templatePacks.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    slug: text("slug").notNull().unique(),
    description: text("description").notNull().default(""),
    location: text("location").notNull().default("SMP Negeri 1 Dawe Kudus"),
    startDate: text("start_date").notNull(),
    endDate: text("end_date").notNull(),
    priority: text("priority", { enum: ["normal", "important", "urgent"] })
      .notNull()
      .default("normal"),
    picUserId: text("pic_user_id").references(() => users.id, { onDelete: "set null" }),
    isArchived: integer("is_archived", { mode: "boolean" }).notNull().default(false),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("idx_events_year_start").on(table.academicYearId, table.startDate),
    index("idx_events_pic").on(table.picUserId),
  ],
);

export const eventTasks = sqliteTable(
  "event_tasks",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    formatId: text("format_id").references(() => formats.id, { onDelete: "set null" }),
    templateId: text("template_id").references(() => templates.id, { onDelete: "set null" }),
    picUserId: text("pic_user_id").references(() => users.id, { onDelete: "set null" }),
    deadlineDate: text("deadline_date").notNull(),
    status: text("status", {
      enum: ["todo", "in_progress", "in_review", "done", "cancelled"],
    })
      .notNull()
      .default("todo"),
    notes: text("notes").notNull().default(""),
    submissionCanvaUrl: text("submission_canva_url"),
    reviewNotes: text("review_notes"),
    reviewedBy: text("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    completedAt: text("completed_at"),
    publishedUrl: text("published_url"),
    printStatusNotes: text("print_status_notes"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("idx_tasks_event").on(table.eventId, table.sortOrder),
    index("idx_tasks_pic_status").on(table.picUserId, table.status),
    index("idx_tasks_deadline").on(table.deadlineDate, table.status),
  ],
);

export const taskComments = sqliteTable(
  "task_comments",
  {
    id: text("id").primaryKey(),
    taskId: text("task_id")
      .notNull()
      .references(() => eventTasks.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    actionType: text("action_type", {
      enum: ["comment", "submit_review", "approve", "request_revision", "publish_record"],
    })
      .notNull()
      .default("comment"),
    message: text("message").notNull(),
    canvaUrlSnapshot: text("canva_url_snapshot"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("idx_task_comments_task").on(table.taskId, table.createdAt)],
);

export const templateRequests = sqliteTable(
  "template_requests",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull().unique(),
    requesterUserId: text("requester_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    eventName: text("event_name").notNull().default(""),
    categoryId: text("category_id").references(() => categories.id, { onDelete: "set null" }),
    formatId: text("format_id").references(() => formats.id, { onDelete: "set null" }),
    neededByDate: text("needed_by_date"),
    description: text("description").notNull(),
    referenceNotes: text("reference_notes").notNull().default(""),
    status: text("status", {
      enum: ["pending", "in_progress", "fulfilled", "declined"],
    })
      .notNull()
      .default("pending"),
    fulfilledTemplateId: text("fulfilled_template_id").references(() => templates.id, {
      onDelete: "set null",
    }),
    adminNotes: text("admin_notes").notNull().default(""),
    resolvedBy: text("resolved_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("idx_requests_status").on(table.status),
    index("idx_requests_requester").on(table.requesterUserId),
  ],
);

export const brandAssets = sqliteTable(
  "brand_assets",
  {
    id: text("id").primaryKey(),
    category: text("category", {
      enum: ["logo", "graphic_element", "typography", "guideline_doc"],
    }).notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    assetId: text("asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    externalFontUrl: text("external_font_url"),
    downloadable: integer("downloadable", { mode: "boolean" }).notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(10),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("idx_brand_assets_cat").on(table.category, table.sortOrder)],
);

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  valueJson: text("value_json").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const notifications = sqliteTable(
  "notifications",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type", {
      enum: [
        "deadline_h3",
        "deadline_h1",
        "overdue",
        "task_assigned",
        "review_submitted",
        "revision_requested",
        "task_approved",
        "template_request",
      ],
    }).notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    linkPath: text("link_path").notNull().default("/"),
    dedupeKey: text("dedupe_key"),
    isRead: integer("is_read", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("idx_notifications_user_read").on(table.userId, table.isRead, table.createdAt),
    uniqueIndex("uq_notifications_dedupe").on(table.dedupeKey),
  ],
);

export const auditLogs = sqliteTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    actorUserId: text("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    summary: text("summary").notNull(),
    metadataJson: text("metadata_json"),
    ipAddress: text("ip_address"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("idx_audit_logs_created").on(table.createdAt)],
);
