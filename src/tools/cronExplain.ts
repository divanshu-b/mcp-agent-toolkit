export interface CronResult { expression: string; description: string; nextRunsUtc: string[] }

const FIELD_NAMES = ["minute", "hour", "day of month", "month", "day of week"];
const RANGES: [number, number][] = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]];

function parseField(field: string, [lo, hi]: [number, number]): Set<number> {
  const values = new Set<number>();
  for (const part of field.split(",")) {
    const [range, stepRaw] = part.split("/");
    const step = stepRaw ? Number(stepRaw) : 1;
    if (!Number.isInteger(step) || step < 1) throw new Error(`Bad step in "${field}"`);
    let [a, b] = range === "*" ? [lo, hi] : range.includes("-") ? range.split("-").map(Number) : [Number(range), Number(range)];
    if ([a, b].some((n) => !Number.isInteger(n) || n < lo || n > hi)) throw new Error(`Value out of range ${lo}-${hi} in "${field}"`);
    for (let v = a; v <= b; v += step) values.add(v === 7 && hi === 7 ? 0 : v);
  }
  return values;
}

/** Explain a 5-field cron expression and compute the next runs (UTC). */
export function explainCron(expression: string, count = 5, from = new Date()): CronResult {
  const fields = expression.trim().split(/\s+/);
  if (fields.length !== 5) throw new Error("Expected 5 fields: minute hour day-of-month month day-of-week");
  const sets = fields.map((f, i) => parseField(f, RANGES[i]));
  const description = fields.map((f, i) => f === "*" ? `every ${FIELD_NAMES[i]}` : `${FIELD_NAMES[i]} = ${f}`).join(", ");

  const next: string[] = [];
  const d = new Date(from); d.setUTCSeconds(0, 0); d.setUTCMinutes(d.getUTCMinutes() + 1);
  for (let guard = 0; next.length < count && guard < 600_000; guard++) {
    const domRestricted = fields[2] !== "*", dowRestricted = fields[4] !== "*";
    const domOk = sets[2].has(d.getUTCDate()), dowOk = sets[4].has(d.getUTCDay());
    const dayOk = domRestricted && dowRestricted ? domOk || dowOk : domOk && dowOk; // standard cron OR semantics
    if (sets[0].has(d.getUTCMinutes()) && sets[1].has(d.getUTCHours()) && sets[3].has(d.getUTCMonth() + 1) && dayOk)
      next.push(d.toISOString());
    d.setUTCMinutes(d.getUTCMinutes() + 1);
  }
  return { expression, description, nextRunsUtc: next };
}
