"use client"

import { useEffect, useMemo, useState } from "react"
import { Search } from "lucide-react"
import { MODEL_OPTIONS } from "./models-catalog"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"

interface ModelsPanelProps {
  selectedModelPath: string
  onSelectModel: (path: string) => void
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
  const [modelOptions, setModelOptions] = useState(MODEL_OPTIONS)
  const [query, setQuery] = useState("")
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    let mounted = true
    void fetch("/models-manifest.json")
      .then((r) => r.json())
      .then((data: { models?: typeof MODEL_OPTIONS }) => {
        if (mounted && data.models?.length) setModelOptions(data.models)
      })
      .catch(() => {})
    return () => { mounted = false }
  }, [])

  const categories = useMemo(
    () => Array.from(new Set(modelOptions.map((m) => m.category))),
    [modelOptions]
  )

  const selectedModelItem = useMemo(
    () => modelOptions.find((m) => m.path === selectedModelPath) ?? modelOptions[0],
    [modelOptions, selectedModelPath]
  )

  const [category, setCategory] = useState(selectedModelItem?.category ?? categories[0] ?? "")

  useEffect(() => {
    if (!selectedModelItem) return
    setCategory((prev) => prev === selectedModelItem.category ? prev : selectedModelItem.category)
  }, [selectedModelItem])

  const categoryValue = categories.includes(category) ? category : (categories[0] ?? "")
  const normalizedQuery = query.trim().toLowerCase()

  const filteredModels = useMemo(() => {
    return modelOptions.filter((m) => {
      if (!showAll && m.category !== categoryValue) return false
      if (!normalizedQuery) return true
      return m.name.toLowerCase().includes(normalizedQuery) || m.category.toLowerCase().includes(normalizedQuery)
    })
  }, [categoryValue, modelOptions, normalizedQuery, showAll])

  const categoryResultCount = useMemo(
    () => modelOptions.filter((m) => m.category === categoryValue).length,
    [categoryValue, modelOptions]
  )

  useEffect(() => {
    if (!modelOptions.length) return
    const selectedExists = modelOptions.some((m) => m.path === selectedModelPath)
    if (selectedExists) return
    const fallback = modelOptions.find((m) => m.category === categoryValue) ?? modelOptions[0]
    if (fallback && fallback.path !== selectedModelPath) onSelectModel(fallback.path)
  }, [modelOptions, selectedModelPath, categoryValue, onSelectModel])

  return (
    <div className="flex max-h-[calc(100vh-4rem)] w-[calc(100vw-1.5rem)] max-w-[26rem] flex-col overflow-hidden rounded-[1.8rem] border border-slate-200 bg-white text-slate-900 shadow-[0_28px_60px_rgba(15,23,42,0.14)] sm:w-[min(20rem,calc(100vw-7rem))]">
      <div className="px-4 pb-3 pt-4">
        <h2 className="text-[1.1rem] font-medium tracking-[-0.02em] text-slate-900">Models</h2>
        <p className="mt-0.5 text-xs text-slate-400">
          {categories.length} categories · {modelOptions.length} models
        </p>
      </div>

      <ScrollArea className="max-h-[calc(100vh-10rem)] sm:max-h-[calc(100vh-7rem)]">
        <div className="space-y-3 px-4 pb-4">

          {/* Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search models…"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-100 pl-9 pr-3 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:border-[#18bdb6] focus:bg-white"
            />
          </div>

          {/* Category select */}
          <Select
            value={categoryValue}
            onValueChange={(next) => {
              setCategory(next)
              setShowAll(false)
              const first = modelOptions.find((m) => m.category === next)
              if (first && first.path !== selectedModelPath) onSelectModel(first.path)
            }}
          >
            <SelectTrigger className="h-11 w-full rounded-xl border-slate-200 bg-slate-100 px-3 text-sm text-slate-700 shadow-none focus-visible:ring-slate-200 [&_svg]:text-slate-500">
              <SelectValue placeholder="Choose a category" />
            </SelectTrigger>
            <SelectContent className="border-slate-200 bg-white text-slate-900">
              {categories.map((c) => (
                <SelectItem key={c} value={c} className="focus:bg-slate-100 focus:text-slate-900">
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Results header */}
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-400">
              {showAll ? `${filteredModels.length} results` : `${categoryResultCount} in category`}
            </p>
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="text-xs font-medium text-[#0f9f99] transition hover:text-[#18bdb6]"
            >
              {showAll ? "Show category" : "Show all"}
            </button>
          </div>

          {/* Model grid */}
          {filteredModels.length === 0 ? (
            <div className="flex aspect-[2] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-slate-50">
              <p className="text-xs text-slate-400">No models match this search</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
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
                    className={cn(
                      "relative flex min-h-[80px] flex-col items-center justify-start rounded-2xl border px-1.5 py-2.5 text-center transition",
                      isSelected
                        ? "border-[#18bdb6] bg-[#e9fbfa] ring-2 ring-[#18bdb6] ring-offset-2 ring-offset-white"
                        : "border-slate-200 bg-slate-50 hover:bg-white"
                    )}
                  >
                    {isSelected && (
                      <span className="absolute left-1.5 top-1.5 rounded-full bg-[#18bdb6] px-1.5 py-0.5 text-[9px] font-semibold text-white">
                        Active
                      </span>
                    )}
                    <span
                      className="mb-1.5 mt-1 size-7 rounded-full border border-slate-200 shadow-sm"
                      style={isGradient ? { background: colorValue } : { backgroundColor: colorValue }}
                    />
                    <span className="line-clamp-2 block w-full text-[10px] font-medium leading-[1.15] text-slate-800">
                      {displayName}
                    </span>
                    <span className="mt-0.5 line-clamp-1 text-[9px] text-slate-400">{model.category}</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
