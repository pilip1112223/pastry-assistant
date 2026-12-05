import { NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveAccess } from "@/lib/users";
import { deleteProcurementPlan, updateProcurementPlan } from "@/lib/store";

export const dynamic = "force-dynamic";

const planItemSchema = z.object({
  recipe_id: z.coerce.number().int().positive(),
  diameter: z.coerce.number().int().min(1).max(100),
  quantity: z.coerce.number().int().min(1).max(1000),
});

const updatePlanSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  itemsJson: z.array(planItemSchema).optional(),
});

async function handlePlanUpdate(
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
    const parsed = updatePlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некоректні дані" },
        { status: 400 }
      );
    }
    const updated = await updateProcurementPlan(
      auth.userId,
      numericId,
      parsed.data
    );
    if (!updated) {
      return NextResponse.json(
        { error: "План закупівлі не знайдено" },
        { status: 404 }
      );
    }
    return NextResponse.json(updated);
  } catch (error) {
    console.error("UPDATE /api/procurement/[id] error:", error);
    return NextResponse.json(
      { error: "Не вдалося оновити план закупівлі" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handlePlanUpdate(request, context);
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handlePlanUpdate(request, context);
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
    const deleted = await deleteProcurementPlan(auth.userId, numericId);
    if (!deleted) {
      return NextResponse.json(
        { error: "План закупівлі не знайдено" },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/procurement/[id] error:", error);
    return NextResponse.json(
      { error: "Не вдалося видалити план закупівлі" },
      { status: 500 }
    );
  }
}
