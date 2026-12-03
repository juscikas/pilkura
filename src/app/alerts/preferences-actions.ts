"use server";

import { revalidatePath } from "next/cache";
import { saveUserPreferences } from "@/lib/preferences/server";
import type { UserWeights } from "@/lib/preferences/weights";

export async function updatePreferences(weights: UserWeights) {
  await saveUserPreferences(weights);
  revalidatePath("/alerts");
}