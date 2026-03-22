"use client"

import { PanelShell } from "./panel-shell"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const materials = [
  { id: "standard", name: "Standard", swatch: "linear-gradient(145deg, #f1f1f1, #d9d9d9)" },
  { id: "matte", name: "Matte", swatch: "linear-gradient(145deg, #ececec, #d5d5d5)" },
  { id: "glossy", name: "Glossy", swatch: "linear-gradient(145deg, #f8f8f8 5%, #f0f0f0 30%, #ffffff 55%, #dddddd 100%)" },
  { id: "satin", name: "Satin", swatch: "linear-gradient(135deg, #ededed, #d7d7d7)" },
  { id: "frosted", name: "Frosted", swatch: "linear-gradient(145deg, #eff4f9, #dfe7ef)" },
  { id: "translucent", name: "Translucent", swatch: "linear-gradient(145deg, #eef5fb, #dde8f5)" },
  { id: "soft-touch", name: "Soft Touch", swatch: "linear-gradient(145deg, #e0e0e0, #cfcfcf)" },
  { id: "hard-plastic", name: "Hard Plastic", swatch: "linear-gradient(145deg, #fafafa 0%, #eaeaea 45%, #d7d7d7 100%)" },
  { id: "ceramic", name: "Ceramic", swatch: "linear-gradient(145deg, #f3f0eb, #e5e0da)" },
  { id: "rubber", name: "Rubber", swatch: "linear-gradient(145deg, #5c5c5c, #494949)" },
]

const MATERIAL_ALIASES: Record<string, string> = {
  plastic: "standard",
  glass: "translucent",
  metal: "glossy",
  paper: "matte",
  wood: "soft-touch",
}

interface MaterialPanelProps {
  selectedMaterial: string
  onMaterialChange: (material: string) => void
}

export function MaterialPanel({
  selectedMaterial,
  onMaterialChange,
}: MaterialPanelProps) {
  const activeMaterialId = MATERIAL_ALIASES[selectedMaterial] ?? selectedMaterial
  const selectedItem = materials.find((material) => material.id === activeMaterialId) ?? materials[0]

  return (
    <PanelShell
      title="Material"
      className="border-border/60 bg-card/96 shadow-lg"
      contentClassName="space-y-3"
    >
      <div className="grid grid-cols-2 gap-2.5">
        {materials.map((material) => (
          <Button
            key={material.id}
            type="button"
            variant="ghost"
            className={cn(
              "h-auto min-h-[82px] flex-col items-center justify-start rounded-lg border px-2.5 py-2.5 text-center shadow-none",
              activeMaterialId === material.id
                ? "border-foreground/75 bg-accent/25 text-foreground"
                : "border-border/60 bg-background text-foreground/90 hover:bg-muted/30"
            )}
            onClick={() => onMaterialChange(material.id)}
          >
            <span
              className="mb-2 mt-0.5 size-8 rounded-full border border-black/5 shadow-sm"
              style={{ background: material.swatch }}
            />
            <span className="text-xs font-semibold text-foreground">{material.name}</span>
            {selectedItem?.id === material.id ? (
              <span className="mt-1 text-[9px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
                Active
              </span>
            ) : null}
          </Button>
        ))}
      </div>
    </PanelShell>
  )
}
