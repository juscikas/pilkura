import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  getUserPreferences,
  saveUserPreferences,
} from "@/lib/preferences/server";
import {
  validateWeights,
  type UserWeights,
} from "@/lib/preferences/weights";

export const dynamic = "force-dynamic";

function respond(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
    },
  });
}

export async function GET() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return respond({ error: "Authentication required" }, 401);
    }

    const preferences = await getUserPreferences();

    return respond(preferences);
  } catch {
    return respond({ error: "Internal server error" }, 500);
  }
}

export async function PUT(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return respond({ error: "Authentication required" }, 401);
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return respond({ error: "Invalid JSON" }, 400);
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return respond({ error: "Invalid preferences" }, 400);
    }

    const input = body as Record<string, unknown>;

    if (
      Object.keys(input).some(
        (key) =>
          !["price", "distance", "freshness"].includes(key)
      )
    ) {
      return respond({ error: "Unexpected fields" }, 400);
    }

    const weights: UserWeights = {
      price: input.price as number,
      distance: input.distance as number,
      freshness: input.freshness as number,
    };

    if (!validateWeights(weights)) {
      return respond(
        { error: "Weights must be integers and sum to 100" },
        400
      );
    }

    await saveUserPreferences(weights);

    return respond(weights);
  } catch {
    return respond({ error: "Internal server error" }, 500);
  }
}