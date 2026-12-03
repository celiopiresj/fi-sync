import { z } from "zod";
import { dateOnlyKey, todayCalendarDate, toAppZoned } from "@/lib/date";

// Building blocks shared by every screen's MCP tools (src/lib/mcp/*/tools.ts):
// common parameter schemas and the conversion of a Server Action's return
// value into a tool result.

export const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
  .describe("Calendar month as YYYY-MM.");

export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .describe("Calendar date as YYYY-MM-DD.");

export const amountSchema = z
  .string()
  .min(1)
  .describe(
    "Positive amount, '.' or ',' as decimal separator (e.g. '184.90'); simple + - * / expressions like '120+35' are accepted where the screen accepts them.",
  );

export const paymentMethodSchema = z
  .enum(["CASH", "DEBIT_CARD", "BANK_TRANSFER", "PIX", "BOLETO", "OTHER"])
  .describe("How the money moved. Not used for credit-card purchases.");

export const splitsSchema = z
  .array(z.object({ personId: z.string(), amount: amountSchema }))
  .describe(
    "Divide the amount between people (ids from list_people). The first entry is who paid; the amounts must add up to the total. Omit when not divided.",
  );

export function currentMonth(): string {
  return todayCalendarDate().slice(0, 7);
}

// "YYYY-MM" → the { year, month } shape the screens' period steppers use,
// with a 0-indexed month (same as Date#getMonth).
export function monthToPeriod(month: string): { year: number; month: number } {
  const [year, monthNumber] = month.split("-").map(Number);
  return { year: year!, month: monthNumber! - 1 };
}

// Fields that only matter to a rendered screen (colors, icons) or that the
// model has no use for, dropped from every tool result to save tokens.
const UI_ONLY_KEYS = new Set(["colorStyle", "icon", "userId", "createdAt", "updatedAt"]);

function isMidnight(date: Date) {
  return (
    date.getHours() === 0 &&
    date.getMinutes() === 0 &&
    date.getSeconds() === 0 &&
    date.getMilliseconds() === 0
  );
}

function serializeDate(date: Date): string {
  // A @db.Date column comes back as UTC midnight; a date computed through
  // parseCalendarDate is APP_TIME_ZONE midnight. Both are calendar days
  // and go out as YYYY-MM-DD; anything else is a real instant.
  const utc = new Date(date.getTime());
  if (
    utc.getUTCHours() === 0 &&
    utc.getUTCMinutes() === 0 &&
    utc.getUTCSeconds() === 0 &&
    utc.getUTCMilliseconds() === 0
  ) {
    return dateOnlyKey(date);
  }
  const zoned = toAppZoned(date);
  if (isMidnight(zoned)) {
    const pad = (value: number) => String(value).padStart(2, "0");
    return `${zoned.getFullYear()}-${pad(zoned.getMonth() + 1)}-${pad(zoned.getDate())}`;
  }
  return date.toISOString();
}

// Makes any Server Action result JSON-safe and compact: dates as above,
// Prisma Decimals as numbers, UI-only fields dropped.
export function toToolData(value: unknown): unknown {
  if (value instanceof Date) return serializeDate(value);
  if (Array.isArray(value)) return value.map(toToolData);
  if (value && typeof value === "object") {
    if (typeof (value as { toNumber?: unknown }).toNumber === "function") {
      return (value as { toNumber(): number }).toNumber();
    }
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key, entry]) => !UI_ONLY_KEYS.has(key) && entry !== undefined)
        .map(([key, entry]) => [key, toToolData(entry)]),
    );
  }
  return value;
}

export function json(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(toToolData(data)) }] };
}

export function toolError(message: string) {
  return { ...json({ error: message }), isError: true };
}

// Write actions answer `{ error: string | null, ... }` (or
// `{ error?: string }`); a truthy error is surfaced as a tool error so the
// model sees the call failed.
export function actionResult(result: unknown) {
  const error = (result as { error?: unknown } | null | undefined)?.error;
  return { ...json(result ?? { ok: true }), isError: Boolean(error) };
}

// A read action that answers null for "not found / not yours".
export function readResult(result: unknown, notFound = "Not found") {
  return result === null || result === undefined ? toolError(notFound) : json(result);
}
