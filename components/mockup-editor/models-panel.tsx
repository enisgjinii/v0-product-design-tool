"use client"

import { useEffect, useMemo, useState } from "react"
import { Check, Search } from "lucide-react"
import { MODEL_OPTIONS } from "./models-catalog"
import { PanelShell } from "./panel-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

interface ModelsPanelProps {
  selectedModelPath: string
  onSelectModel: (path: string) => void
}

export function ModelsPanel({ selectedModelPath, onSelectModel }: ModelsPanelProps) {
  const [modelOptions, setModelOptions] = useState(MODEL_OPTIONS)
  const [query, setQuery] = useState("")

  useEffect(() => {
    let mounted = true

    const loadModels = async () => {
      try {
        const response = await fetch("/api/models")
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
      if (model.category !== categoryValue) return false
      if (!normalizedQuery) return true

      return (
        model.name.toLowerCase().includes(normalizedQuery) ||
        model.category.toLowerCase().includes(normalizedQuery)
      )
    })
  }, [categoryValue, modelOptions, normalizedQuery])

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
      description="Compact catalog with quick category switching."
      contentClassName="space-y-4"
    >
      <div className="flex items-center justify-between rounded-2xl border border-border/70 bg-muted/40 px-3 py-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            Selected
          </p>
          <p className="mt-1 text-sm font-semibold text-foreground">
            {selectedModelItem?.name ?? "No model selected"}
          </p>
        </div>
        {selectedModelItem ? <Badge variant="secondary">{selectedModelItem.category}</Badge> : null}
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
          Categories
        </p>
        <div className="flex flex-wrap gap-2">
          {categories.map((categoryOption) => (
            <Button
              key={categoryOption}
              type="button"
              size="sm"
              variant={categoryValue === categoryOption ? "default" : "outline"}
              className="h-8 rounded-full px-3 text-xs"
              onClick={() => {
                setCategory(categoryOption)

                const firstModelInCategory = modelOptions.find(
                  (model) => model.category === categoryOption
                )

                if (firstModelInCategory && firstModelInCategory.path !== selectedModelPath) {
                  onSelectModel(firstModelInCategory.path)
                }
              }}
            >
              {categoryOption}
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <label
          htmlFor="model-search"
          className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground"
        >
          Search
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="model-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search model name"
            className="rounded-xl pl-9"
          />
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            Results
          </p>
          <Badge variant="outline">{filteredModels.length}</Badge>
        </div>

        {filteredModels.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
            No models match this search.
          </div>
        ) : (
          <div className="grid gap-2">
            {filteredModels.map((model) => {
              const isSelected = model.path === selectedModelPath

              return (
                <Button
                  key={model.id}
                  type="button"
                  variant={isSelected ? "default" : "outline"}
                  className="h-auto items-start justify-between rounded-2xl px-3 py-3 text-left"
                  onClick={() => onSelectModel(model.path)}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{model.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{model.category}</p>
                  </div>
                  {isSelected ? <Check className="mt-0.5 size-4 shrink-0" /> : null}
                </Button>
              )
            })}
          </div>
        )}
      </div>
    </PanelShell>
  )
}
