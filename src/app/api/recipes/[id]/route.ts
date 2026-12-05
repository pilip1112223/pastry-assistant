import { NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveAccess } from "@/lib/users";
import { deleteRecipe, getRecipeById, updateRecipe } from "@/lib/store";

export const dynamic = "force-dynamic";

const recipeSchema = z.object({
  category: z.enum(["cake", "pastry"]).optional(),
  name: z.string().trim().min(1, "Вкажіть назву рецепту").max(200),
  notes: z.string().max(5000).optional(),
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

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireActiveAccess(request);
    if (!auth.ok) return auth.response;
    const { id } = await context.params;
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return NextResponse.json({ error: "Невірний ID" }, { status: 400 });
    }
    const recipe = await getRecipeById(auth.userId, numericId);
    if (!recipe) {
      return NextResponse.json({ error: "Рецепт не знайдено" }, { status: 404 });
    }
    return NextResponse.json(recipe);
  } catch (error) {
    console.error("GET /api/recipes/[id] error:", error);
    return NextResponse.json(
      { error: "Не вдалося завантажити рецепт" },
      { status: 500 }
    );
  }
}

async function handleRecipeUpdate(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireActiveAccess(request);
    if (!auth.ok) return auth.response;
    const { id } = await context.params;
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return NextResponse.json({ error: "Невірний ID" }, { status: 400 });
    }
    const body = await request.json();
    const parsed = recipeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некоректні дані" },
        { status: 400 }
      );
    }
    const updated = await updateRecipe(auth.userId, numericId, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Рецепт не знайдено" }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (error) {
    console.error("UPDATE /api/recipes/[id] error:", error);
    return NextResponse.json(
      { error: "Не вдалося зберегти рецепт" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handleRecipeUpdate(request, context);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handleRecipeUpdate(request, context);
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireActiveAccess(request);
    if (!auth.ok) return auth.response;
    const { id } = await context.params;
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return NextResponse.json({ error: "Невірний ID" }, { status: 400 });
    }
    const deleted = await deleteRecipe(auth.userId, numericId);
    if (!deleted) {
      return NextResponse.json({ error: "Рецепт не знайдено" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/recipes/[id] error:", error);
    return NextResponse.json(
      { error: "Не вдалося видалити рецепт" },
      { status: 500 }
    );
  }
}
