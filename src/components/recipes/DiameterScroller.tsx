"use client";

import React, { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DIAMETERS } from "@/types/pastry";
import { hapticImpact } from "@/lib/telegram";

interface DiameterScrollerProps {
  selectedDiameter: number;
  baseDiameter: number;
  coefficient: number;
  onSelect: (diameter: number) => void;
}

export function DiameterScroller({
  selectedDiameter,
  baseDiameter,
  coefficient,
  onSelect,
}: DiameterScrollerProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Map<number, HTMLButtonElement | null>>(new Map());
  const didInitialScroll = useRef(false);

  // Desktop mouse drag-to-scroll state
  const dragState = useRef<{
    isDown: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({ isDown: false, startX: 0, startScrollLeft: 0, moved: false });

  // Center the active diameter smoothly whenever the recipe opens or diameter changes
  useEffect(() => {
    const targetBtn = buttonRefs.current.get(selectedDiameter);
    if (!targetBtn) return;

    const behavior: ScrollBehavior = didInitialScroll.current
      ? "smooth"
      : "smooth";
    const raf = window.requestAnimationFrame(() => {
      targetBtn.scrollIntoView({
        inline: "center",
        block: "nearest",
        behavior,
      });
      didInitialScroll.current = true;
    });

    return () => window.cancelAnimationFrame(raf);
  }, [selectedDiameter, baseDiameter]);

  function scrollByOffset(delta: number) {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: "smooth" });
  }

  function handleWheel(e: React.WheelEvent<HTMLDivElement>) {
    const el = scrollRef.current;
    if (!el) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
    }
  }

  function handleMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    const el = scrollRef.current;
    if (!el || e.button !== 0) return;
    dragState.current = {
      isDown: true,
      startX: e.pageX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
  }

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const el = scrollRef.current;
    if (!el || !dragState.current.isDown) return;
    const dx = e.pageX - dragState.current.startX;
    if (Math.abs(dx) > 6) {
      dragState.current.moved = true;
      el.scrollLeft = dragState.current.startScrollLeft - dx;
    }
  }

  function handleMouseUpOrLeave() {
    dragState.current.isDown = false;
    window.setTimeout(() => {
      dragState.current.moved = false;
    }, 0);
  }

  return (
    <div className="sticky top-[56px] md:top-2 z-20 -mx-4 px-4 py-3 bg-[var(--app-bg)]/92 backdrop-blur-xl border-y border-[var(--app-border)] md:mx-0 md:rounded-[20px] md:border md:bg-[var(--app-card)]/95 md:shadow-[var(--app-shadow-card)]">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-extrabold tracking-[-0.01em]">
          Перерахунок під діаметр (1–30 см)
        </span>
        <span className="rounded-full bg-[var(--app-accent-soft)] px-2.5 py-0.5 text-xs font-extrabold tabular-nums text-[var(--app-accent)]">
          Ø {selectedDiameter} см · ×{coefficient.toFixed(2)}
        </span>
      </div>

      <div className="relative flex items-center gap-1.5">
        {/* Desktop left scroll button */}
        <button
          type="button"
          onClick={() => scrollByOffset(-240)}
          aria-label="Прокрутити діаметри ліворуч"
          className="hidden sm:flex h-10 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-hint)] hover:border-[var(--app-border-strong)] hover:text-[var(--app-text)] active:scale-95 transition-all cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {/* Horizontal swipeable / scrollable diameter strip */}
        <div
          ref={scrollRef}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUpOrLeave}
          onMouseLeave={handleMouseUpOrLeave}
          className="flex flex-1 flex-nowrap gap-1.5 overflow-x-auto no-scrollbar touch-pan-x select-none py-0.5 px-0.5 cursor-grab active:cursor-grabbing"
        >
          {DIAMETERS.map((d) => {
            const active = selectedDiameter === d;
            const isBase = d === baseDiameter;
            return (
              <button
                key={d}
                ref={(node) => {
                  buttonRefs.current.set(d, node);
                }}
                type="button"
                onClick={() => {
                  if (dragState.current.moved) return;
                  hapticImpact("light");
                  onSelect(d);
                }}
                className={`relative shrink-0 min-w-[44px] h-11 min-h-[44px] rounded-[13px] px-2.5 text-sm font-bold tabular-nums transition-all active:scale-[0.95] cursor-pointer ${
                  active
                    ? "bg-[var(--app-accent)] text-white shadow-[0_3px_10px_rgba(200,90,50,0.28)]"
                    : "bg-[var(--app-card)] text-[var(--app-text)] border border-[var(--app-border)] hover:border-[var(--app-border-strong)]"
                }`}
              >
                {d}
                {isBase && (
                  <span
                    className={`absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full ${
                      active ? "bg-white" : "bg-[var(--app-accent)]"
                    }`}
                    title="Базовий діаметр"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Desktop right scroll button */}
        <button
          type="button"
          onClick={() => scrollByOffset(240)}
          aria-label="Прокрутити діаметри праворуч"
          className="hidden sm:flex h-10 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-hint)] hover:border-[var(--app-border-strong)] hover:text-[var(--app-text)] active:scale-95 transition-all cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
