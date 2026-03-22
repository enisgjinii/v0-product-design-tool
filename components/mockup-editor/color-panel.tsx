"use client"

import { cn } from "@/lib/utils"
import { PanelShell } from "./panel-shell"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"

const presetColors = [
  "#9FE2E0",
  "#FFB6C1",
  "#98D8C8",
  "#F7DC6F",
  "#BB8FCE",
  "#F0B27A",
  "#85C1E9",
  "#FFFFFF",
  "#2C3E50",
  "#E74C3C",
  "#27AE60",
  "#F39C12",
]

const finishes = [
  {
    id: "glossy",
    title: "Glossy",
    description: "Bright highlights and sharper reflections.",
  },
  {
    id: "matte",
    title: "Matte",
    description: "Soft finish with minimal shine.",
  },
  {
    id: "frosted",
    title: "Frosted",
    description: "Diffuse appearance for softer surfaces.",
  },
]

interface ColorPanelProps {
  selectedColor: string
  onColorChange: (color: string) => void
}

export function ColorPanel({ selectedColor, onColorChange }: ColorPanelProps) {
  return (
    <PanelShell
      title="Color"
      description="Apply product color and choose a surface mood."
      contentClassName="space-y-5"
    >
      <div className="space-y-2">
        <Label htmlFor="color-picker" className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
          Custom color
        </Label>
        <div className="flex gap-2">
          <label
            htmlFor="color-picker"
            className="flex h-11 w-12 cursor-pointer overflow-hidden rounded-2xl border border-border/70 shadow-sm"
            style={{ backgroundColor: selectedColor }}
          >
            <input
              id="color-picker"
              type="color"
              value={selectedColor}
              onChange={(event) => onColorChange(event.target.value)}
              className="h-full w-full cursor-pointer opacity-0"
            />
          </label>
          <Input
            value={selectedColor.toUpperCase()}
            onChange={(event) => onColorChange(event.target.value)}
            className="h-11 rounded-2xl font-mono uppercase"
          />
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
          Presets
        </p>
        <div className="grid grid-cols-6 gap-2">
          {presetColors.map((color) => (
            <Button
              key={color}
              type="button"
              variant="outline"
              size="icon"
              className={cn(
                "size-10 rounded-2xl border-2",
                selectedColor.toLowerCase() === color.toLowerCase() && "border-primary ring-2 ring-primary/20"
              )}
              style={{ backgroundColor: color }}
              onClick={() => onColorChange(color)}
              aria-label={`Select ${color}`}
            />
          ))}
        </div>
      </div>

      <Separator />

      <div className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
          Surface finish
        </p>
        <div className="grid gap-2">
          {finishes.map((finish, index) => (
            <Button
              key={finish.id}
              type="button"
              variant={index === 1 ? "secondary" : "outline"}
              className="h-auto justify-start rounded-2xl px-4 py-3 text-left"
            >
              <div>
                <p className="text-sm font-medium">{finish.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{finish.description}</p>
              </div>
            </Button>
          ))}
        </div>
      </div>
    </PanelShell>
  )
}
