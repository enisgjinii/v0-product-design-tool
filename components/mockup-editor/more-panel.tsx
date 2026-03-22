"use client"

import { useMemo, useState } from "react"
import { ChevronDown } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"

const labelFinishes = [
  "Gloss UV",
  "Gloss Laminated",
  "Drip Off",
  "Softouch Lamination",
  "Matte Lamination",
  "Spot Gloss",
  "Gloss",
]

const extraFinishes = ["3D Raised UV", "Spot Foil"]

const stickerMaterials = ["Holographic", "Silver", "White", "Vinyl", "Clear", "Paper", "Matte"]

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
    <div className={cn("grid gap-x-4 gap-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-3", cols === 3 ? "grid-cols-3" : "grid-cols-2")}>
      {items.map((item) => (
        <label key={item} className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
          <Checkbox
            checked={selected.has(item)}
            onCheckedChange={() => onToggle(item)}
            className="data-[state=checked]:border-[#18bdb6] data-[state=checked]:bg-[#18bdb6]"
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

export function MorePanel() {
  const [labelSelection, setLabelSelection] = useState<Set<string>>(new Set())
  const [extraSelection, setExtraSelection] = useState<Set<string>>(new Set())
  const [stickerSelection, setStickerSelection] = useState<Set<string>>(new Set(["Clear"]))
  const [summaryOpen, setSummaryOpen] = useState(false)

  const summary = useMemo(() => {
    return [
      ...Array.from(labelSelection),
      ...Array.from(extraSelection),
      ...Array.from(stickerSelection).map((item) => `${item} sticker`),
    ]
  }, [extraSelection, labelSelection, stickerSelection])

  const toggle = (state: Set<string>, setState: (next: Set<string>) => void, item: string) => {
    const next = new Set(state)
    if (next.has(item)) next.delete(item)
    else next.add(item)
    setState(next)
  }

  return (
    <div className="w-[calc(100vw-1.5rem)] max-w-[26rem] overflow-hidden rounded-[1.8rem] border border-slate-200 bg-white text-slate-900 shadow-[0_28px_60px_rgba(15,23,42,0.14)] sm:w-[min(20rem,calc(100vw-7rem))]">
      <div className="px-4 pb-3 pt-4">
        <h2 className="text-[1.1rem] font-medium tracking-[-0.02em] text-slate-900">Finish</h2>
      </div>

      <ScrollArea className="max-h-[calc(100vh-10rem)] sm:max-h-[calc(100vh-7rem)]">
        <div className="space-y-4 px-4 pb-4">

          <Section title="Label Finishes">
            <OptionGrid
              items={labelFinishes}
              selected={labelSelection}
              onToggle={(item) => toggle(labelSelection, setLabelSelection, item)}
            />
          </Section>

          <Section title="Extra Finishes">
            <OptionGrid
              items={extraFinishes}
              selected={extraSelection}
              onToggle={(item) => toggle(extraSelection, setExtraSelection, item)}
            />
          </Section>

          <Section title="Sticker Material">
            <OptionGrid
              items={stickerMaterials}
              selected={stickerSelection}
              onToggle={(item) => toggle(stickerSelection, setStickerSelection, item)}
              cols={3}
            />
          </Section>

          {/* Summary accordion */}
          <div className="overflow-hidden rounded-2xl border border-slate-200">
            <button
              type="button"
              onClick={() => setSummaryOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <span>
                Configuration Summary
                {summary.length > 0 && (
                  <span className="ml-2 rounded-full bg-[#18bdb6] px-1.5 py-0.5 text-[9px] font-semibold text-white">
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
