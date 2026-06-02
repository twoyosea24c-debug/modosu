import { Entry } from "./types";

export function isEntrySealed(entry: Entry, now = Date.now()): boolean {
  if (entry.status !== "sealed") return false;
  if (!entry.sealedUntil) return true;
  const sealedUntilTime = new Date(entry.sealedUntil).getTime();
  if (Number.isNaN(sealedUntilTime)) return true;
  return sealedUntilTime > now;
}

export function canDisplayEntryBody(entry: Entry, now = Date.now()): boolean {
  if (entry.status === "released") return false;
  if (!entry.isBodySaved) return false;
  if (!entry.body?.trim()) return false;
  if (isEntrySealed(entry, now)) return false;
  return entry.status === "saved" || entry.status === "sealed";
}

export function sanitizeEntryForStorage(entry: Entry): Entry {
  if (entry.status !== "released") return entry;
  return {
    ...entry,
    title: undefined,
    body: undefined,
    question1Answer: undefined,
    question2Answer: undefined,
    question3Answer: undefined,
    insightText: undefined,
    adviceText: undefined,
    recommendedAction: undefined,
    selectedAction: "release",
    isBodySaved: false,
    isDeleted: true
  };
}
