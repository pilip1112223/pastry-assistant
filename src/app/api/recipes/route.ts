import { NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveAccess } from "@/lib/users";
import { createRecipe, listRecipes } from "@/lib/store";

export const dynamic = "force-dynamic";

const recipeSchema = z.object({
  category: z.enum(["cake", "pastry"]).optional().default("cake"),
  name: z.string().trim().min(1, "Вкажіть назву рецепту").max(200),
  notes: z.string().max(5000).optional().default(""),
  baseDiameter: z.coerce.number().int().min(1).max(100).default(16),
  baseHeight: z.coerce.number().int().min(1).max(60).default(10),
  defaultMarkupPercent: z.coerce.number().min(0).max(10000).default(100),
  portionsCount: z.coerce.number().int().min(1).max(500).default(8),
  finishedWeightGrams: z.coerce.number().int().min(0).max(100000).default(0),
  components: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(200),
        sortOrder: z.coerce.number().int().default(0),
        ingredients: z
          .array(
            z.object({
              ingredientId: z.coerce.number().int().positive(),
              baseGrams: z.coerce.number().min(0),
            })
          )
          .default([]),
      })
    )
    .default([]),
});

export async function GET(request: Request) {
  try {
    const auth = await requireActiveAccess(request);
    if (!auth.ok) return auth.response;
    const items = await listRecipes(auth.userId);
    return NextResponse.json(items);
  } catch (error) {
    console.error("GET /api/recipes error:", error);
    return NextResponse.json(
      { error: "Не вдалося завантажити рецепти" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireActiveAccess(request);
    if (!auth.ok) return auth.response;
    const body = await request.json();
    const parsed = recipeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некоректні дані" },
        { status: 400 }
      );
    }
    const created = await createRecipe(auth.userId, parsed.data);
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/recipes error:", error);
    return NextResponse.json(
      { error: "Не вдалося створити рецепт" },
      { status: 500 }
    );
  }
}
