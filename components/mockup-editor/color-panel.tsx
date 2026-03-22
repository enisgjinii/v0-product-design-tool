"use client"

import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

const presetColors = [
  "#9FE2E0", // Mint/Teal (current)
  "#FFB6C1", // Light Pink
  "#98D8C8", // Seafoam
  "#F7DC6F", // Yellow
  "#BB8FCE", // Lavender
  "#F0B27A", // Peach
  "#85C1E9", // Sky Blue
  "#FFFFFF", // White
  "#2C3E50", // Dark Blue
  "#E74C3C", // Red
  "#27AE60", // Green
  "#F39C12", // Orange
]

interface ColorPanelProps {
  selectedColor: string
  onColorChange: (color: string) => void
}

export function ColorPanel({ selectedColor, onColorChange }: ColorPanelProps) {
  return (
    <div className="h-fit max-h-[calc(100vh-2rem)] w-[320px] overflow-y-auto rounded-2xl border border-border bg-card/95 p-4 shadow-lg backdrop-blur">
      <h3 className="font-semibold text-foreground mb-4">Product Color</h3>
      
      {/* Color Picker */}
      <div className="mb-4">
        <Label htmlFor="color-picker" className="text-sm text-muted-foreground mb-2 block">
          Custom Color
        </Label>
        <div className="flex gap-2">
          <div
            className="w-10 h-10 rounded-lg border border-border cursor-pointer overflow-hidden"
            style={{ backgroundColor: selectedColor }}
          >
            <input
              id="color-picker"
              type="color"
              value={selectedColor}
              onChange={(e) => onColorChange(e.target.value)}
              className="w-full h-full opacity-0 cursor-pointer"
            />
          </div>
          <Input
            value={selectedColor.toUpperCase()}
            onChange={(e) => onColorChange(e.target.value)}
            className="flex-1 font-mono text-sm uppercase"
          />
        </div>
      </div>

      {/* Preset Colors */}
      <div>
        <Label className="text-sm text-muted-foreground mb-2 block">
          Preset Colors
        </Label>
        <div className="grid grid-cols-6 gap-2">
          {presetColors.map((color) => (
            <button
              key={color}
              onClick={() => onColorChange(color)}
              className={cn(
                "w-9 h-9 rounded-lg border-2 transition-all hover:scale-110",
                selectedColor === color
                  ? "border-primary ring-2 ring-primary/20"
                  : "border-border"
              )}
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
      </div>

      {/* Opacity Slider */}
      <div className="mt-6">
        <Label className="text-sm text-muted-foreground mb-2 block">
          Surface Finish
        </Label>
        <div className="space-y-2">
          <button className="w-full p-3 rounded-lg border border-border text-left hover:border-primary transition-colors">
            <span className="text-sm font-medium">Glossy</span>
            <p className="text-xs text-muted-foreground">High shine reflective finish</p>
          </button>
          <button className="w-full p-3 rounded-lg border border-primary bg-primary/5 text-left">
            <span className="text-sm font-medium">Matte</span>
            <p className="text-xs text-muted-foreground">Smooth non-reflective finish</p>
          </button>
          <button className="w-full p-3 rounded-lg border border-border text-left hover:border-primary transition-colors">
            <span className="text-sm font-medium">Frosted</span>
            <p className="text-xs text-muted-foreground">Semi-transparent soft finish</p>
          </button>
        </div>
      </div>
    </div>
  )
}
