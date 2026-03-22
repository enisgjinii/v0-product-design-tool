"use client"

import { useMemo, useState } from "react"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Checkbox } from "@/components/ui/checkbox"
import { PanelShell } from "./panel-shell"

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
}: {
  items: string[]
  selected: Set<string>
  onToggle: (item: string) => void
}) {
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-3 rounded-lg border border-border/60 bg-background/70 p-3 sm:grid-cols-2">
      {items.map((item) => (
        <label key={item} className="flex items-center gap-2.5 text-xs text-foreground">
          <Checkbox checked={selected.has(item)} onCheckedChange={() => onToggle(item)} />
          <span>{item}</span>
        </label>
      ))}
    </div>
  )
}

export function MorePanel() {
  const [labelSelection, setLabelSelection] = useState<Set<string>>(new Set())
  const [extraSelection, setExtraSelection] = useState<Set<string>>(new Set())
  const [stickerSelection, setStickerSelection] = useState<Set<string>>(new Set(["Clear"]))

  const summary = useMemo(() => {
    return [
      ...Array.from(labelSelection),
      ...Array.from(extraSelection),
      ...Array.from(stickerSelection).map((item) => `${item} sticker`),
    ]
  }, [extraSelection, labelSelection, stickerSelection])

  const toggle = (state: Set<string>, setState: (next: Set<string>) => void, item: string) => {
    const next = new Set(state)
    if (next.has(item)) {
      next.delete(item)
    } else {
      next.add(item)
    }
    setState(next)
  }

  return (
    <PanelShell
      title="Finish"
      className="border-border/60 bg-card/96 shadow-lg"
      contentClassName="space-y-3"
    >
      <section className="space-y-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-foreground">Label Finishes</p>
        <OptionGrid
          items={labelFinishes}
          selected={labelSelection}
          onToggle={(item) => toggle(labelSelection, setLabelSelection, item)}
        />
      </section>

      <section className="space-y-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-foreground">Extra Finishes</p>
        <div className="grid grid-cols-2 gap-3 rounded-lg border border-border/60 bg-background/70 p-3">
          {extraFinishes.map((item) => (
            <label key={item} className="flex items-center gap-2.5 text-xs text-foreground">
              <Checkbox checked={extraSelection.has(item)} onCheckedChange={() => toggle(extraSelection, setExtraSelection, item)} />
              <span>{item}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-foreground">Sticker Material</p>
        <div className="grid grid-cols-2 gap-x-3 gap-y-3 rounded-lg border border-border/60 bg-background/70 p-3 sm:grid-cols-3">
          {stickerMaterials.map((item) => (
            <label key={item} className="flex items-center gap-2.5 text-xs text-foreground">
              <Checkbox checked={stickerSelection.has(item)} onCheckedChange={() => toggle(stickerSelection, setStickerSelection, item)} />
              <span>{item}</span>
            </label>
          ))}
        </div>
      </section>

      <Accordion type="single" collapsible className="rounded-lg border border-border/60 bg-background/70 px-3">
        <AccordionItem value="summary" className="border-none">
          <AccordionTrigger className="py-3 text-xs font-semibold uppercase tracking-[0.06em] hover:no-underline">
            Configuration Summary
          </AccordionTrigger>
          <AccordionContent className="pb-3">
            {summary.length === 0 ? (
              <p className="text-xs text-muted-foreground">No finish options selected yet.</p>
            ) : (
              <div className="space-y-1">
                {summary.map((item) => (
                  <p key={item} className="text-xs text-muted-foreground">
                    {item}
                  </p>
                ))}
              </div>
            )}
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </PanelShell>
  )
}
