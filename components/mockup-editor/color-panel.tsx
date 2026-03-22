"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Check, Copy, Plus } from "lucide-react"
import { PanelShell } from "./panel-shell"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

const SAVED_COLORS_STORAGE_KEY = "mockup-editor-saved-colors:v1"

const presetColors = [
  { name: "Stone", value: "#D1D5DB" },
  { name: "Cloud", value: "#E8EEF2" },
  { name: "Sage", value: "#BFD6C6" },
  { name: "Mint", value: "#9FE2E0" },
  { name: "Sky", value: "#85C1E9" },
  { name: "Lilac", value: "#C8B6E2" },
  { name: "Rose", value: "#FFB6C1" },
  { name: "Coral", value: "#F59C8B" },
  { name: "Amber", value: "#F7DC6F" },
  { name: "Terracotta", value: "#D98880" },
  { name: "Slate", value: "#6B7280" },
  { name: "Midnight", value: "#111827" },
]

const namedColors = [
  { name: "Stone", value: "#D1D5DB" },
  { name: "Pearl", value: "#E5E7EB" },
  { name: "Cloud", value: "#E8EEF2" },
  { name: "Mint", value: "#9FE2E0" },
  { name: "Sage", value: "#BFD6C6" },
  { name: "Sky", value: "#85C1E9" },
  { name: "Lilac", value: "#C8B6E2" },
  { name: "Rose", value: "#FFB6C1" },
  { name: "Amber", value: "#F7DC6F" },
  { name: "Coral", value: "#F59C8B" },
  { name: "Slate", value: "#6B7280" },
  { name: "Midnight", value: "#111827" },
]

interface ColorPanelProps {
  selectedColor: string
  onColorChange: (color: string) => void
}

function normalizeHexColor(value: string) {
  const normalized = value.trim().replace(/[^a-fA-F0-9#]/g, "")
  if (!normalized) return "#"
  return normalized.startsWith("#") ? normalized.toUpperCase() : `#${normalized.toUpperCase()}`
}

function isValidHexColor(value: string) {
  return /^#[0-9A-F]{6}$/i.test(value)
}

function hexToRgb(hex: string) {
  const normalized = hex.replace("#", "")
  return {
    r: Number.parseInt(normalized.slice(0, 2), 16),
    g: Number.parseInt(normalized.slice(2, 4), 16),
    b: Number.parseInt(normalized.slice(4, 6), 16),
  }
}

function rgbToHex(r: number, g: number, b: number) {
  return `#${[r, g, b]
    .map((channel) => Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`
}

function rgbToHsl(r: number, g: number, b: number) {
  const red = r / 255
  const green = g / 255
  const blue = b / 255
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const lightness = (max + min) / 2
  const delta = max - min

  if (delta === 0) {
    return { h: 0, s: 0, l: lightness }
  }

  const saturation =
    lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min)

  let hue = 0
  switch (max) {
    case red:
      hue = (green - blue) / delta + (green < blue ? 6 : 0)
      break
    case green:
      hue = (blue - red) / delta + 2
      break
    default:
      hue = (red - green) / delta + 4
  }

  return { h: hue / 6, s: saturation, l: lightness }
}

function hslToRgb(h: number, s: number, l: number) {
  if (s === 0) {
    const gray = l * 255
    return { r: gray, g: gray, b: gray }
  }

  const hueToRgb = (p: number, q: number, t: number) => {
    let temp = t
    if (temp < 0) temp += 1
    if (temp > 1) temp -= 1
    if (temp < 1 / 6) return p + (q - p) * 6 * temp
    if (temp < 1 / 2) return q
    if (temp < 2 / 3) return p + (q - p) * (2 / 3 - temp) * 6
    return p
  }

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q

  return {
    r: hueToRgb(p, q, h + 1 / 3) * 255,
    g: hueToRgb(p, q, h) * 255,
    b: hueToRgb(p, q, h - 1 / 3) * 255,
  }
}

function buildHarmonyColors(hex: string) {
  if (!isValidHexColor(hex)) return []

  const { r, g, b } = hexToRgb(hex)
  const { h, s, l } = rgbToHsl(r, g, b)

  return [-0.08, 0.04, 0.14].map((shift, index) => {
    const nextHue = (h + shift + 1) % 1
    const nextSaturation = Math.max(0.08, Math.min(0.4, s * (index === 1 ? 0.5 : 0.72)))
    const nextLightness = Math.max(0.82, Math.min(0.92, l + (index === 1 ? 0.02 : 0.04)))
    const harmony = hslToRgb(nextHue, nextSaturation, nextLightness)

    return rgbToHex(harmony.r, harmony.g, harmony.b)
  })
}

function getNearestColorName(hex: string) {
  if (!isValidHexColor(hex)) return "Custom"

  const target = hexToRgb(hex)
  let bestMatch = namedColors[0]?.name ?? "Custom"
  let bestDistance = Number.POSITIVE_INFINITY

  namedColors.forEach((candidate) => {
    const sample = hexToRgb(candidate.value)
    const distance =
      (target.r - sample.r) ** 2 +
      (target.g - sample.g) ** 2 +
      (target.b - sample.b) ** 2

    if (distance < bestDistance) {
      bestDistance = distance
      bestMatch = candidate.name
    }
  })

  return bestMatch
}

export function ColorPanel({ selectedColor, onColorChange }: ColorPanelProps) {
  const colorInputRef = useRef<HTMLInputElement>(null)
  const [hexDraft, setHexDraft] = useState(selectedColor.toUpperCase())
  const [savedColors, setSavedColors] = useState<string[]>([])
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    setHexDraft(selectedColor.toUpperCase())
  }, [selectedColor])

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(SAVED_COLORS_STORAGE_KEY)
      if (!stored) return

      const parsed = JSON.parse(stored) as string[]
      if (!Array.isArray(parsed)) return

      setSavedColors(parsed.filter((value) => isValidHexColor(value)).slice(0, 12))
    } catch {
      // Ignore invalid saved colors.
    }
  }, [])

  const persistSavedColors = (nextColors: string[]) => {
    setSavedColors(nextColors)
    window.localStorage.setItem(SAVED_COLORS_STORAGE_KEY, JSON.stringify(nextColors))
  }

  const handleHexCommit = () => {
    const normalized = normalizeHexColor(hexDraft)
    if (!isValidHexColor(normalized)) {
      setHexDraft(selectedColor.toUpperCase())
      return
    }

    setHexDraft(normalized)
    onColorChange(normalized)
  }

  const handleSaveCurrentColor = () => {
    const normalized = selectedColor.toUpperCase()
    const nextColors = [normalized, ...savedColors.filter((color) => color !== normalized)].slice(0, 12)
    persistSavedColors(nextColors)
  }

  const handleCopyColor = async () => {
    try {
      await navigator.clipboard.writeText(selectedColor.toUpperCase())
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
    } catch {
      setCopied(false)
    }
  }

  const selectedColorName = useMemo(
    () => getNearestColorName(selectedColor.toUpperCase()),
    [selectedColor]
  )

  const harmonyColors = useMemo(
    () => buildHarmonyColors(selectedColor.toUpperCase()),
    [selectedColor]
  )

  const isColorSaved = savedColors.includes(selectedColor.toUpperCase())

  return (
    <PanelShell
      title="Color"
      className="border-border/60 bg-card/96 shadow-lg"
      contentClassName="space-y-3"
    >
      <input
        ref={colorInputRef}
        type="color"
        value={selectedColor}
        onChange={(event) => onColorChange(event.target.value.toUpperCase())}
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
      />

      <Tabs defaultValue="picker" className="gap-3">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="picker">
            Picker
          </TabsTrigger>
          <TabsTrigger value="presets">
            Presets
          </TabsTrigger>
          <TabsTrigger value="saved">
            Saved
          </TabsTrigger>
        </TabsList>

        <TabsContent value="picker" className="space-y-4 rounded-lg border border-border/60 bg-background/70 p-3">
          <div className="flex items-start gap-3">
            <button
              type="button"
              className="size-12 shrink-0 rounded-full border border-border/60 shadow-sm"
              style={{ backgroundColor: selectedColor }}
              onClick={() => colorInputRef.current?.click()}
              aria-label="Adjust selected color"
            />

            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold tracking-[-0.02em] text-foreground">
                {selectedColorName}
              </p>
              <p className="text-xs text-muted-foreground">Selected Color</p>

              <div className="mt-2.5 flex items-center gap-2">
                <div className="flex h-9 min-w-0 flex-1 items-center rounded-lg border border-border/70 bg-card px-2.5 shadow-none">
                  <input
                    value={hexDraft}
                    onChange={(event) => setHexDraft(normalizeHexColor(event.target.value))}
                    onBlur={handleHexCommit}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        handleHexCommit()
                      }
                    }}
                    className="w-full bg-transparent text-xs font-medium uppercase outline-none"
                    aria-label="Hex color"
                  />
                  <span
                    className="ml-2 size-4 rounded-full border border-border/60"
                    style={{ backgroundColor: selectedColor }}
                  />
                </div>

                <Button
                  type="button"
                  variant="outline"
                  className="h-9 rounded-lg border-border/70 px-3 text-xs shadow-none"
                  onClick={() => colorInputRef.current?.click()}
                >
                  Adjust
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-9 rounded-lg border-border/70 shadow-none"
                  onClick={() => {
                    void handleCopyColor()
                  }}
                  aria-label="Copy color"
                >
                  {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                </Button>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-center text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Harmonies
            </p>
            <div className="flex items-center justify-center gap-2.5">
              {harmonyColors.map((color) => (
                <button
                  key={color}
                  type="button"
                  className="size-7 rounded-full border border-border/70 shadow-sm transition hover:scale-105"
                  style={{ backgroundColor: color }}
                  onClick={() => onColorChange(color)}
                  aria-label={`Select harmony ${color}`}
                />
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="presets" className="space-y-3 rounded-lg border border-border/60 bg-background/70 p-3">
          <div className="grid grid-cols-4 gap-2">
            {presetColors.map((preset) => {
              const isSelected = selectedColor.toUpperCase() === preset.value

              return (
                <button
                  key={preset.value}
                  type="button"
                  className="flex flex-col items-center gap-1.5 rounded-lg border border-border/60 bg-card/70 px-1.5 py-2.5 text-center transition hover:bg-muted/30"
                  onClick={() => onColorChange(preset.value)}
                >
                  <span
                    className="size-8 rounded-full border border-border/60 shadow-sm"
                    style={{ backgroundColor: preset.value }}
                  />
                  <span className="text-[10px] font-medium leading-tight text-foreground">
                    {preset.name}
                  </span>
                  {isSelected ? (
                    <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                      Current
                    </span>
                  ) : (
                    <span className="text-[9px] text-muted-foreground">{preset.value}</span>
                  )}
                </button>
              )
            })}
          </div>
        </TabsContent>

        <TabsContent value="saved" className="space-y-3 rounded-lg border border-border/60 bg-background/70 p-3">
          <Button
            type="button"
            variant="outline"
            className="h-9 w-full justify-center rounded-lg border-border/70 text-xs shadow-none"
            onClick={handleSaveCurrentColor}
          >
            <Plus className="size-4" />
            {isColorSaved ? "Update saved color" : "Save current color"}
          </Button>

          {savedColors.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border/60 bg-muted/20 px-4 py-6 text-center text-xs text-muted-foreground">
              Save colors you want to reuse here.
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {savedColors.map((color) => (
                <button
                  key={color}
                  type="button"
                  className="flex flex-col items-center gap-1.5 rounded-lg border border-border/60 bg-card/70 px-1.5 py-2.5 transition hover:bg-muted/30"
                  onClick={() => onColorChange(color)}
                >
                  <span
                    className="size-8 rounded-full border border-border/60 shadow-sm"
                    style={{ backgroundColor: color }}
                  />
                  <span className="text-[9px] font-medium uppercase text-muted-foreground">
                    {color}
                  </span>
                </button>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </PanelShell>
  )
}
