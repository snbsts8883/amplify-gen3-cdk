"use server";

import { refresh } from "next/cache";
import { insertNote } from "@/lib/backend";

const MAX_BODY_LENGTH = 500;

export async function createNote(formData: FormData) {
  const raw = formData.get("body");
  const body = typeof raw === "string" ? raw.trim() : "";
  if (!body || body.length > MAX_BODY_LENGTH) {
    throw new Error(`body must be 1-${MAX_BODY_LENGTH} characters`);
  }
  await insertNote(body);
  refresh();
}
