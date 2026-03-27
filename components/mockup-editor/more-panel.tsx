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

function getOptionLabel(item: string) {
  if (item === "Holographic") return "Holo"
  return item
}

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
    <div
      className={cn(
        "grid gap-2 rounded-[0.95rem] border border-slate-200/90 bg-[linear-gradient(180deg,#f9fafb_0%,#f3f5f7_100%)] p-2",
        cols === 3 ? "grid-cols-3" : "grid-cols-2"
      )}
    >
      {items.map((item) => (
        <button
          key={item}
          type="button"
          onClick={() => onSelect(item)}
          className={cn(
            "group flex min-h-[40px] items-center justify-between gap-2 rounded-[0.9rem] border px-2.5 py-2 text-left text-[12px] transition-all duration-150",
            selected.has(item)
              ? "border-slate-950 bg-white text-slate-950 shadow-[0_10px_24px_rgba(15,23,42,0.08)]"
              : "border-slate-200 bg-white/88 text-slate-700 hover:border-slate-300 hover:bg-white"
          )}
        >
          <span className="pr-1 text-[12px] font-medium leading-4 tracking-[-0.01em]">
            {getOptionLabel(item)}
          </span>
          <span
            className={cn(
              "flex size-4 shrink-0 items-center justify-center rounded-full border transition-all duration-150",
              selected.has(item)
                ? "border-slate-950 bg-slate-950 text-white shadow-[0_4px_10px_rgba(15,23,42,0.18)]"
                : "border-slate-300 bg-white text-transparent group-hover:border-slate-400"
            )}
          >
            <Check className="size-2.5" />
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
    <section className="space-y-1.5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">{title}</p>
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
      <div className="px-4 pb-2.5 pt-3.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="space-y-0.5">
            <h2 className="text-[1rem] font-semibold tracking-[-0.03em] text-slate-950">Finish</h2>
            <p className="max-w-[14rem] text-[12px] leading-4.5 text-slate-500">
              One choice per category. Finish changes are shown only on the 3D label and top area.
            </p>
          </div>
          <button
            type="button"
            onClick={clearAllSelections}
            disabled={summary.length === 0}
            className="rounded-full border border-slate-200 bg-white px-2 py-1 text-[10px] font-medium text-slate-600 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Clear all
          </button>
        </div>
      </div>

      <ScrollArea className={EDITOR_PANEL_SCROLL_CLASS}>
        <div className="space-y-3 px-4 pb-4">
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
          <div className="overflow-hidden rounded-[0.95rem] border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => onSummaryOpenChange(!summaryOpen)}
              className="flex w-full items-center justify-between px-3 py-2.5 text-[12px] font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <span>
                Finish breakdown
                {summary.length > 0 && (
                  <span className="ml-1.5 rounded-full bg-slate-950 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                    {summary.length}
                  </span>
                )}
              </span>
              <ChevronDown
                className={cn("size-4 text-slate-400 transition-transform", summaryOpen && "rotate-180")}
              />
            </button>
            {summaryOpen && (
              <div className="border-t border-slate-200 bg-slate-50 px-3 pb-2.5 pt-2">
                {summary.length === 0 ? (
                  <p className="text-[11px] text-slate-400">No finish options selected yet.</p>
                ) : (
                  <div className="space-y-1">
                    {summary.map((item) => (
                      <div
                        key={item}
                        className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2 py-1 text-[10px] font-medium text-slate-600"
                      >
                        <span className="flex size-3 items-center justify-center rounded-full bg-slate-950 text-white">
                          <Check className="size-2" />
                        </span>
                        <span>{item}</span>
                      </div>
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
