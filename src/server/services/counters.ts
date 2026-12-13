import { sql } from "drizzle-orm";
import type { Database } from "../db/client";
import { counters } from "../db/schema";

/**
 * Generates sequential official school codes such as TPL-DAWE-001, PCK-DAWE-001, EVT-2627-001, REQ-DAWE-001.
 */
export async function nextOfficialCode(
  db: Database,
  prefix: string,
  padDigits = 3,
): Promise<string> {
  const result = await db
    .insert(counters)
    .values({ prefix, currentValue: 1 })
    .onConflictDoUpdate({
      target: counters.prefix,
      set: { currentValue: sql`${counters.currentValue} + 1` },
    })
    .returning({ currentValue: counters.currentValue });

  const val = result[0]?.currentValue ?? 1;
  return `${prefix}-${String(val).padStart(padDigits, "0")}`;
}

export async function syncCounterMinimum(
  db: Database,
  prefix: string,
  minimumValue: number,
): Promise<void> {
  await db
    .insert(counters)
    .values({ prefix, currentValue: minimumValue })
    .onConflictDoUpdate({
      target: counters.prefix,
      set: {
        currentValue: sql`MAX(${counters.currentValue}, ${minimumValue})`,
      },
    });
}
