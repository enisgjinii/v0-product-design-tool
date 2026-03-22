"use client"

import { cn } from "@/lib/utils"
import { PanelShell } from "./panel-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

const materials = [
  { id: "plastic", name: "Plastic", description: "Clean molded packaging surface" },
  { id: "glass", name: "Glass", description: "Clear glossy finish with transparency" },
  { id: "metal", name: "Metal", description: "Reflective aluminum or steel look" },
  { id: "ceramic", name: "Ceramic", description: "Soft premium coating with low sheen" },
  { id: "paper", name: "Paper", description: "Printed fiber packaging feel" },
  { id: "wood", name: "Wood", description: "Warm natural grain-inspired material" },
]

interface MaterialPanelProps {
  selectedMaterial: string
  onMaterialChange: (material: string) => void
}

export function MaterialPanel({
  selectedMaterial,
  onMaterialChange,
}: MaterialPanelProps) {
  const selectedItem = materials.find((material) => material.id === selectedMaterial) ?? materials[0]

  return (
    <PanelShell
      title="Material"
      description="Switch the product surface and rendering behavior."
      contentClassName="space-y-4"
    >
      <div className="flex items-center justify-between rounded-2xl border border-border/70 bg-muted/35 px-3 py-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            Active material
          </p>
          <p className="mt-1 text-sm font-semibold">{selectedItem?.name}</p>
        </div>
        <Badge variant="secondary">Live</Badge>
      </div>

      <div className="grid gap-2">
        {materials.map((material) => (
          <Button
            key={material.id}
            type="button"
            variant={selectedMaterial === material.id ? "default" : "outline"}
            className={cn(
              "h-auto justify-start rounded-2xl px-4 py-3 text-left",
              selectedMaterial === material.id && "shadow-sm"
            )}
            onClick={() => onMaterialChange(material.id)}
          >
            <div>
              <p className="text-sm font-medium">{material.name}</p>
              <p className="mt-1 text-xs text-muted-foreground">{material.description}</p>
            </div>
          </Button>
        ))}
      </div>
    </PanelShell>
  )
}
