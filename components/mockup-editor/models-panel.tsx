"use client"

import { useDeferredValue, useEffect, useMemo, useState } from "react"
import { Check, Copy, Search } from "lucide-react"
import { MODEL_OPTIONS, type ModelOption } from "./models-catalog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { EDITOR_PANEL_FRAME_CLASS, EDITOR_PANEL_SCROLL_CLASS } from "./panel-shell"

interface ModelsPanelProps {
  selectedModelPath: string
  onSelectModel: (path: string) => void
}

let cachedModelOptions: ModelOption[] | null = null
let manifestRequest: Promise<ModelOption[] | null> | null = null
const prefetchedModelAssets = new Set<string>()

function prefetchModelAsset(path: string) {
  const normalizedPath = encodeURI(path)
  if (prefetchedModelAssets.has(normalizedPath)) return
  prefetchedModelAssets.add(normalizedPath)

  void fetch(normalizedPath, { cache: "force-cache" }).catch(() => {
    prefetchedModelAssets.delete(normalizedPath)
  })
}

const MODEL_COLOR_MAP: Record<string, string> = {
  black: "#1a1a1a",
  white: "#f5f5f5",
  clear: "linear-gradient(135deg, #e8f4fb 0%, #c8e8f5 50%, #e8f4fb 100%)",
  golden: "linear-gradient(135deg, #f0c040, #d4a017)",
  gold: "linear-gradient(135deg, #f0c040, #d4a017)",
  amber: "#c97c2e",
  gray: "#9ca3af",
  grey: "#9ca3af",
  blue: "#3b82f6",
  "aqua blue": "linear-gradient(135deg, #22d3ee, #06b6d4)",
  aqua: "linear-gradient(135deg, #22d3ee, #06b6d4)",
  green: "#22c55e",
  red: "#ef4444",
  pink: "#f472b6",
  purple: "#a855f7",
  smoke: "#6b7280",
  holographic: "linear-gradient(135deg, #f0abfc, #818cf8, #34d399, #fbbf24)",
  silver: "linear-gradient(135deg, #d1d5db, #9ca3af)",
  vinyl: "#374151",
  paper: "#fef3c7",
  matte: "#e5e7eb",
}

function getModelColor(name: string): string {
  const lower = name.toLowerCase()
  for (const [key, value] of Object.entries(MODEL_COLOR_MAP)) {
    if (lower.includes(key)) return value
  }
  return "#e2e8f0"
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

// Mirror the manifest generation sort so the panel order is deterministic even
// when loading the static MODEL_OPTIONS fallback or an older cached manifest.
const COLOR_SORT_KEYWORDS = [
  "clear",
  "white",
  "black",
  "golden",
  "gold",
  "gray",
  "grey",
  "silver",
  "blue",
  "aqua",
  "green",
  "amber",
  "red",
  "pink",
  "purple",
  "smoke",
  "holographic",
  "vinyl",
  "paper",
  "matte",
]

function getColorSortKey(name: string): number {
  const lower = name.toLowerCase()
  for (let i = 0; i < COLOR_SORT_KEYWORDS.length; i++) {
    if (lower.includes(COLOR_SORT_KEYWORDS[i]!)) return i
  }
  return COLOR_SORT_KEYWORDS.length
}

function getSizePrefix(name: string): number {
  const match = name.match(/^(\d+(?:\.\d+)?)/)
  return match ? parseFloat(match[1]!) : Infinity
}

function sortModels(models: ModelOption[]): ModelOption[] {
  return [...models].sort((a, b) => {
    const colorA = getColorSortKey(a.name)
    const colorB = getColorSortKey(b.name)
    if (colorA !== colorB) return colorA - colorB

    const sizeA = getSizePrefix(a.name)
    const sizeB = getSizePrefix(b.name)
    if (sizeA !== sizeB) return sizeA - sizeB

    return a.name.localeCompare(b.name)
  })
}

function getModelDisplayName(name: string, category: string) {
  const normalizedName = name.replace(/\s+/g, " ").trim()
  const normalizedCategory = category.replace(/\s+/g, " ").trim()
  if (!normalizedName) return "Untitled Model"
  const categoryPattern = new RegExp(escapeRegExp(normalizedCategory), "ig")
  const withoutCategory = normalizedName
    .replace(categoryPattern, "")
    .replace(/\s{2,}/g, " ")
    .trim()
  const compactName = (withoutCategory.length >= 8 ? withoutCategory : normalizedName)
    .replace(/\s+(with|without)\s+/i, " / ")
    .replace(/\s{2,}/g, " ")
    .trim()
  return compactName.length > 34 ? `${compactName.slice(0, 31).trimEnd()}...` : compactName
}

export function ModelsPanel({ selectedModelPath, onSelectModel }: ModelsPanelProps) {
  const [modelOptions, setModelOptions] = useState<ModelOption[]>(() => cachedModelOptions ?? MODEL_OPTIONS)
  const [query, setQuery] = useState("")
  const [showAll, setShowAll] = useState(false)
  const [copiedCategory, setCopiedCategory] = useState<string | null>(null)

  useEffect(() => {
    if (cachedModelOptions?.length) {
      setModelOptions(cachedModelOptions)
      return
    }

    let mounted = true

    if (!manifestRequest) {
      manifestRequest = fetch("/models-manifest.json")
        .then((response) => response.json())
        .then((data: { models?: ModelOption[] }) => {
          const nextOptions = data.models?.length ? data.models : null
          if (nextOptions) cachedModelOptions = nextOptions
          return nextOptions
        })
        .catch(() => null)
    }

    void manifestRequest.then((nextOptions) => {
      if (!mounted || !nextOptions?.length) return
      setModelOptions(nextOptions)
    })

    return () => {
      mounted = false
    }
  }, [])

  const modelsByCategory = useMemo(() => {
    const grouped = new Map<string, ModelOption[]>()
    for (const option of modelOptions) {
      const group = grouped.get(option.category)
      if (group) {
        group.push(option)
      } else {
        grouped.set(option.category, [option])
      }
    }
    // Sort models within each category by colour priority
    for (const [key, models] of grouped) {
      grouped.set(key, sortModels(models))
    }
    return grouped
  }, [modelOptions])

  const categories = useMemo(() => Array.from(modelsByCategory.keys()), [modelsByCategory])

  const selectedModelItem = useMemo(
    () => modelOptions.find((m) => m.path === selectedModelPath) ?? modelOptions[0],
    [modelOptions, selectedModelPath]
  )

  const [category, setCategory] = useState(selectedModelItem?.category ?? categories[0] ?? "")

  useEffect(() => {
    if (!selectedModelItem) return
    setCategory((prev) => prev === selectedModelItem.category ? prev : selectedModelItem.category)
  }, [selectedModelItem])

  useEffect(() => {
    if (!selectedModelItem?.path) return
    prefetchModelAsset(selectedModelItem.path)
  }, [selectedModelItem?.path])

  const categoryValue = categories.includes(category) ? category : (categories[0] ?? "")
  const deferredQuery = useDeferredValue(query)
  const normalizedQuery = deferredQuery.trim().toLowerCase()
  const categoryModels = modelsByCategory.get(categoryValue) ?? []

  const filteredModels = useMemo(() => {
    const sourceModels = showAll ? modelOptions : categoryModels
    return sourceModels.filter((m) => {
      if (!normalizedQuery) return true
      return m.name.toLowerCase().includes(normalizedQuery) || m.category.toLowerCase().includes(normalizedQuery)
    })
  }, [categoryModels, modelOptions, normalizedQuery, showAll])

  useEffect(() => {
    const warmupCandidates = filteredModels.slice(0, 12)
    for (const candidate of warmupCandidates) {
      prefetchModelAsset(candidate.path)
    }
  }, [filteredModels])

  const categoryResultCount = categoryModels.length

  const handleCopyCategory = async (value: string) => {
    if (!value) return

    try {
      await navigator.clipboard.writeText(value)
      setCopiedCategory(value)
      window.setTimeout(() => {
        setCopiedCategory((current) => (current === value ? null : current))
      }, 1200)
    } catch {
      setCopiedCategory(null)
    }
  }

  return (
    <div className={EDITOR_PANEL_FRAME_CLASS}>
      <div className="px-3 pb-2 pt-3">
        <h2 className="text-[1rem] font-semibold tracking-[-0.02em] text-slate-950">Models</h2>
      </div>

      <div className={cn(EDITOR_PANEL_SCROLL_CLASS, "overflow-y-auto px-3 pb-3")}>
        <div className="space-y-2.5">

          {/* Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search models…"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:border-slate-950 focus:bg-white"
            />
          </div>

          {/* Category select */}
          <div className="flex items-center gap-1.5">
            <Select
              value={categoryValue}
              onValueChange={(next) => {
                setCategory(next)
                setShowAll(false)
              }}
            >
              <SelectTrigger className="h-10 min-w-0 flex-1 rounded-xl border-slate-200 bg-slate-50 px-3 text-sm text-slate-700 shadow-none focus-visible:ring-slate-300 [&_svg]:text-slate-500">
                <SelectValue placeholder="Choose a category" />
              </SelectTrigger>
              <SelectContent className="max-h-64 border-slate-200 bg-white text-slate-900">
                {categories.map((c) => (
                  <SelectItem key={c} value={c} className="focus:bg-slate-100 focus:text-slate-900">
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <button
              type="button"
              aria-label={`Copy ${categoryValue} category name`}
              title="Copy category name"
              onClick={() => handleCopyCategory(categoryValue)}
              className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500 transition hover:border-slate-300 hover:bg-white hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
            >
              {copiedCategory === categoryValue ? (
                <Check className="size-4" />
              ) : (
                <Copy className="size-4" />
              )}
            </button>
          </div>

          {/* Results header */}
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-slate-500">
              {showAll ? `${filteredModels.length} results` : `${categoryResultCount} in category`}
            </p>
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="text-xs font-medium text-slate-700 transition hover:text-slate-950"
            >
              {showAll ? "Show category" : "Show all"}
            </button>
          </div>

          {/* Model grid */}
          {filteredModels.length === 0 ? (
            <div className="flex aspect-[2] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50">
              <p className="text-xs text-slate-500">No models match this search</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 xs:grid-cols-3">
              {filteredModels.map((model) => {
                const isSelected = model.path === selectedModelPath
                const displayName = getModelDisplayName(model.name, model.category)
                const colorValue = getModelColor(model.name)
                const isGradient = colorValue.startsWith("linear-gradient")
                return (
                  <button
                    key={model.id}
                    type="button"
                    onClick={() => onSelectModel(model.path)}
                    onPointerEnter={() => prefetchModelAsset(model.path)}
                    onFocus={() => prefetchModelAsset(model.path)}
                    className={cn(
                      "relative flex min-h-[68px] flex-col items-center justify-start rounded-xl border px-1.5 py-2 text-center transition",
                      isSelected
                        ? "border-slate-950 bg-slate-100 shadow-sm"
                        : "border-slate-200 bg-slate-50 hover:bg-white"
                    )}
                  >
                    {isSelected && (
                      <span className="absolute left-1.5 top-1.5 rounded-full bg-slate-950 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                        Active
                      </span>
                    )}
                    <span
                      className="mb-1 mt-0.5 size-6 rounded-full border border-slate-200 shadow-sm"
                      style={isGradient ? { background: colorValue } : { backgroundColor: colorValue }}
                    />
                    <span className="line-clamp-2 block w-full text-[9px] font-medium leading-[1.15] text-slate-800">
                      {displayName}
                    </span>
                    <span className="mt-0.5 line-clamp-1 text-[9px] text-slate-500">{model.category}</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
