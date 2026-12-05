import { notFound } from "next/navigation";
import { RecipeEditor } from "@/components/recipes/RecipeEditor";

export default async function RecipeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const { id } = await params;
  const { edit } = await searchParams;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    notFound();
  }
  return <RecipeEditor recipeId={numericId} initialEditing={edit === "1"} />;
}
