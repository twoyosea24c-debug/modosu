import AsyncStorage from "@react-native-async-storage/async-storage";
import { Entry } from "./types";
import { sanitizeEntryForStorage } from "./privacyGuards";

export const ENTRIES_KEY = "戻す_entries";

export async function getEntries(): Promise<Entry[]> {
  try {
    const raw = await AsyncStorage.getItem(ENTRIES_KEY);
    if (!raw) return [];
    const entries = JSON.parse(raw) as Entry[];
    if (!Array.isArray(entries)) return [];
    const sanitizedEntries = entries.map(sanitizeEntryForStorage);
    if (JSON.stringify(entries) !== JSON.stringify(sanitizedEntries)) {
      await setEntries(sanitizedEntries);
    }
    return sanitizedEntries;
  } catch {
    return [];
  }
}

async function setEntries(entries: Entry[]) {
  await AsyncStorage.setItem(ENTRIES_KEY, JSON.stringify(entries.map(sanitizeEntryForStorage)));
}

export async function saveEntry(entry: Entry): Promise<void> {
  const entries = await getEntries();
  const sanitizedEntry = sanitizeEntryForStorage(entry);
  const withoutSameEntry = entries.filter((item) => item.id !== sanitizedEntry.id);
  await setEntries([sanitizedEntry, ...withoutSameEntry]);
}

export async function updateEntry(entry: Entry): Promise<void> {
  const entries = await getEntries();
  const sanitizedEntry = sanitizeEntryForStorage(entry);
  await setEntries(entries.map((item) => (item.id === sanitizedEntry.id ? sanitizedEntry : item)));
}

export async function deleteEntry(id: string): Promise<void> {
  const entries = await getEntries();
  await setEntries(entries.filter((entry) => entry.id !== id));
}

export async function getEntry(id: string): Promise<Entry | undefined> {
  const entries = await getEntries();
  return entries.find((entry) => entry.id === id);
}
