"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Check, Copy, Plus, Undo2 } from "lucide-react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"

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
  selectedColor: string | null
  onColorChange: (color: string | null) => void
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
  const n = hex.replace("#", "")
  return { r: parseInt(n.slice(0, 2), 16), g: parseInt(n.slice(2, 4), 16), b: parseInt(n.slice(4, 6), 16) }
}

function rgbToHex(r: number, g: number, b: number) {
  return `#${[r, g, b].map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, "0")).join("").toUpperCase()}`
}

function rgbToHsl(r: number, g: number, b: number) {
  const rd = r / 255, gd = g / 255, bd = b / 255
  const max = Math.max(rd, gd, bd), min = Math.min(rd, gd, bd)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return { h: 0, s: 0, l }
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = 0
  switch (max) {
    case rd: h = (gd - bd) / d + (gd < bd ? 6 : 0); break
    case gd: h = (bd - rd) / d + 2; break
    default: h = (rd - gd) / d + 4
  }
  return { h: h / 6, s, l }
}

function hslToRgb(h: number, s: number, l: number) {
  if (s === 0) { const g = l * 255; return { r: g, g, b: g } }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q
  const t = (t0: number) => {
    let x = t0; if (x < 0) x += 1; if (x > 1) x -= 1
    if (x < 1/6) return p + (q - p) * 6 * x
    if (x < 1/2) return q
    if (x < 2/3) return p + (q - p) * (2/3 - x) * 6
    return p
  }
  return { r: t(h + 1/3) * 255, g: t(h) * 255, b: t(h - 1/3) * 255 }
}

function buildHarmonyColors(hex: string) {
  if (!isValidHexColor(hex)) return []
  const { r, g, b } = hexToRgb(hex)
  const { h, s, l } = rgbToHsl(r, g, b)
  return [-0.08, 0.04, 0.14].map((shift, i) => {
    const nh = (h + shift + 1) % 1
    const ns = Math.max(0.08, Math.min(0.4, s * (i === 1 ? 0.5 : 0.72)))
    const nl = Math.max(0.82, Math.min(0.92, l + (i === 1 ? 0.02 : 0.04)))
    const c = hslToRgb(nh, ns, nl)
    return rgbToHex(c.r, c.g, c.b)
  })
}

function getNearestColorName(hex: string) {
  if (!isValidHexColor(hex)) return "Custom"
  const target = hexToRgb(hex)
  let best = namedColors[0]?.name ?? "Custom", bestDist = Infinity
  for (const c of namedColors) {
    const s = hexToRgb(c.value)
    const d = (target.r - s.r) ** 2 + (target.g - s.g) ** 2 + (target.b - s.b) ** 2
    if (d < bestDist) { bestDist = d; best = c.name }
  }
  return best
}

export function ColorPanel({ selectedColor, onColorChange }: ColorPanelProps) {
  const colorInputRef = useRef<HTMLInputElement>(null)
  const [hexDraft, setHexDraft] = useState((selectedColor ?? "").toUpperCase())
  const [savedColors, setSavedColors] = useState<string[]>([])
  const [copied, setCopied] = useState(false)
  const [activeTab, setActiveTab] = useState<"picker" | "presets" | "saved">("picker")

  useEffect(() => { setHexDraft((selectedColor ?? "").toUpperCase()) }, [selectedColor])

  useEffect(() => {
    try {
      const stored = localStorage.getItem(SAVED_COLORS_STORAGE_KEY)
      if (!stored) return
      const parsed = JSON.parse(stored) as string[]
      if (Array.isArray(parsed)) setSavedColors(parsed.filter(isValidHexColor).slice(0, 12))
    } catch {}
  }, [])

  const persistSavedColors = (next: string[]) => {
    setSavedColors(next)
    localStorage.setItem(SAVED_COLORS_STORAGE_KEY, JSON.stringify(next))
  }

  const handleHexCommit = () => {
    const n = normalizeHexColor(hexDraft)
    if (!isValidHexColor(n)) {
      setHexDraft((selectedColor ?? "").toUpperCase())
      return
    }
    setHexDraft(n)
    onColorChange(n)
  }

  const handleSaveCurrentColor = () => {
    if (!selectedColor) return
    const n = selectedColor.toUpperCase()
    persistSavedColors([n, ...savedColors.filter((c) => c !== n)].slice(0, 12))
  }

  const handleCopyColor = async () => {
    if (!selectedColor) return
    try {
      await navigator.clipboard.writeText(selectedColor.toUpperCase())
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    } catch {}
  }

  const selectedColorName = useMemo(
    () => (selectedColor ? getNearestColorName(selectedColor.toUpperCase()) : "Original"),
    [selectedColor]
  )
  const harmonyColors = useMemo(
    () => (selectedColor ? buildHarmonyColors(selectedColor.toUpperCase()) : []),
    [selectedColor]
  )
  const isColorSaved = selectedColor ? savedColors.includes(selectedColor.toUpperCase()) : false

  return (
    <div className="w-[calc(100vw-1.5rem)] max-w-[26rem] overflow-hidden rounded-[1.8rem] border border-slate-200 bg-white text-slate-900 shadow-[0_28px_60px_rgba(15,23,42,0.14)] sm:w-[min(20rem,calc(100vw-7rem))]">
      <input
        ref={colorInputRef}
        type="color"
        value={selectedColor ?? "#9FE2E0"}
        onChange={(e) => onColorChange(e.target.value.toUpperCase())}
        className="sr-only"
        tabIndex={-1}
      />

      <div className="px-4 pb-3 pt-4">
        <h2 className="text-[1.1rem] font-medium tracking-[-0.02em] text-slate-900">Color</h2>
      </div>

      {/* Tab switcher */}
      <div className="px-4 pb-4">
        <div className="grid grid-cols-3 rounded-xl border border-slate-200 bg-slate-100 p-1">
          {(["picker", "presets", "saved"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={cn(
                "rounded-[0.7rem] px-2 py-2 text-sm font-medium capitalize text-slate-600 transition",
                activeTab === tab ? "bg-[#18bdb6] text-white shadow-sm" : "hover:bg-white"
              )}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <ScrollArea className="max-h-[calc(100vh-10rem)] sm:max-h-[calc(100vh-7rem)]">
        <div className="space-y-4 px-4 pb-4">

          {activeTab === "picker" && (
            <>
              {/* Color preview row */}
              <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3">
                <button
                  type="button"
                  className="size-12 shrink-0 rounded-full border-2 border-white shadow-md ring-1 ring-slate-200 transition hover:scale-105"
                  style={
                    selectedColor
                      ? { backgroundColor: selectedColor }
                      : {
                          background:
                            "linear-gradient(135deg, #f8fafc 0%, #f8fafc 45%, #dbe4ee 45%, #dbe4ee 55%, #f8fafc 55%, #f8fafc 100%)",
                        }
                  }
                  onClick={() => colorInputRef.current?.click()}
                  aria-label="Open color picker"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-800">{selectedColorName}</p>
                  <p className="text-xs text-slate-400">
                    {selectedColor ? "Selected color" : "Using model original color"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyColor()}
                  className="flex size-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Copy hex"
                  disabled={!selectedColor}
                >
                  {copied ? <Check className="size-4 text-[#18bdb6]" /> : <Copy className="size-4" />}
                </button>
              </div>

              {/* Hex input */}
              <div className="flex gap-2">
                <div className="flex h-11 flex-1 items-center rounded-xl border border-slate-200 bg-slate-100 px-3">
                  <span className="mr-1 text-slate-400">#</span>
                  <input
                    value={hexDraft.replace("#", "")}
                    onChange={(e) => setHexDraft(normalizeHexColor(e.target.value))}
                    onBlur={handleHexCommit}
                    onKeyDown={(e) => e.key === "Enter" && handleHexCommit()}
                    className="w-full bg-transparent text-sm font-medium uppercase text-slate-700 outline-none disabled:cursor-not-allowed disabled:text-slate-400"
                    aria-label="Hex color"
                    maxLength={6}
                    placeholder="ORIGINAL"
                    disabled={!selectedColor}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => colorInputRef.current?.click()}
                  className="flex h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 text-sm font-medium text-slate-700 transition hover:bg-white"
                >
                  Adjust
                </button>
                <button
                  type="button"
                  onClick={() => onColorChange(null)}
                  className="flex h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 text-sm font-medium text-slate-700 transition hover:bg-white"
                >
                  <Undo2 className="size-4" />
                  Original
                </button>
              </div>

              {/* Harmony colors */}
              {harmonyColors.length > 0 && (
                <section className="space-y-2 border-t border-slate-200 pt-4">
                  <p className="text-sm font-medium text-slate-700">Harmonies</p>
                  <div className="flex gap-3">
                    {harmonyColors.map((color) => (
                      <button
                        key={color}
                        type="button"
                        className="size-10 rounded-full border-2 border-white shadow-md ring-1 ring-slate-200 transition hover:scale-105"
                        style={{ backgroundColor: color }}
                        onClick={() => onColorChange(color)}
                        aria-label={`Select harmony ${color}`}
                      />
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {activeTab === "presets" && (
            <div className="grid grid-cols-4 gap-2">
              {presetColors.map((preset) => {
                const isSelected = selectedColor?.toUpperCase() === preset.value
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => onColorChange(preset.value)}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-2xl border py-3 text-center transition",
                      isSelected
                        ? "border-[#18bdb6] bg-[#e9fbfa] ring-2 ring-[#18bdb6] ring-offset-1 ring-offset-white"
                        : "border-slate-200 bg-slate-50 hover:bg-white"
                    )}
                  >
                    <span
                      className="size-7 rounded-full border border-slate-200 shadow-sm"
                      style={{ backgroundColor: preset.value }}
                    />
                    <span className="text-[10px] font-medium text-slate-700">{preset.name}</span>
                  </button>
                )
              })}
            </div>
          )}

          {activeTab === "saved" && (
            <>
              <button
                type="button"
                onClick={handleSaveCurrentColor}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#18bdb6] bg-[#f0fffd] text-sm font-medium text-[#0f9f99] transition hover:bg-[#e7fbf9] disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400"
                disabled={!selectedColor}
              >
                <Plus className="size-4" />
                {isColorSaved ? "Update saved color" : "Save current color"}
              </button>

              {savedColors.length === 0 ? (
                <div className="flex aspect-[2.5] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-slate-50">
                  <p className="text-xs text-slate-400">Save colors to reuse them here</p>
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {savedColors.map((color) => {
                    const isSelected = selectedColor?.toUpperCase() === color
                    return (
                      <button
                        key={color}
                        type="button"
                        onClick={() => onColorChange(color)}
                        className={cn(
                          "flex flex-col items-center gap-1.5 rounded-2xl border py-3 transition",
                          isSelected
                            ? "border-[#18bdb6] bg-[#e9fbfa] ring-2 ring-[#18bdb6] ring-offset-1 ring-offset-white"
                            : "border-slate-200 bg-slate-50 hover:bg-white"
                        )}
                      >
                        <span
                          className="size-7 rounded-full border border-slate-200 shadow-sm"
                          style={{ backgroundColor: color }}
                        />
                        <span className="text-[9px] font-medium uppercase text-slate-400">
                          {color.replace("#", "")}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
