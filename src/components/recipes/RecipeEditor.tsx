"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CakeSlice,
  ChevronDown,
  ChevronUp,
  Croissant,
  Flame,
  Layers,
  Plus,
  Save,
  Scale,
  Search,
  Trash2,
} from "lucide-react";
import type {
  Ingredient,
  RecipeCategory,
  RecipeWithDetails,
} from "@/types/pastry";
import {
  calculateIngredientCost,
  calculateKbju,
  calculateRecipe,
  formatMoney,
  formatQuantity,
  formatWeight,
  getDiameterCoefficient,
  getPriceUnitLabel,
  getRecipeUnitLabel,
  roundQuantity,
} from "@/lib/calculations";
import { apiFetch } from "@/lib/api-client";
import {
  hapticImpact,
  hapticNotification,
  useTelegramBackButton,
} from "@/lib/telegram";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { IngredientFormModal } from "@/components/ingredients/IngredientFormModal";
import { DiameterScroller } from "@/components/recipes/DiameterScroller";

interface DraftIngredientLine {
  clientKey: string;
  ingredientId: number;
  baseGrams: string;
}

interface DraftComponent {
  clientKey: string;
  name: string;
  ingredients: DraftIngredientLine[];
}

const COMPONENT_PRESETS = [
  "Бісквіт",
  "Крем",
  "Начинка / Конфі",
  "Просочення",
  "Хрусткий шар",
  "Покриття",
];

function makeKey() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

interface RecipeEditorProps {
  recipeId?: number;
  initialCategory?: RecipeCategory;
}

export function RecipeEditor({
  recipeId,
  initialCategory = "cake",
}: RecipeEditorProps) {
  const router = useRouter();
  const { currency, showToast } = useApp();

  const defaultDiam = initialCategory === "pastry" ? 6 : 16;
  const defaultHeight = initialCategory === "pastry" ? 5 : 10;
  const defaultPortions = initialCategory === "pastry" ? 1 : 8;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [allIngredients, setAllIngredients] = useState<Ingredient[]>([]);

  // Form state (numeric fields kept as strings for smooth mobile typing/backspacing)
  const [category, setCategory] = useState<RecipeCategory>(initialCategory);
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState("");
  const [baseDiameterInput, setBaseDiameterInput] = useState(
    String(defaultDiam)
  );
  const [baseHeightInput, setBaseHeightInput] = useState(String(defaultHeight));
  const [markupInput, setMarkupInput] = useState("100");
  const [portionsInput, setPortionsInput] = useState(String(defaultPortions));
  const [finishedWeightInput, setFinishedWeightInput] = useState("0");

  const [components, setComponents] = useState<DraftComponent[]>([
    { clientKey: "init-1", name: "Бісквіт", ingredients: [] },
    { clientKey: "init-2", name: "Крем", ingredients: [] },
  ]);

  // Active preview diameter in top switcher (1..30)
  const [selectedDiameter, setSelectedDiameter] = useState(defaultDiam);
  const [showMetaSettings, setShowMetaSettings] = useState(!recipeId);

  // Ingredient picker modal
  const [pickerCompKey, setPickerCompKey] = useState<string | null>(null);
  const [pickerSearch, setPickerSearch] = useState("");
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);

  const baseDiameter = Math.min(
    100,
    Math.max(1, Math.round(parseFloat(baseDiameterInput) || defaultDiam))
  );
  const baseHeight = Math.min(
    60,
    Math.max(1, Math.round(parseFloat(baseHeightInput) || defaultHeight))
  );
  const markupPercent = Math.max(
    0,
    parseFloat(markupInput.replace(",", ".")) || 0
  );
  const portionsCount = Math.max(
    1,
    Math.round(parseFloat(portionsInput) || 1)
  );
  const finishedWeightGrams = Math.max(
    0,
    Math.round(parseFloat(finishedWeightInput) || 0)
  );

  const handleBack = useCallback(() => {
    hapticImpact("light");
    router.push(category === "pastry" ? "/?tab=pastry" : "/");
  }, [router, category]);

  useTelegramBackButton(handleBack);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [ingRes, recRes] = await Promise.all([
          apiFetch("/api/ingredients", { cache: "no-store" }),
          recipeId
            ? apiFetch(`/api/recipes/${recipeId}`, { cache: "no-store" })
            : Promise.resolve(null),
        ]);

        if (ingRes.ok) {
          const ings = (await ingRes.json()) as Ingredient[];
          if (mounted) setAllIngredients(Array.isArray(ings) ? ings : []);
        }

        if (recRes) {
          if (!recRes.ok) {
            showToast("Рецепт не знайдено", "error");
            router.push("/");
            return;
          }
          const rec = (await recRes.json()) as RecipeWithDetails;
          if (mounted) {
            const loadedCategory: RecipeCategory =
              rec.category === "pastry" ? "pastry" : "cake";
            const loadedDiam = Math.max(1, rec.baseDiameter || 16);
            setCategory(loadedCategory);
            setName(rec.name);
            setBaseDiameterInput(String(loadedDiam));
            setSelectedDiameter(Math.min(30, loadedDiam));
            setBaseHeightInput(String(rec.baseHeight || 10));
            setMarkupInput(String(rec.defaultMarkupPercent ?? 100));
            setPortionsInput(String(rec.portionsCount || 8));
            setFinishedWeightInput(String(rec.finishedWeightGrams || 0));
            setComponents(
              rec.components.length > 0
                ? rec.components.map((c) => ({
                    clientKey: `comp-${c.id}`,
                    name: c.name,
                    ingredients: c.ingredients.map((ci) => ({
                      clientKey: `ci-${ci.id}`,
                      ingredientId: ci.ingredientId,
                      baseGrams: String(ci.baseGrams),
                    })),
                  }))
                : [{ clientKey: makeKey(), name: "Бісквіт", ingredients: [] }]
            );
          }
        }
      } catch {
        showToast("Помилка завантаження даних", "error");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [recipeId, router, showToast]);

  const ingredientMap = useMemo(
    () => new Map(allIngredients.map((i) => [i.id, i])),
    [allIngredients]
  );

  // Build synthetic RecipeWithDetails for live calculation
  const liveRecipe = useMemo<RecipeWithDetails>(() => {
    return {
      id: recipeId ?? 0,
      category,
      name: name || (category === "pastry" ? "Нове тістечко" : "Новий торт"),
      baseDiameter,
      baseHeight,
      defaultMarkupPercent: markupPercent,
      portionsCount,
      finishedWeightGrams,
      createdAt: "",
      components: components.map((comp, cIdx) => ({
        id: cIdx + 1,
        recipeId: recipeId ?? 0,
        name: comp.name,
        sortOrder: cIdx,
        ingredients: comp.ingredients
          .map((line, lIdx) => {
            const ing = ingredientMap.get(line.ingredientId);
            if (!ing) return null;
            const g = parseFloat(line.baseGrams.replace(",", ".")) || 0;
            return {
              id: lIdx + 1,
              componentId: cIdx + 1,
              ingredientId: line.ingredientId,
              baseGrams: g,
              ingredient: ing,
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null),
      })),
    };
  }, [
    recipeId,
    category,
    name,
    baseDiameter,
    baseHeight,
    markupPercent,
    portionsCount,
    finishedWeightGrams,
    components,
    ingredientMap,
  ]);

  const calc = useMemo(
    () => calculateRecipe(liveRecipe, selectedDiameter, markupPercent),
    [liveRecipe, selectedDiameter, markupPercent]
  );

  const liveKbju = useMemo(() => {
    const items = calc.aggregated.map((a) => ({
      grams: a.totalWeightGrams,
      calories100g: a.ingredient.calories100g,
      protein100g: a.ingredient.protein100g,
      fat100g: a.ingredient.fat100g,
      carbs100g: a.ingredient.carbs100g,
    }));
    if (!items.some((i) => i.calories100g > 0)) return null;
    return calculateKbju(items, calc.estimatedFinishedWeightGrams, 150);
  }, [calc]);

  const coeff = getDiameterCoefficient(selectedDiameter, baseDiameter);

  function handleCategorySwitch(nextCategory: RecipeCategory) {
    if (nextCategory === category) return;
    hapticImpact("light");
    setCategory(nextCategory);

    // For brand-new recipes, adjust untouched default parameters sensibly
    if (!recipeId) {
      if (nextCategory === "pastry") {
        if (baseDiameterInput === "16") {
          setBaseDiameterInput("6");
          setSelectedDiameter(6);
        }
        if (baseHeightInput === "10") setBaseHeightInput("5");
        if (portionsInput === "8") setPortionsInput("1");
      } else {
        if (baseDiameterInput === "6") {
          setBaseDiameterInput("16");
          setSelectedDiameter(16);
        }
        if (baseHeightInput === "5") setBaseHeightInput("10");
        if (portionsInput === "1") setPortionsInput("8");
      }
    }
  }

  function addComponent(presetName?: string) {
    hapticImpact("light");
    setComponents((prev) => [
      ...prev,
      {
        clientKey: makeKey(),
        name: presetName || `Шар ${prev.length + 1}`,
        ingredients: [],
      },
    ]);
  }

  function updateComponentName(compKey: string, newName: string) {
    setComponents((prev) =>
      prev.map((c) => (c.clientKey === compKey ? { ...c, name: newName } : c))
    );
  }

  function moveComponent(index: number, direction: -1 | 1) {
    hapticImpact("light");
    setComponents((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  }

  function removeComponent(compKey: string) {
    hapticImpact("light");
    setComponents((prev) => prev.filter((c) => c.clientKey !== compKey));
  }

  function addIngredientToComponent(compKey: string, ingredient: Ingredient) {
    hapticImpact("light");
    setComponents((prev) =>
      prev.map((c) => {
        if (c.clientKey !== compKey) return c;
        return {
          ...c,
          ingredients: [
            ...c.ingredients,
            {
              clientKey: makeKey(),
              ingredientId: ingredient.id,
              baseGrams: "",
            },
          ],
        };
      })
    );
    setPickerCompKey(null);
    setPickerSearch("");
  }

  function updateLineGrams(compKey: string, lineKey: string, value: string) {
    setComponents((prev) =>
      prev.map((c) => {
        if (c.clientKey !== compKey) return c;
        return {
          ...c,
          ingredients: c.ingredients.map((l) =>
            l.clientKey === lineKey ? { ...l, baseGrams: value } : l
          ),
        };
      })
    );
  }

  function removeLine(compKey: string, lineKey: string) {
    hapticImpact("light");
    setComponents((prev) =>
      prev.map((c) => {
        if (c.clientKey !== compKey) return c;
        return {
          ...c,
          ingredients: c.ingredients.filter((l) => l.clientKey !== lineKey),
        };
      })
    );
  }

  async function handleSave() {
    if (!name.trim()) {
      setNameError(
        category === "pastry"
          ? "Вкажіть назву тістечка"
          : "Вкажіть назву торта або десерту"
      );
      showToast("Введіть назву рецепту", "error");
      setShowMetaSettings(true);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        category,
        name: name.trim(),
        baseDiameter,
        baseHeight,
        defaultMarkupPercent: Number.isFinite(markupPercent)
          ? markupPercent
          : 100,
        portionsCount,
        finishedWeightGrams,
        components: components.map((c, idx) => ({
          name: c.name.trim() || `Шар ${idx + 1}`,
          sortOrder: idx,
          ingredients: c.ingredients.map((l) => ({
            ingredientId: l.ingredientId,
            baseGrams: parseFloat(l.baseGrams.replace(",", ".")) || 0,
          })),
        })),
      };

      const url = recipeId ? `/api/recipes/${recipeId}` : "/api/recipes";
      const method = recipeId ? "PUT" : "POST";

      const res = await apiFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Помилка збереження");
      }

      hapticNotification("success");
      showToast("Техкарту збережено", "success");
      if (!recipeId && data.id) {
        router.replace(`/recipes/${data.id}`);
      }
    } catch (err) {
      hapticNotification("error");
      showToast(
        err instanceof Error ? err.message : "Не вдалося зберегти",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!recipeId) return;
    hapticImpact("medium");
    if (!window.confirm(`Видалити техкарту «${name}»?`)) return;

    setDeleting(true);
    try {
      const res = await apiFetch(`/api/recipes/${recipeId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      hapticNotification("success");
      showToast("Техкарту видалено", "success");
      router.push(category === "pastry" ? "/?tab=pastry" : "/");
    } catch {
      hapticNotification("error");
      showToast("Не вдалося видалити техкарту", "error");
      setDeleting(false);
    }
  }

  const pickerFiltered = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return allIngredients;
    return allIngredients.filter((i) => i.name.toLowerCase().includes(q));
  }, [allIngredients, pickerSearch]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-11 w-full rounded-2xl skeleton-shimmer" />
        <Card className="p-4.5 space-y-3">
          <div className="h-11 w-full rounded-[14px] skeleton-shimmer" />
          <div className="h-10 w-full rounded-[12px] skeleton-shimmer" />
        </Card>
        <Card className="p-4.5">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="h-18 rounded-[14px] skeleton-shimmer" />
            <div className="h-18 rounded-[14px] skeleton-shimmer" />
            <div className="h-18 rounded-[14px] skeleton-shimmer" />
          </div>
        </Card>
        <Card className="p-4.5 space-y-3">
          <div className="h-10 w-48 rounded-xl skeleton-shimmer" />
          <div className="h-14 w-full rounded-xl skeleton-shimmer" />
          <div className="h-14 w-full rounded-xl skeleton-shimmer" />
        </Card>
      </div>
    );
  }

  const isPastry = category === "pastry";

  return (
    <div className="space-y-4 pb-6">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[13px] px-3 py-2 text-sm font-bold text-[var(--app-hint)] hover:bg-[var(--app-subtle)] hover:text-[var(--app-text)] active:scale-[0.97] transition-all cursor-pointer -ml-2"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2.2} />
          <span>{isPastry ? "Тістечка" : "Торти"}</span>
        </button>

        <div className="flex items-center gap-2">
          {recipeId && (
            <Button
              type="button"
              variant="destructive"
              size="icon"
              disabled={deleting}
              onClick={handleDelete}
              aria-label="Видалити рецепт"
            >
              <Trash2 className="h-4 w-4" strokeWidth={2} />
            </Button>
          )}
          <Button
            type="button"
            onClick={handleSave}
            disabled={saving}
            size="sm"
            className="px-4.5"
          >
            <Save className="h-4 w-4" strokeWidth={2.1} />
            <span>{saving ? "Збереження..." : "Зберегти"}</span>
          </Button>
        </div>
      </div>

      {/* Cake / Pastry Category + Name + Base Settings Card */}
      <Card className="p-4.5 space-y-3.5">
        {/* Category Switcher */}
        <div className="grid grid-cols-2 gap-1.5 rounded-[14px] bg-[var(--app-subtle)] p-1 border border-[var(--app-border)]">
          <button
            type="button"
            onClick={() => handleCategorySwitch("cake")}
            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-[10px] py-1.5 text-xs font-bold transition-all cursor-pointer ${
              !isPastry
                ? "bg-[var(--app-card)] text-[var(--app-accent)] shadow-[0_1px_4px_rgba(42,30,23,0.08)]"
                : "text-[var(--app-hint)] hover:text-[var(--app-text)]"
            }`}
          >
            <CakeSlice className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Торт</span>
          </button>
          <button
            type="button"
            onClick={() => handleCategorySwitch("pastry")}
            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-[10px] py-1.5 text-xs font-bold transition-all cursor-pointer ${
              isPastry
                ? "bg-[var(--app-card)] text-[var(--app-accent)] shadow-[0_1px_4px_rgba(42,30,23,0.08)]"
                : "text-[var(--app-hint)] hover:text-[var(--app-text)]"
            }`}
          >
            <Croissant className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Тістечко</span>
          </button>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--app-hint)] mb-1.5">
            {isPastry ? "Назва тістечка / десерту" : "Назва торта / десерту"}
          </label>
          <Input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError("");
            }}
            placeholder={
              isPastry
                ? "Наприклад: Мусове тістечко манго-маракуя"
                : "Наприклад: Медовик класичний"
            }
            error={nameError}
            className="text-[16px] font-bold tracking-[-0.01em]"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            hapticImpact("light");
            setShowMetaSettings((v) => !v);
          }}
          className="flex w-full min-h-[44px] items-center justify-between gap-2 rounded-[14px] bg-[var(--app-subtle)] px-3.5 py-2.5 text-left text-xs font-semibold text-[var(--app-hint)] hover:bg-[#eee5d8] transition-colors cursor-pointer"
        >
          <span className="tabular-nums leading-snug">
            База Ø {baseDiameter} см · висота {baseHeight} см · {portionsCount}{" "}
            порц. · націнка {markupPercent}%
          </span>
          {showMetaSettings ? (
            <ChevronUp className="h-4 w-4 shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" />
          )}
        </button>

        {showMetaSettings && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
            <div>
              <label className="block text-[11px] font-bold text-[var(--app-hint)] mb-1">
                Базовий діаметр (1–30)
              </label>
              <Input
                type="number"
                inputMode="numeric"
                min="1"
                max="30"
                value={baseDiameterInput}
                onChange={(e) => {
                  const raw = e.target.value;
                  setBaseDiameterInput(raw);
                  const parsed = Math.round(parseFloat(raw));
                  if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 30) {
                    setSelectedDiameter(parsed);
                  }
                }}
                onBlur={() => {
                  const clamped = Math.min(30, Math.max(1, baseDiameter));
                  setBaseDiameterInput(String(clamped));
                  if (!recipeId) setSelectedDiameter(clamped);
                }}
                suffix="см"
                className="tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[var(--app-hint)] mb-1">
                Висота
              </label>
              <Input
                type="number"
                inputMode="numeric"
                min="1"
                max="40"
                value={baseHeightInput}
                onChange={(e) => setBaseHeightInput(e.target.value)}
                onBlur={() => setBaseHeightInput(String(baseHeight))}
                suffix="см"
                className="tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[var(--app-hint)] mb-1">
                Націнка
              </label>
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                value={markupInput}
                onChange={(e) => setMarkupInput(e.target.value)}
                onBlur={() => setMarkupInput(String(markupPercent))}
                suffix="%"
                className="tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[var(--app-hint)] mb-1">
                Порцій (база Ø)
              </label>
              <Input
                type="number"
                inputMode="numeric"
                min="1"
                value={portionsInput}
                onChange={(e) => setPortionsInput(e.target.value)}
                onBlur={() => setPortionsInput(String(portionsCount))}
                suffix="шт"
                className="tabular-nums"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-[11px] font-bold text-[var(--app-hint)] mb-1">
                Вага готового виробу (0 = автосума)
              </label>
              <Input
                type="number"
                inputMode="numeric"
                min="0"
                value={finishedWeightInput}
                onChange={(e) => setFinishedWeightInput(e.target.value)}
                onBlur={() =>
                  setFinishedWeightInput(String(finishedWeightGrams))
                }
                placeholder="0 (авто)"
                suffix="г"
                className="tabular-nums"
              />
            </div>
          </div>
        )}
      </Card>

      {/* Sticky 1–30 cm Horizontal Auto-Centering Diameter Scroller */}
      <DiameterScroller
        selectedDiameter={selectedDiameter}
        baseDiameter={baseDiameter}
        coefficient={coeff}
        onSelect={setSelectedDiameter}
      />

      {/* Live Cost, Profit & Weight KPI Card */}
      <Card className="p-4.5 space-y-3.5">
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-[16px] bg-[var(--app-bg)] border border-[var(--app-border)] p-3">
            <div className="text-[10.5px] font-bold uppercase tracking-[0.04em] text-[var(--app-hint)]">
              Собівартість
            </div>
            <div className="mt-1 text-[15px] sm:text-lg font-extrabold tabular-nums">
              {formatMoney(calc.totalCost, currency)}
            </div>
          </div>

          <div className="rounded-[16px] bg-[var(--app-accent-soft)] border border-[var(--app-accent)]/15 p-3">
            <div className="text-[10.5px] font-bold uppercase tracking-[0.04em] text-[var(--app-accent)]">
              Продаж (+{markupPercent}%)
            </div>
            <div className="mt-1 text-[15px] sm:text-lg font-extrabold tabular-nums text-[var(--app-accent)]">
              {formatMoney(calc.sellingPrice, currency)}
            </div>
          </div>

          <div className="rounded-[16px] bg-[var(--app-success-soft)] border border-[var(--app-success)]/15 p-3">
            <div className="text-[10.5px] font-bold uppercase tracking-[0.04em] text-[var(--app-success)]">
              Прибуток
            </div>
            <div className="mt-1 text-[15px] sm:text-lg font-extrabold tabular-nums text-[var(--app-success)]">
              {formatMoney(calc.netProfit, currency)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--app-border)] pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--app-warning-soft)] px-2.5 py-1 font-bold tabular-nums text-[var(--app-warning)]">
              <Scale className="h-3.5 w-3.5" strokeWidth={2} />
              {formatWeight(calc.estimatedFinishedWeightGrams)}
            </span>
            <span className="inline-flex items-center rounded-full bg-[var(--app-subtle)] px-2.5 py-1 font-semibold tabular-nums text-[var(--app-text)]">
              <span className="text-[var(--app-hint)] mr-1">За 1 кг:</span>
              {formatMoney(calc.pricePerKg, currency)}
            </span>
            <span className="inline-flex items-center rounded-full bg-[var(--app-subtle)] px-2.5 py-1 font-semibold tabular-nums text-[var(--app-text)]">
              <span className="text-[var(--app-hint)] mr-1">
                1 порц. ({calc.scaledPortionsCount}):
              </span>
              {formatMoney(calc.pricePerPortion, currency)}
            </span>
          </div>

          {recipeId && (
            <Link
              href={`/calculators?tab=kbju&recipeId=${recipeId}&diameter=${selectedDiameter}`}
              onClick={() => hapticImpact("light")}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--app-kbju-soft)] px-3 py-1 text-xs font-bold tabular-nums text-[var(--app-kbju)] hover:brightness-95 transition-all"
            >
              <Flame className="h-3.5 w-3.5" strokeWidth={2.1} />
              <span>
                {liveKbju && liveKbju.per100g.calories > 0
                  ? `${liveKbju.per100g.calories} ккал / 100г`
                  : "КБЖВ"}
              </span>
            </Link>
          )}
        </div>
      </Card>

      {/* Dynamic Components (Layers) */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-2 pt-1">
          <h2 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.06em] text-[var(--app-hint)]">
            <Layers
              className="h-4 w-4 text-[var(--app-accent)]"
              strokeWidth={2}
            />
            <span>
              {isPastry ? "Компоненти тістечка" : "Компоненти торта"}
            </span>
          </h2>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => addComponent()}
          >
            <Plus className="h-4 w-4" strokeWidth={2.2} />
            <span>Додати шар</span>
          </Button>
        </div>

        {components.map((comp, compIndex) => {
          const calculatedComp = calc.components[compIndex];
          return (
            <Card key={comp.clientKey} className="overflow-hidden">
              {/* Component Header */}
              <div className="flex items-center gap-2 border-b border-[var(--app-border)] bg-[var(--app-bg)]/80 px-3.5 py-2.5">
                <Input
                  value={comp.name}
                  onChange={(e) =>
                    updateComponentName(comp.clientKey, e.target.value)
                  }
                  placeholder="Назва компонента (напр. Бісквіт)"
                  className="flex-1 font-bold text-sm bg-[var(--app-card)]"
                />
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={compIndex === 0}
                    onClick={() => moveComponent(compIndex, -1)}
                    aria-label="Вище"
                    className="flex h-11 w-10 min-h-[44px] items-center justify-center rounded-xl text-[var(--app-hint)] hover:bg-[var(--app-card)] disabled:opacity-30 active:scale-95 transition-all cursor-pointer"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={compIndex === components.length - 1}
                    onClick={() => moveComponent(compIndex, 1)}
                    aria-label="Нижче"
                    className="flex h-11 w-10 min-h-[44px] items-center justify-center rounded-xl text-[var(--app-hint)] hover:bg-[var(--app-card)] disabled:opacity-30 active:scale-95 transition-all cursor-pointer"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeComponent(comp.clientKey)}
                    aria-label="Видалити шар"
                    className="flex h-11 w-10 min-h-[44px] items-center justify-center rounded-xl text-[var(--app-danger)] hover:bg-[var(--app-danger-soft)] active:scale-95 transition-all cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Ingredient Lines */}
              <div className="divide-y divide-[var(--app-border)]">
                {comp.ingredients.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs font-medium text-[var(--app-hint)]">
                    У цьому шарі поки немає інгредієнтів — додайте кнопкою нижче
                  </div>
                ) : (
                  comp.ingredients.map((line) => {
                    const ing = ingredientMap.get(line.ingredientId);
                    if (!ing) return null;
                    const unitType = ing.unitType ?? "weight";
                    const recipeUnit = getRecipeUnitLabel(unitType);
                    const priceUnit = getPriceUnitLabel(unitType);
                    const baseQty =
                      parseFloat(line.baseGrams.replace(",", ".")) || 0;
                    const scaledQty = baseQty * coeff;
                    const lineCost = calculateIngredientCost(scaledQty, ing);

                    return (
                      <div
                        key={line.clientKey}
                        className="flex items-center gap-2.5 px-3.5 py-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[14px] font-semibold">
                            {ing.name}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11.5px] tabular-nums text-[var(--app-hint)]">
                            <span>
                              {formatMoney(ing.pricePerKg, currency)}/{priceUnit}
                            </span>
                            {unitType === "piece" && ing.unitWeightGrams > 0 && (
                              <span>· 1 шт ≈ {ing.unitWeightGrams} г</span>
                            )}
                            {selectedDiameter !== baseDiameter && (
                              <span className="font-bold text-[var(--app-accent)]">
                                → {roundQuantity(scaledQty, unitType)}{" "}
                                {recipeUnit} на Ø{selectedDiameter}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="any"
                            value={line.baseGrams}
                            onChange={(e) =>
                              updateLineGrams(
                                comp.clientKey,
                                line.clientKey,
                                e.target.value
                              )
                            }
                            placeholder="0"
                            suffix={recipeUnit}
                            wrapperClassName="w-25"
                            className="text-right font-bold tabular-nums"
                          />

                          <div className="w-18 text-right text-xs font-extrabold tabular-nums text-[var(--app-text)]">
                            {formatMoney(lineCost, currency)}
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              removeLine(comp.clientKey, line.clientKey)
                            }
                            aria-label="Прибрати інгредієнт"
                            className="flex h-11 w-9 min-h-[44px] items-center justify-center rounded-xl text-[var(--app-hint)] hover:bg-[var(--app-danger-soft)] hover:text-[var(--app-danger)] active:scale-95 transition-all cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Component Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--app-border)] bg-[var(--app-bg)]/50 px-3.5 py-2.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-[var(--app-accent)] hover:bg-[var(--app-accent-soft)] px-3"
                  onClick={() => {
                    hapticImpact("light");
                    setPickerSearch("");
                    setPickerCompKey(comp.clientKey);
                  }}
                >
                  <Plus className="h-4 w-4" strokeWidth={2.3} />
                  <span>Додати інгредієнт</span>
                </Button>

                <div className="text-xs tabular-nums text-[var(--app-hint)]">
                  Разом шар:{" "}
                  <strong className="font-bold text-[var(--app-text)]">
                    {formatWeight(calculatedComp?.totalGrams ?? 0)}
                  </strong>{" "}
                  ·{" "}
                  <strong className="font-extrabold text-[var(--app-accent)]">
                    {formatMoney(calculatedComp?.totalCost ?? 0, currency)}
                  </strong>
                </div>
              </div>
            </Card>
          );
        })}

        {/* Quick Preset Chips for Adding Layers */}
        <div className="flex flex-wrap gap-2">
          {COMPONENT_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => addComponent(preset)}
              className="min-h-[40px] rounded-full border border-dashed border-[var(--app-border-strong)] bg-[var(--app-card)]/70 px-3.5 py-1.5 text-xs font-bold text-[var(--app-hint)] hover:border-[var(--app-accent)] hover:bg-[var(--app-accent-soft)] hover:text-[var(--app-accent)] active:scale-[0.97] transition-all cursor-pointer"
            >
              + {preset}
            </button>
          ))}
        </div>
      </div>

      {/* Consolidated Summary Table */}
      {calc.aggregated.length > 0 && (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--app-border)] bg-[var(--app-bg)]/60 px-4.5 py-3.5">
            <div>
              <h3 className="text-[15px] font-extrabold tracking-[-0.01em]">
                {isPastry ? "Зведення по тістечку" : "Зведення по торту"}
              </h3>
              <p className="text-[11.5px] font-medium text-[var(--app-hint)]">
                Загальна витрата кожного продукту на Ø {selectedDiameter} см
              </p>
            </div>
            <span className="rounded-full bg-[var(--app-warning-soft)] px-3 py-1 text-xs font-extrabold tabular-nums text-[var(--app-warning)]">
              {formatWeight(calc.totalRawWeightGrams)}
            </span>
          </div>

          <div className="divide-y divide-[var(--app-border)]">
            {calc.aggregated.map((item) => (
              <div
                key={item.ingredientId}
                className="flex items-center justify-between gap-3 px-4.5 py-3 text-sm"
              >
                <span className="truncate font-semibold">{item.name}</span>
                <div className="flex items-center gap-3 shrink-0 tabular-nums">
                  <span className="font-bold text-[var(--app-text)]">
                    {formatQuantity(item.totalGrams, item.unitType)}
                  </span>
                  <span className="w-22 text-right text-xs font-extrabold text-[var(--app-accent)]">
                    {formatMoney(item.totalCost, currency)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Ingredient Picker Bottom Sheet / Modal */}
      <Modal
        open={pickerCompKey !== null}
        onClose={() => setPickerCompKey(null)}
        title="Обрати інгредієнт"
        subtitle="З вашого складу або створіть новий продукт одразу"
      >
        <div className="space-y-3 pb-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-hint)]"
              strokeWidth={1.9}
            />
            <Input
              value={pickerSearch}
              onChange={(e) => setPickerSearch(e.target.value)}
              placeholder="Знайти продукт..."
              className="pl-10"
              autoFocus
            />
          </div>

          <Button
            type="button"
            variant="secondary"
            className="w-full justify-center border border-dashed border-[var(--app-accent)]/50 bg-[var(--app-accent-soft)]/70 text-[var(--app-accent)] hover:bg-[var(--app-accent-soft)]"
            onClick={() => {
              hapticImpact("light");
              setQuickCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" strokeWidth={2.3} />
            <span>
              {pickerSearch.trim()
                ? `Створити «${pickerSearch.trim()}» на складі`
                : "Створити новий продукт на складі"}
            </span>
          </Button>

          {allIngredients.length === 0 ? (
            <p className="py-5 text-center text-xs font-medium text-[var(--app-hint)] leading-relaxed">
              На складі поки немає продуктів. Натисніть кнопку вище, щоб додати
              перший продукт прямо зараз.
            </p>
          ) : pickerFiltered.length === 0 ? (
            <p className="py-5 text-center text-xs font-medium text-[var(--app-hint)]">
              Продукт не знайдено — ви можете створити його кнопкою вище.
            </p>
          ) : (
            <div className="max-h-72 overflow-y-auto divide-y divide-[var(--app-border)] rounded-[16px] border border-[var(--app-border)]">
              {pickerFiltered.map((ing) => (
                <button
                  key={ing.id}
                  type="button"
                  onClick={() => {
                    if (pickerCompKey) {
                      addIngredientToComponent(pickerCompKey, ing);
                    }
                  }}
                  className="flex w-full min-h-[48px] items-center justify-between px-4 py-3 text-left hover:bg-[var(--app-subtle)] active:bg-[var(--app-accent-soft)]/60 transition-colors cursor-pointer"
                >
                  <span className="text-sm font-semibold truncate pr-2">
                    {ing.name}
                  </span>
                  <span className="shrink-0 rounded-full bg-[var(--app-accent-soft)] px-2.5 py-0.5 text-xs font-extrabold tabular-nums text-[var(--app-accent)]">
                    {formatMoney(ing.pricePerKg, currency)}/
                    {getPriceUnitLabel(ing.unitType)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* Quick Create Ingredient right inside Tech Card */}
      <IngredientFormModal
        open={quickCreateOpen}
        onClose={() => setQuickCreateOpen(false)}
        initialName={pickerSearch.trim()}
        onSaved={(created) => {
          setAllIngredients((prev) =>
            [...prev, created].sort((a, b) => a.name.localeCompare(b.name, "uk"))
          );
          if (pickerCompKey) {
            addIngredientToComponent(pickerCompKey, created);
          }
        }}
      />
    </div>
  );
}
