"use server";

import { refresh } from "next/cache";
import { putItem } from "@/lib/items";

const MAX_TITLE_LENGTH = 200;

export async function createItem(formData: FormData) {
  const raw = formData.get("title");
  const title = typeof raw === "string" ? raw.trim() : "";
  if (!title || title.length > MAX_TITLE_LENGTH) {
    throw new Error(`title must be 1-${MAX_TITLE_LENGTH} characters`);
  }

  await putItem(title);
  refresh();
}
