"use client"

import { useMemo } from "react"
import { ChevronDown } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import { EDITOR_PANEL_FRAME_CLASS, EDITOR_PANEL_SCROLL_CLASS } from "./panel-shell"

const AVAILABLE_LABEL_FINISHES = [
  "Gloss UV",
  "Gloss Laminated",
  "Drip Off",
  "Softouch Lamination",
  "Matte Lamination",
  "Spot Gloss",
  "Gloss",
]

const AVAILABLE_EXTRA_FINISHES = ["3D Raised UV", "Spot Foil"]

const AVAILABLE_STICKER_MATERIALS = ["Holographic", "Silver", "White", "Vinyl", "Clear", "Paper", "Matte"]

function OptionGrid({
  items,
  selected,
  onToggle,
  cols = 2,
}: {
  items: string[]
  selected: Set<string>
  onToggle: (item: string) => void
  cols?: 2 | 3
}) {
  return (
    <div className={cn("grid gap-x-4 gap-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3", cols === 3 ? "grid-cols-3" : "grid-cols-2")}>
      {items.map((item) => (
        <label key={item} className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
          <Checkbox
            checked={selected.has(item)}
            onCheckedChange={() => onToggle(item)}
            className="data-[state=checked]:border-slate-950 data-[state=checked]:bg-slate-950"
          />
          <span>{item}</span>
        </label>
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

  const toggle = (state: Set<string>, onChange: (next: string[]) => void, item: string) => {
    const next = new Set(state)
    if (next.has(item)) next.delete(item)
    else next.add(item)
    onChange(Array.from(next))
  }

  const totalSelections = summary.length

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
            <p className="mt-1 text-sm text-slate-500">Final print treatments and sticker stock.</p>
          </div>
          <button
            type="button"
            onClick={clearAllSelections}
            disabled={totalSelections === 0}
            className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Clear all
          </button>
        </div>
      </div>

      <ScrollArea className={EDITOR_PANEL_SCROLL_CLASS}>
        <div className="space-y-4 px-4 pb-4">
          <section className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Summary</p>
                <p className="mt-1 text-sm font-semibold text-slate-950">
                  {totalSelections} option{totalSelections === 1 ? "" : "s"} selected
                </p>
              </div>
              <div className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                Finish
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                <p className="text-[11px] uppercase tracking-[0.12em] text-slate-400">Label</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{selectedLabelFinishes.length}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                <p className="text-[11px] uppercase tracking-[0.12em] text-slate-400">Extra</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{selectedExtraFinishes.length}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                <p className="text-[11px] uppercase tracking-[0.12em] text-slate-400">Sticker</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{selectedStickerMaterials.length}</p>
              </div>
            </div>

            {summary.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {summary.map((item) => (
                  <span
                    key={item}
                    className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600"
                  >
                    {item}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-500">Choose finishes to include them in the final quote.</p>
            )}
          </section>

          <Section title="Label Finishes">
            <OptionGrid
              items={AVAILABLE_LABEL_FINISHES}
              selected={labelSelection}
              onToggle={(item) => toggle(labelSelection, onLabelFinishesChange, item)}
            />
          </Section>

          <Section title="Extra Finishes">
            <OptionGrid
              items={AVAILABLE_EXTRA_FINISHES}
              selected={extraSelection}
              onToggle={(item) => toggle(extraSelection, onExtraFinishesChange, item)}
            />
          </Section>

          <Section title="Sticker Material">
            <OptionGrid
              items={AVAILABLE_STICKER_MATERIALS}
              selected={stickerSelection}
              onToggle={(item) => toggle(stickerSelection, onStickerMaterialsChange, item)}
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
