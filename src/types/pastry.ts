export type IngredientUnitType = "weight" | "volume" | "piece";
export type RecipeCategory = "cake" | "pastry";

export interface Ingredient {
  id: number;
  userId?: string;
  name: string;
  unitType: IngredientUnitType;
  /**
   * Price per base billing unit:
   * - "weight": price per 1 kg (1000 g)
   * - "volume": price per 1 l (1000 ml)
   * - "piece": price per 1 piece (1 шт)
   */
  pricePerKg: number;
  /** Optional saved package size (in г, мл, or шт) for restoring edit form */
  packAmount: number;
  /** Optional saved package price for restoring edit form */
  packPrice: number;
  /**
   * Optional weight of 1 piece in grams (used when unitType === "piece"
   * for accurate total cake weight and KBJU calculation).
   */
  unitWeightGrams: number;
  calories100g: number;
  protein100g: number;
  fat100g: number;
  carbs100g: number;
  updatedAt: string;
}

export interface ComponentIngredientInput {
  id?: number;
  ingredientId: number;
  /**
   * Quantity in base recipe unit:
   * - "weight": grams (г)
   * - "volume": milliliters (мл)
   * - "piece": pieces (шт)
   */
  baseGrams: number;
}

export interface ComponentIngredientWithDetails {
  id: number;
  componentId: number;
  ingredientId: number;
  baseGrams: number;
  ingredient: Ingredient;
}

export interface RecipeComponentInput {
  id?: number;
  name: string;
  sortOrder: number;
  ingredients: ComponentIngredientInput[];
}

export interface RecipeComponentWithDetails {
  id: number;
  recipeId: number;
  name: string;
  sortOrder: number;
  ingredients: ComponentIngredientWithDetails[];
}

export interface RecipeWithDetails {
  id: number;
  userId?: string;
  category: RecipeCategory;
  name: string;
  notes: string;
  baseDiameter: number;
  baseHeight: number;
  defaultMarkupPercent: number;
  portionsCount: number;
  finishedWeightGrams: number;
  createdAt: string;
  components: RecipeComponentWithDetails[];
}

export interface RecipeInput {
  category?: RecipeCategory;
  name: string;
  notes?: string;
  baseDiameter: number;
  baseHeight: number;
  defaultMarkupPercent: number;
  portionsCount: number;
  finishedWeightGrams: number;
  components: RecipeComponentInput[];
}

export interface ProcurementPlanItem {
  recipe_id: number;
  diameter: number;
  quantity: number;
}

export interface ProcurementPlan {
  id: number;
  userId?: string;
  name: string;
  itemsJson: ProcurementPlanItem[];
  updatedAt: string;
}

export type CurrencyCode = "UAH" | "USD" | "EUR" | "PLN";

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  label: string;
  position: "after" | "before";
}

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  UAH: { code: "UAH", symbol: "грн", label: "Українська гривня (грн)", position: "after" },
  USD: { code: "USD", symbol: "$", label: "Долар США ($)", position: "before" },
  EUR: { code: "EUR", symbol: "€", label: "Євро (€)", position: "before" },
  PLN: { code: "PLN", symbol: "zł", label: "Польський злотий (zł)", position: "after" },
};

export const DIAMETERS = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21,
  22, 23, 24, 25, 26, 27, 28, 29, 30,
] as const;

export const SUBSCRIPTION_STARS_PRICE = 500;
export const SUBSCRIPTION_DURATION_DAYS = 30;
export const TRIAL_DURATION_DAYS = 3;

export type AccessStatus =
  | "admin"
  | "unlimited"
  | "active"
  | "trial"
  | "expired";

export interface UserRecord {
  id: number;
  telegramId: string;
  username: string | null;
  firstName: string | null;
  trialEndsAt: string;
  subscriptionEndsAt: string | null;
  isUnlimited: boolean;
  createdAt: string;
}

export interface UserAccessInfo {
  telegramId: string;
  username: string | null;
  firstName: string | null;
  isAdmin: boolean;
  isUnlimited: boolean;
  hasAccess: boolean;
  status: AccessStatus;
  trialEndsAt: string;
  subscriptionEndsAt: string | null;
  trialDaysLeft: number;
  subscriptionDaysLeft: number;
}

export interface PaymentRecord {
  id: number;
  telegramId: string;
  amountStars: number;
  daysAdded: number;
  telegramPaymentChargeId: string;
  createdAt: string;
  username?: string | null;
  firstName?: string | null;
}

export interface AdminUserView extends UserRecord {
  isAdmin: boolean;
  hasAccess: boolean;
  status: AccessStatus;
}
