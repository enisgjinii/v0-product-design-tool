"use client"

import { cn } from "@/lib/utils"
import { Label } from "@/components/ui/label"

const backgroundPresets = [
  { id: "studio", name: "Studio", color: "#F5F5F5" },
  { id: "dark", name: "Dark", color: "#1A1A2E" },
  { id: "gradient-blue", name: "Ocean", color: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)" },
  { id: "gradient-sunset", name: "Sunset", color: "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)" },
  { id: "gradient-mint", name: "Mint", color: "linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)" },
  { id: "wood", name: "Wood", color: "#8B4513" },
  { id: "marble", name: "Marble", color: "#E8E8E8" },
  { id: "concrete", name: "Concrete", color: "#95A5A6" },
]

interface BackgroundPanelProps {
  selectedBackground: string
  onBackgroundChange: (bg: string) => void
}

export function BackgroundPanel({
  selectedBackground,
  onBackgroundChange,
}: BackgroundPanelProps) {
  return (
    <div className="h-fit max-h-[calc(100vh-2rem)] w-[320px] overflow-y-auto rounded-2xl border border-border bg-card/95 p-4 shadow-lg backdrop-blur">
      <h3 className="font-semibold text-foreground mb-4">Background</h3>

      {/* Background Presets */}
      <div className="mb-6">
        <Label className="text-sm text-muted-foreground mb-2 block">
          Presets
        </Label>
        <div className="grid grid-cols-4 gap-2">
          {backgroundPresets.map((bg) => (
            <button
              key={bg.id}
              onClick={() => onBackgroundChange(bg.id)}
              className={cn(
                "aspect-square rounded-lg border-2 transition-all hover:scale-105",
                selectedBackground === bg.id
                  ? "border-primary ring-2 ring-primary/20"
                  : "border-border"
              )}
              style={{
                background: bg.color,
              }}
              title={bg.name}
            />
          ))}
        </div>
      </div>

      {/* Scene Settings */}
      <div className="space-y-4">
        <div>
          <Label className="text-sm text-muted-foreground mb-2 block">
            Shadow Intensity
          </Label>
          <input
            type="range"
            min="0"
            max="100"
            defaultValue="50"
            className="w-full accent-primary"
          />
        </div>

        <div>
          <Label className="text-sm text-muted-foreground mb-2 block">
            Reflection
          </Label>
          <input
            type="range"
            min="0"
            max="100"
            defaultValue="30"
            className="w-full accent-primary"
          />
        </div>

        <div>
          <Label className="text-sm text-muted-foreground mb-2 block">
            Floor Grid
          </Label>
          <div className="flex gap-2">
            <button className="flex-1 p-2 rounded-lg border border-primary bg-primary/5 text-sm">
              Show
            </button>
            <button className="flex-1 p-2 rounded-lg border border-border text-sm hover:border-primary">
              Hide
            </button>
          </div>
        </div>
      </div>

      {/* Environment */}
      <div className="mt-6">
        <Label className="text-sm text-muted-foreground mb-2 block">
          Environment Lighting
        </Label>
        <div className="space-y-2">
          <button className="w-full p-3 rounded-lg border border-primary bg-primary/5 text-left">
            <span className="text-sm font-medium">Studio Light</span>
          </button>
          <button className="w-full p-3 rounded-lg border border-border text-left hover:border-primary transition-colors">
            <span className="text-sm font-medium">Natural Light</span>
          </button>
          <button className="w-full p-3 rounded-lg border border-border text-left hover:border-primary transition-colors">
            <span className="text-sm font-medium">Dramatic</span>
          </button>
        </div>
      </div>
    </div>
  )
}
