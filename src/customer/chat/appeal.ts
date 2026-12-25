import { addBusinessHours } from "@shared/api";
import type { AppealStatus, Attachment } from "@shared/types";

/*
 * Customer appeal flow, inside the chat (Hung's review, mockups approved by the user 2026-12-24):
 * Start appeal → form (account ID, reason, optional proof and email) → card with its status, in the chat → decision.
 * One appeal per block. The chat never shows the block's own details: anyone can type an account ID.
 */

/** Same rule as the admin view's "Decide by" (admin/lib/urgencyRules APPEAL_DECIDE_HOURS): 24 working hours = 3 working days.
 *  TO CONFIRM (Hung): customers see this date, so it's a promise. */
const DECIDE_HOURS = 24;
export const decideBy = (sentAt: string) => addBusinessHours(sentAt, DECIDE_HOURS);

/** The sent appeal, kept in the chat (saved on the device) so the card still shows after a refresh. */
export interface SentAppeal {
  id: string;
  accountId: string;
  explanation: string;
  files: string[];
  /** Masked (k•••@gmail.com), like everywhere in the history. */
  email: string | null;
  sentAt: string;
  status: AppealStatus;
  decisionReason: string | null;
  decidedAt: string | null;
}
export const isDecided = (a: SentAppeal) => a.status === "unblocked" || a.status === "kept_blocked";

/** "Tue 29 Dec" / "24 Dec" */
export const dayLong = (d: string | Date) =>
  new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).replace(",", "");
export const dayShort = (d: string | Date) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

// ---------- What the customer typed ----------
// Simple rules until the chatbot team's backend understands messages itself.

/** "my account is ac-10820" → "AC-10820" */
export function findAccountId(text: string): string | null {
  const m = /\bAC[-\s]?(\d{4,6})\b/i.exec(text);
  return m ? `AC-${m[1]}` : null;
}
export const aboutBlock = (text: string) => /\b(appeal|unblock|block(ed)?|suspend(ed)?)/i.test(text);
export const wantsAppeal = (text: string) => /\b(appeal(s|ing)?|unblock(ed|ing)?)\b/i.test(text);
/** "what's the status of my appeal", "when will my appeal be decided" */
export const asksAppealStatus = (text: string) =>
  /\bappeal/i.test(text) && /\b(status|update|when|how long|decision|decided|result)\b/i.test(text);

// ---------- Files ----------
// TO CONFIRM (build team): which files and sizes the real backend takes.

export const FILE_ACCEPT = "image/*,application/pdf";
const MAX_MB = 10;
export interface PickedFile { id: string; file: File; error: string | null }
export function pickFiles(list: FileList): PickedFile[] {
  return [...list].map((file) => ({
    id: crypto.randomUUID(), file,
    error: !(file.type.startsWith("image/") || file.type === "application/pdf") ? "Use a picture or a PDF. Remove this file to continue."
      : file.size > MAX_MB * 1024 * 1024 ? `This file is over ${MAX_MB} MB. Remove it and add a smaller one.` : null,
  }));
}
export const toAttachments = (files: PickedFile[]): Attachment[] =>
  files.map(({ id, file }) => ({ id, fileName: file.name, mimeType: file.type, sizeBytes: file.size, url: URL.createObjectURL(file) }));

/** What's typed in the form. Kept in memory while the page is open (never saved: it can hold a full email). */
export interface AppealDraft { accountId: string; reason: string; email: string; files: PickedFile[] }
export type AppealSendResult = "ok" | "not_found" | "already_appealed" | "failed";
