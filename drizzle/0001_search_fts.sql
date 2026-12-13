CREATE VIRTUAL TABLE IF NOT EXISTS search_fts USING fts5(
  entity_type UNINDEXED,
  entity_id UNINDEXED,
  code,
  title,
  subtitle,
  tags,
  body,
  tokenize='unicode61 remove_diacritics 1'
);
