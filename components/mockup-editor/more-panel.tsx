"use client"

import { useMemo } from "react"
import { Check, ChevronDown } from "lucide-react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import {
  applyExclusiveExtraFinishSelection,
  applyExclusiveFinishSelection,
  applyExclusiveStickerMaterialSelection,
  EXTRA_FINISH_OPTIONS,
  LABEL_FINISH_OPTIONS,
  STICKER_MATERIAL_OPTIONS,
} from "@/lib/label-finish"
import { EDITOR_PANEL_FRAME_CLASS, EDITOR_PANEL_SCROLL_CLASS } from "./panel-shell"

function OptionGrid({
  items,
  selected,
  onSelect,
  cols = 2,
}: {
  items: string[]
  selected: Set<string>
  onSelect: (item: string) => void
  cols?: 2 | 3
}) {
  return (
    <div className={cn("grid gap-x-4 gap-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3", cols === 3 ? "grid-cols-3" : "grid-cols-2")}>
      {items.map((item) => (
        <button
          key={item}
          type="button"
          onClick={() => onSelect(item)}
          className={cn(
            "flex min-h-[44px] items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-sm transition",
            selected.has(item)
              ? "border-slate-950 bg-white text-slate-950 shadow-sm"
              : "border-slate-200 bg-white/70 text-slate-700 hover:bg-white"
          )}
        >
          <span>{item}</span>
          <span
            className={cn(
              "flex size-5 items-center justify-center rounded-full border",
              selected.has(item)
                ? "border-slate-950 bg-slate-950 text-white"
                : "border-slate-300 bg-transparent text-transparent"
            )}
          >
            <Check className="size-3" />
          </span>
        </button>
      ))}
    </div>
  )
}

function Section({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">{title}</p>
      {children}
    </section>
  )
}

export function MorePanel({
  labelFinishes: selectedLabelFinishes,
  extraFinishes: selectedExtraFinishes,
  stickerMaterials: selectedStickerMaterials,
  summaryOpen,
  onSummaryOpenChange,
  onLabelFinishesChange,
  onExtraFinishesChange,
  onStickerMaterialsChange,
}: {
  labelFinishes: string[]
  extraFinishes: string[]
  stickerMaterials: string[]
  summaryOpen: boolean
  onSummaryOpenChange: (open: boolean) => void
  onLabelFinishesChange: (finishes: string[]) => void
  onExtraFinishesChange: (finishes: string[]) => void
  onStickerMaterialsChange: (materials: string[]) => void
}) {
  const labelSelection = useMemo(() => new Set(selectedLabelFinishes), [selectedLabelFinishes])
  const extraSelection = useMemo(() => new Set(selectedExtraFinishes), [selectedExtraFinishes])
  const stickerSelection = useMemo(() => new Set(selectedStickerMaterials), [selectedStickerMaterials])

  const summary = useMemo(() => {
    return [
      ...Array.from(labelSelection),
      ...Array.from(extraSelection),
      ...Array.from(stickerSelection).map((item) => `${item} sticker`),
    ]
  }, [extraSelection, labelSelection, stickerSelection])

  const selectSingle = (
    state: Set<string>,
    onChange: (next: string[]) => void,
    item: string,
    resolver: (selected: string[], option: string, checked: boolean) => string[]
  ) => {
    onChange(resolver(Array.from(state), item, !state.has(item)))
  }

  const clearAllSelections = () => {
    onLabelFinishesChange([])
    onExtraFinishesChange([])
    onStickerMaterialsChange([])
  }

  return (
    <div className={EDITOR_PANEL_FRAME_CLASS}>
      <div className="px-4 pb-3 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[1.1rem] font-semibold tracking-[-0.02em] text-slate-950">Finish</h2>
            <p className="mt-1 text-sm text-slate-500">One choice per category. Effects show only on the print area and top area in 3D.</p>
          </div>
          <button
            type="button"
            onClick={clearAllSelections}
            disabled={summary.length === 0}
            className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Clear all
          </button>
        </div>
      </div>

      <ScrollArea className={EDITOR_PANEL_SCROLL_CLASS}>
        <div className="space-y-4 px-4 pb-4">
          <Section title="Label Finishes">
            <OptionGrid
              items={LABEL_FINISH_OPTIONS}
              selected={labelSelection}
              onSelect={(item) =>
                selectSingle(labelSelection, onLabelFinishesChange, item, applyExclusiveFinishSelection)
              }
            />
          </Section>

          <Section title="Extra Finishes">
            <OptionGrid
              items={EXTRA_FINISH_OPTIONS}
              selected={extraSelection}
              onSelect={(item) =>
                selectSingle(extraSelection, onExtraFinishesChange, item, applyExclusiveExtraFinishSelection)
              }
            />
          </Section>

          <Section title="Sticker Material">
            <OptionGrid
              items={STICKER_MATERIAL_OPTIONS}
              selected={stickerSelection}
              onSelect={(item) =>
                selectSingle(
                  stickerSelection,
                  onStickerMaterialsChange,
                  item,
                  applyExclusiveStickerMaterialSelection
                )
              }
              cols={3}
            />
          </Section>

          {/* Summary accordion */}
          <div className="overflow-hidden rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => onSummaryOpenChange(!summaryOpen)}
              className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <span>
                Finish breakdown
                {summary.length > 0 && (
                  <span className="ml-2 rounded-full bg-slate-950 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                    {summary.length}
                  </span>
                )}
              </span>
              <ChevronDown
                className={cn("size-4 text-slate-400 transition-transform", summaryOpen && "rotate-180")}
              />
            </button>
            {summaryOpen && (
              <div className="border-t border-slate-200 bg-slate-50 px-4 pb-3 pt-2">
                {summary.length === 0 ? (
                  <p className="text-xs text-slate-400">No finish options selected yet.</p>
                ) : (
                  <div className="space-y-1">
                    {summary.map((item) => (
                      <p key={item} className="text-xs text-slate-600">
                        {item}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

        </div>
      </ScrollArea>
    </div>
  )
}
