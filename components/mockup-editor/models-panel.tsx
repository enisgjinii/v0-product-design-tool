"use client"

import { cn } from "@/lib/utils"

interface Model {
  id: string
  name: string
  type: "cylinder" | "bottle" | "can" | "box" | "tube"
}

const models: Model[] = [
  { id: "cylinder-1", name: "Tall Cylinder", type: "cylinder" },
  { id: "cylinder-2", name: "Short Cylinder", type: "cylinder" },
  { id: "bottle-1", name: "Spray Bottle", type: "bottle" },
  { id: "bottle-2", name: "Dropper Bottle", type: "bottle" },
  { id: "can-1", name: "Beverage Can", type: "can" },
  { id: "can-2", name: "Energy Can", type: "can" },
  { id: "box-1", name: "Product Box", type: "box" },
  { id: "tube-1", name: "Cream Tube", type: "tube" },
]

interface ModelsPanelProps {
  selectedModel: string
  onSelectModel: (id: string) => void
}

export function ModelsPanel({ selectedModel, onSelectModel }: ModelsPanelProps) {
  return (
    <div className="w-[280px] bg-card border-r border-border p-4 overflow-y-auto">
      <h3 className="font-semibold text-foreground mb-4">Select Model</h3>
      
      <div className="grid grid-cols-2 gap-3">
        {models.map((model) => (
          <button
            key={model.id}
            onClick={() => onSelectModel(model.id)}
            className={cn(
              "aspect-square rounded-lg border-2 p-3 flex flex-col items-center justify-center transition-all hover:border-primary",
              selectedModel === model.id
                ? "border-primary bg-primary/5"
                : "border-border"
            )}
          >
            <div className="w-10 h-16 bg-accent/50 rounded-md mb-2" />
            <span className="text-xs text-center text-muted-foreground">
              {model.name}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
