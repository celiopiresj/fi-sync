"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

// Screen state that must survive a reload — period/month, filters, search
// text, view mode, tabs — lives in the URL query string (AGENTS.md:
// "Screen filters live in the URL"). The value is ordinary React state,
// read once from the URL when the screen mounts (server render included,
// so there is no hydration mismatch) and mirrored back to the URL on every
// change with `window.history.replaceState`, which Next.js syncs with its
// router without a server round trip — typing in a search box doesn't
// refetch the page. A value equal to its default is left out of the URL,
// so an untouched screen keeps a clean address.

export type UrlCodec<T> = {
  parse: (raw: string) => T | null;
  serialize: (value: T) => string;
};

export const stringCodec: UrlCodec<string> = {
  parse: (raw) => raw,
  serialize: (value) => value,
};

// An optional id (`undefined` = no filter), e.g. a person picker with an
// "everyone" option.
export const optionalStringCodec: UrlCodec<string | undefined> = {
  parse: (raw) => raw || undefined,
  serialize: (value) => value ?? "",
};

// A multi-select of ids, comma-joined (ids never contain commas).
export const stringListCodec: UrlCodec<string[]> = {
  parse: (raw) => raw.split(",").filter(Boolean),
  serialize: (value) => value.join(","),
};

export function enumCodec<T extends string | number>(values: readonly T[]): UrlCodec<T> {
  return {
    parse: (raw) => values.find((value) => String(value) === raw) ?? null,
    serialize: (value) => String(value),
  };
}

// A screen's month (`{ year, month }` with a 0-based month, the shape of
// every period stepper) as `yyyy-MM` — the same `?month=` the
// transactions screen already accepts from links.
export const monthCodec: UrlCodec<{ year: number; month: number }> = {
  parse: (raw) => {
    const match = /^(\d{4})-(\d{2})$/.exec(raw);
    if (!match) return null;
    const month = Number(match[2]) - 1;
    return month >= 0 && month <= 11 ? { year: Number(match[1]), month } : null;
  },
  serialize: (value) => `${value.year}-${String(value.month + 1).padStart(2, "0")}`,
};

function writeUrlParams(updates: Record<string, string | null>) {
  const url = new URL(window.location.href);
  let changed = false;
  for (const [key, value] of Object.entries(updates)) {
    const current = url.searchParams.get(key);
    if (value === null) {
      if (current !== null) {
        url.searchParams.delete(key);
        changed = true;
      }
    } else if (current !== value) {
      url.searchParams.set(key, value);
      changed = true;
    }
  }
  // Pass a string (not the URL instance): SerwistProvider intercepts
  // replaceState and forwards arg[2] to ServiceWorker.postMessage,
  // where a URL object fails structured cloning (DataCloneError).
  if (changed) window.history.replaceState(null, "", url.href);
}

// One value in one query param.
export function useUrlState<T>(key: string, codec: UrlCodec<T>, defaultValue: T) {
  // Null outside the App Router (e.g. a component rendered on its own in
  // scripts/check-open-finance-ui.tsx): the state then just starts at its
  // default.
  const searchParams = useSearchParams();
  const [value, setValue] = useState<T>(() => {
    const raw = searchParams?.get(key) ?? null;
    return raw === null ? defaultValue : (codec.parse(raw) ?? defaultValue);
  });
  const serialized = codec.serialize(value);
  const defaultSerialized = codec.serialize(defaultValue);
  useEffect(() => {
    writeUrlParams({ [key]: serialized === defaultSerialized ? null : serialized });
  }, [key, serialized, defaultSerialized]);
  return [value, setValue] as const;
}

type FilterRecord = Record<string, string | undefined>;

// A filter object whose fields are each their own query param (`params`
// maps a field to its param name, e.g. `{ personId: "person" }`). A field
// cleared on purpose while its default is set is written as an empty
// param, so the reload keeps it cleared instead of falling back to the
// default. `sanitize` drops values the screen doesn't accept (an unknown
// enum, for instance).
export function useUrlFilters<T extends FilterRecord>(
  params: { [K in keyof T & string]: string },
  defaults: T,
  sanitize: (values: T) => T = (values) => values,
) {
  const searchParams = useSearchParams();
  const fields = Object.keys(params) as (keyof T & string)[];
  const [filters, setFilters] = useState<T>(() => {
    const values: FilterRecord = { ...defaults };
    for (const field of fields) {
      const raw = searchParams?.get(params[field]) ?? null;
      if (raw !== null) values[field] = raw === "" ? undefined : raw;
    }
    return sanitize(values as T);
  });
  // Serialized to plain strings so the effect only runs when a value (or
  // the param mapping) actually changes, not on every new object.
  const updates = JSON.stringify(Object.fromEntries(fields.map((field) => {
    const value = filters[field];
    return [params[field], value === defaults[field] ? null : (value ?? "")];
  })));
  useEffect(() => {
    writeUrlParams(JSON.parse(updates) as Record<string, string | null>);
  }, [updates]);
  return [filters, setFilters] as const;
}
