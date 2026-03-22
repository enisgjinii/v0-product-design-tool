"use client"

import { useEffect, useMemo, useState } from "react"
import { Box, Search } from "lucide-react"
import { MODEL_OPTIONS } from "./models-catalog"
import { PanelShell } from "./panel-shell"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface ModelsPanelProps {
  selectedModelPath: string
  onSelectModel: (path: string) => void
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

    const loadModels = async () => {
      try {
        const response = await fetch("/models-manifest.json")
        if (!response.ok) return
        const data = (await response.json()) as { models?: typeof MODEL_OPTIONS }
        if (!mounted || !data.models?.length) return

        setModelOptions(data.models)
      } catch {
        // Keep fallback model list silently.
      }
    }

    void loadModels()

    return () => {
      mounted = false
    }
  }, [])

  const categories = useMemo(
    () => Array.from(new Set(modelOptions.map((model) => model.category))),
    [modelOptions]
  )

  const selectedModelItem = useMemo(
    () => modelOptions.find((model) => model.path === selectedModelPath) ?? modelOptions[0],
    [modelOptions, selectedModelPath]
  )

  const [category, setCategory] = useState(selectedModelItem?.category ?? categories[0] ?? "")

  useEffect(() => {
    if (!selectedModelItem) return
    setCategory((prev) => (prev === selectedModelItem.category ? prev : selectedModelItem.category))
  }, [selectedModelItem])

  const categoryValue = categories.includes(category) ? category : (categories[0] ?? "")
  const normalizedQuery = query.trim().toLowerCase()

  const filteredModels = useMemo(() => {
    return modelOptions.filter((model) => {
      if (!showAll && model.category !== categoryValue) return false
      if (!normalizedQuery) return true

      return (
        model.name.toLowerCase().includes(normalizedQuery) ||
        model.category.toLowerCase().includes(normalizedQuery)
      )
    })
  }, [categoryValue, modelOptions, normalizedQuery, showAll])

  const categoryResultCount = useMemo(() => {
    return modelOptions.filter((model) => model.category === categoryValue).length
  }, [categoryValue, modelOptions])

  useEffect(() => {
    if (!modelOptions.length) return

    const selectedExists = modelOptions.some((model) => model.path === selectedModelPath)
    if (selectedExists) return

    const fallback = modelOptions.find((model) => model.category === categoryValue) ?? modelOptions[0]
    if (fallback && fallback.path !== selectedModelPath) {
      onSelectModel(fallback.path)
    }
  }, [modelOptions, selectedModelPath, categoryValue, onSelectModel])

  return (
    <PanelShell
      title="Models"
      className="border-border/60 bg-card/96 shadow-lg"
      contentClassName="space-y-3"
    >
      <div className="space-y-1">
        <h3 className="text-[1.12rem] font-semibold tracking-[-0.02em] text-foreground">
          Select 3D Model
        </h3>
        <p className="text-xs text-muted-foreground">
          {categories.length} categories · {modelOptions.length} verified models
        </p>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="model-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search models..."
          className="h-9 rounded-lg border-border/70 bg-background pl-9 text-sm shadow-none"
        />
      </div>

      <Select
        value={categoryValue}
        onValueChange={(nextCategory) => {
          setCategory(nextCategory)
          setShowAll(false)

          const firstModelInCategory = modelOptions.find((model) => model.category === nextCategory)
          if (firstModelInCategory && firstModelInCategory.path !== selectedModelPath) {
            onSelectModel(firstModelInCategory.path)
          }
        }}
      >
        <SelectTrigger className="h-9 w-full rounded-lg border-border/70 bg-background px-3 text-sm shadow-none">
          <SelectValue placeholder="Choose a category" />
        </SelectTrigger>
        <SelectContent className="rounded-lg border-border/70">
          {categories.map((categoryOption) => (
            <SelectItem key={categoryOption} value={categoryOption}>
              {categoryOption}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="flex items-center justify-between px-0.5">
        <p className="text-[11px] font-medium text-muted-foreground">
          {showAll ? `All results: ${filteredModels.length}` : `Category results: ${categoryResultCount}`}
        </p>
        <button
          type="button"
          className="text-[11px] font-semibold text-muted-foreground transition hover:text-foreground"
          onClick={() => setShowAll((current) => !current)}
        >
          {showAll ? "Show category" : "Show all"}
        </button>
      </div>

      {filteredModels.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border/70 bg-muted/20 px-4 py-10 text-center text-sm text-muted-foreground">
          No models match this search.
        </div>
      ) : (
        <ScrollArea className="h-[min(52vh,25rem)] pr-2">
          <div className="grid grid-cols-3 gap-2">
            {filteredModels.map((model) => {
              const isSelected = model.path === selectedModelPath
              const displayName = getModelDisplayName(model.name, model.category)

              return (
                <Button
                  key={model.id}
                  type="button"
                  variant="ghost"
                  className={[
                    "relative h-auto min-h-[82px] flex-col items-center justify-start rounded-lg border px-1.5 py-2 text-center shadow-none",
                    "hover:bg-muted/30",
                    isSelected
                      ? "border-foreground/70 bg-accent/30 text-foreground"
                      : "border-border/60 bg-background text-foreground/90",
                  ].join(" ")}
                  onClick={() => onSelectModel(model.path)}
                >
                  {isSelected ? (
                    <span className="absolute left-1.5 top-1.5 rounded-full bg-foreground px-1.5 py-0.5 text-[9px] font-semibold text-background">
                      Current
                    </span>
                  ) : null}

                  <span className="mb-1.5 mt-1 flex size-7 items-center justify-center rounded-full border border-border/60 bg-muted/35">
                    <Box className="size-3.5 text-muted-foreground" />
                  </span>

                  <span className="line-clamp-2 block w-full overflow-hidden text-[10px] font-medium leading-[1.15] tracking-[-0.01em]">
                    {displayName}
                  </span>
                  <span className="mt-1 line-clamp-1 max-w-full overflow-hidden text-[9px] text-muted-foreground">
                    {model.category}
                  </span>
                </Button>
              )
            })}
          </div>
        </ScrollArea>
      )}
    </PanelShell>
  )
}
