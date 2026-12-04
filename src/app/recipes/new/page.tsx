import { RecipeEditor } from "@/components/recipes/RecipeEditor";
import type { RecipeCategory } from "@/types/pastry";

export default async function NewRecipePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const params = await searchParams;
  const initialCategory: RecipeCategory =
    params.category === "pastry" ? "pastry" : "cake";

  return <RecipeEditor initialCategory={initialCategory} />;
}
