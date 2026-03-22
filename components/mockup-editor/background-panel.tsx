"use client"

import { cn } from "@/lib/utils"
import { PanelShell } from "./panel-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

const backgroundPresets = [
  { id: "studio", name: "Studio", color: "#F5F5F5", lighting: "Balanced soft studio" },
  { id: "dark", name: "Dark", color: "#1A1A2E", lighting: "Low-key contrast" },
  {
    id: "gradient-blue",
    name: "Ocean",
    color: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    lighting: "Cool ambient wash",
  },
  {
    id: "gradient-sunset",
    name: "Sunset",
    color: "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)",
    lighting: "Warm vibrant atmosphere",
  },
  {
    id: "gradient-mint",
    name: "Mint",
    color: "linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)",
    lighting: "Fresh soft gradient",
  },
  { id: "wood", name: "Wood", color: "#8B4513", lighting: "Warm shelf-inspired setting" },
  { id: "marble", name: "Marble", color: "#E8E8E8", lighting: "Premium neutral backdrop" },
  { id: "concrete", name: "Concrete", color: "#95A5A6", lighting: "Industrial gray stage" },
]

interface BackgroundPanelProps {
  selectedBackground: string
  onBackgroundChange: (bg: string) => void
}

export function BackgroundPanel({
  selectedBackground,
  onBackgroundChange,
}: BackgroundPanelProps) {
  const selectedItem =
    backgroundPresets.find((background) => background.id === selectedBackground) ?? backgroundPresets[0]

  return (
    <PanelShell
      title="Background"
      description="Choose a scene mood for the product stage."
      contentClassName="space-y-4"
    >
      <div className="flex items-center justify-between rounded-2xl border border-border/70 bg-muted/35 px-3 py-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            Active scene
          </p>
          <p className="mt-1 text-sm font-semibold">{selectedItem.name}</p>
        </div>
        <Badge variant="secondary">{selectedItem.lighting}</Badge>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {backgroundPresets.map((background) => (
          <Button
            key={background.id}
            type="button"
            variant={selectedBackground === background.id ? "default" : "outline"}
            className={cn(
              "h-auto min-h-28 flex-col items-start rounded-[1.5rem] px-3 py-3 text-left",
              selectedBackground === background.id && "shadow-sm"
            )}
            onClick={() => onBackgroundChange(background.id)}
          >
            <div
              className="mb-3 h-12 w-full rounded-xl border border-black/5"
              style={{ background: background.color }}
            />
            <p className="text-sm font-medium">{background.name}</p>
            <p className="mt-1 text-xs text-muted-foreground">{background.lighting}</p>
          </Button>
        ))}
      </div>
    </PanelShell>
  )
}
