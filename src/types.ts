export type EntryStatus = "draft" | "saved" | "sealed" | "released";

export type Entry = {
  id: string;
  createdAt: string;
  updatedAt: string;
  inputType: "text";
  title?: string;
  body?: string;
  initialEmotion: string;
  reselectedEmotion?: string;
  mixedEmotions?: string[];
  beforeScore: number;
  afterScore?: number;
  scoreChange?: number;
  question1Answer?: string;
  question2Answer?: string;
  question3Answer?: string;
  insightText?: string;
  adviceText?: string;
  recommendedAction?: string;
  selectedAction?: "save" | "seal" | "release";
  status: EntryStatus;
  sealedUntil?: string;
  isBodySaved: boolean;
  isDeleted: boolean;
};

export type UserSettings = {
  passcodeEnabled: boolean;
  biometricEnabled: boolean;
  metadataSaveEnabled: boolean;
  theme: "light" | "dark" | "system";
};

export type Phrase = {
  id: string;
  text: string;
  category?: string;
  isFavorite: boolean;
};

export type DraftEntry = Partial<Entry> & {
  inputType: "text";
};
