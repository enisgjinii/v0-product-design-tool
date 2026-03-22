"use client"

import { cn } from "@/lib/utils"

const materials = [
  { id: "plastic", name: "Plastic", description: "Standard plastic material" },
  { id: "glass", name: "Glass", description: "Transparent glass material" },
  { id: "metal", name: "Metal", description: "Aluminum/steel finish" },
  { id: "ceramic", name: "Ceramic", description: "Matte ceramic look" },
  { id: "paper", name: "Paper/Cardboard", description: "Eco-friendly paper finish" },
  { id: "wood", name: "Wood", description: "Natural wood grain texture" },
]

interface MaterialPanelProps {
  selectedMaterial: string
  onMaterialChange: (material: string) => void
}

export function MaterialPanel({
  selectedMaterial,
  onMaterialChange,
}: MaterialPanelProps) {
  return (
    <div className="h-fit max-h-[calc(100vh-2rem)] w-[320px] overflow-y-auto rounded-2xl border border-border bg-card/95 p-4 shadow-lg backdrop-blur">
      <h3 className="font-semibold text-foreground mb-4">Material</h3>

      <div className="space-y-2">
        {materials.map((material) => (
          <button
            key={material.id}
            onClick={() => onMaterialChange(material.id)}
            className={cn(
              "w-full p-3 rounded-lg border text-left transition-colors",
              selectedMaterial === material.id
                ? "border-primary bg-primary/5"
                : "border-border hover:border-primary"
            )}
          >
            <span className="text-sm font-medium">{material.name}</span>
            <p className="text-xs text-muted-foreground">{material.description}</p>
          </button>
        ))}
      </div>

      <div className="mt-6">
        <h4 className="text-sm font-medium text-muted-foreground mb-3">
          Material Properties
        </h4>
        <div className="space-y-4">
          <div>
            <label className="text-xs text-muted-foreground block mb-1">
              Roughness
            </label>
            <input
              type="range"
              min="0"
              max="100"
              defaultValue="30"
              className="w-full accent-primary"
            />
          </div>
          <div>
            <label className="text-xs text-muted-foreground block mb-1">
              Metalness
            </label>
            <input
              type="range"
              min="0"
              max="100"
              defaultValue="0"
              className="w-full accent-primary"
            />
          </div>
          <div>
            <label className="text-xs text-muted-foreground block mb-1">
              Transparency
            </label>
            <input
              type="range"
              min="0"
              max="100"
              defaultValue="0"
              className="w-full accent-primary"
            />
          </div>
        </div>
      </div>
    </div>
  )
}
