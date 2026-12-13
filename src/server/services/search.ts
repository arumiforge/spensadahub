import { slugify } from "../../shared/lib/ulid";

export type FtsEntityType = "template" | "pack" | "event" | "task";

export interface FtsDocument {
  entityType: FtsEntityType;
  entityId: string;
  code: string;
  title: string;
  subtitle: string;
  tags: string;
  body: string;
}

export interface SearchHit {
  entityType: FtsEntityType;
  entityId: string;
  code: string;
  title: string;
  subtitle: string;
  tags: string;
}

function sanitizeFtsQuery(raw: string): string {
  const tokens = raw
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/["'*():^~-]/g, " ").trim())
    .filter((t) => t.length > 0);
  if (tokens.length === 0) return "";
  return tokens.map((t) => `"${t}"*`).join(" ");
}

export async function upsertSearchIndex(d1: D1Database, doc: FtsDocument): Promise<void> {
  await d1
    .prepare("DELETE FROM search_fts WHERE entity_type = ? AND entity_id = ?")
    .bind(doc.entityType, doc.entityId)
    .run();

  await d1
    .prepare(
      "INSERT INTO search_fts (entity_type, entity_id, code, title, subtitle, tags, body) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(doc.entityType, doc.entityId, doc.code, doc.title, doc.subtitle, doc.tags, doc.body)
    .run();
}

export async function removeSearchIndex(
  d1: D1Database,
  entityType: FtsEntityType,
  entityId: string,
): Promise<void> {
  await d1
    .prepare("DELETE FROM search_fts WHERE entity_type = ? AND entity_id = ?")
    .bind(entityType, entityId)
    .run();
}

export async function querySearchFts(
  d1: D1Database,
  rawQuery: string,
  entityType?: FtsEntityType,
  limit = 40,
): Promise<SearchHit[]> {
  const ftsQuery = sanitizeFtsQuery(rawQuery);
  if (!ftsQuery) return [];

  try {
    const sqlStr = entityType
      ? `SELECT entity_type AS entityType, entity_id AS entityId, code, title, subtitle, tags
         FROM search_fts
         WHERE search_fts MATCH ? AND entity_type = ?
         ORDER BY bm25(search_fts, 10.0, 8.0, 4.0, 4.0, 2.0)
         LIMIT ?`
      : `SELECT entity_type AS entityType, entity_id AS entityId, code, title, subtitle, tags
         FROM search_fts
         WHERE search_fts MATCH ?
         ORDER BY bm25(search_fts, 10.0, 8.0, 4.0, 4.0, 2.0)
         LIMIT ?`;

    const stmt = entityType
      ? d1.prepare(sqlStr).bind(ftsQuery, entityType, limit)
      : d1.prepare(sqlStr).bind(ftsQuery, limit);

    const res = await stmt.all<SearchHit>();
    return res.results ?? [];
  } catch {
    // Graceful fallback if query syntax cannot be tokenized by FTS5
    const likeTerm = `%${rawQuery.trim().toLowerCase()}%`;
    const sqlFallback = entityType
      ? `SELECT entity_type AS entityType, entity_id AS entityId, code, title, subtitle, tags
         FROM search_fts
         WHERE entity_type = ? AND (LOWER(code) LIKE ? OR LOWER(title) LIKE ? OR LOWER(subtitle) LIKE ? OR LOWER(tags) LIKE ? OR LOWER(body) LIKE ?)
         LIMIT ?`
      : `SELECT entity_type AS entityType, entity_id AS entityId, code, title, subtitle, tags
         FROM search_fts
         WHERE LOWER(code) LIKE ? OR LOWER(title) LIKE ? OR LOWER(subtitle) LIKE ? OR LOWER(tags) LIKE ? OR LOWER(body) LIKE ?
         LIMIT ?`;

    const stmt = entityType
      ? d1
          .prepare(sqlFallback)
          .bind(entityType, likeTerm, likeTerm, likeTerm, likeTerm, likeTerm, limit)
      : d1.prepare(sqlFallback).bind(likeTerm, likeTerm, likeTerm, likeTerm, likeTerm, limit);

    const res = await stmt.all<SearchHit>();
    return res.results ?? [];
  }
}

export async function rebuildSearchFts(d1: D1Database): Promise<void> {
  await d1.prepare("DELETE FROM search_fts").run();

  const tplRows = await d1
    .prepare(
      `SELECT t.id, t.code, t.title, t.description, t.tags_json, t.media_label,
              c.name AS category_name, COALESCE(sc.name, '') AS subcategory_name,
              f.name AS format_name, th.name AS theme_name
       FROM templates t
       LEFT JOIN categories c ON c.id = t.category_id
       LEFT JOIN categories sc ON sc.id = t.subcategory_id
       LEFT JOIN formats f ON f.id = t.format_id
       LEFT JOIN themes th ON th.id = t.theme_id`,
    )
    .all<{
      id: string;
      code: string;
      title: string;
      description: string;
      tags_json: string;
      media_label: string;
      category_name: string;
      subcategory_name: string;
      format_name: string;
      theme_name: string;
    }>();

  const packRows = await d1
    .prepare(
      `SELECT p.id, p.code, p.title, p.description, c.name AS category_name, th.name AS theme_name
       FROM template_packs p
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN themes th ON th.id = p.theme_id`,
    )
    .all<{
      id: string;
      code: string;
      title: string;
      description: string;
      category_name: string;
      theme_name: string;
    }>();

  const eventRows = await d1
    .prepare(
      `SELECT e.id, e.code, e.title, e.description, e.location, e.start_date, c.name AS category_name
       FROM events e
       LEFT JOIN categories c ON c.id = e.category_id`,
    )
    .all<{
      id: string;
      code: string;
      title: string;
      description: string;
      location: string;
      start_date: string;
      category_name: string;
    }>();

  const taskRows = await d1
    .prepare(
      `SELECT t.id, e.code AS event_code, e.title AS event_title, t.title, t.notes,
              COALESCE(f.name, '') AS format_name
       FROM event_tasks t
       JOIN events e ON e.id = t.event_id
       LEFT JOIN formats f ON f.id = t.format_id`,
    )
    .all<{
      id: string;
      event_code: string;
      event_title: string;
      title: string;
      notes: string;
      format_name: string;
    }>();

  const inserts: D1PreparedStatement[] = [];
  const stmt = d1.prepare(
    "INSERT INTO search_fts (entity_type, entity_id, code, title, subtitle, tags, body) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );

  for (const row of tplRows.results ?? []) {
    let tagsText = "";
    try {
      const parsed = JSON.parse(row.tags_json) as unknown;
      if (Array.isArray(parsed)) tagsText = parsed.join(" ");
    } catch {
      tagsText = row.tags_json;
    }
    inserts.push(
      stmt.bind(
        "template",
        row.id,
        row.code,
        row.title,
        `${row.format_name} • ${row.category_name}${row.subcategory_name ? ` / ${row.subcategory_name}` : ""} • ${row.theme_name}`,
        tagsText,
        `${row.description} ${row.media_label} ${slugify(row.title)}`,
      ),
    );
  }

  for (const row of packRows.results ?? []) {
    inserts.push(
      stmt.bind(
        "pack",
        row.id,
        row.code,
        row.title,
        `Template Pack • ${row.category_name} • ${row.theme_name}`,
        row.category_name,
        row.description,
      ),
    );
  }

  for (const row of eventRows.results ?? []) {
    inserts.push(
      stmt.bind(
        "event",
        row.id,
        row.code,
        row.title,
        `Kegiatan • ${row.category_name} • ${row.start_date}`,
        row.category_name,
        `${row.description} ${row.location}`,
      ),
    );
  }

  for (const row of taskRows.results ?? []) {
    inserts.push(
      stmt.bind(
        "task",
        row.id,
        row.event_code,
        row.title,
        `Tugas Desain • ${row.event_title}${row.format_name ? ` • ${row.format_name}` : ""}`,
        row.format_name,
        row.notes,
      ),
    );
  }

  // Batch in chunks of 50 for D1 limits
  for (let i = 0; i < inserts.length; i += 50) {
    await d1.batch(inserts.slice(i, i + 50));
  }
}
