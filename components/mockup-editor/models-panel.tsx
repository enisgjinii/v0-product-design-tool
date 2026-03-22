"use client"

import { useEffect, useMemo, useState } from "react"
import { MODEL_CATEGORIES, MODEL_OPTIONS } from "./models-catalog"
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

export function ModelsPanel({ selectedModelPath, onSelectModel }: ModelsPanelProps) {
  const [modelOptions, setModelOptions] = useState(MODEL_OPTIONS)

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

  const [category, setCategory] = useState(selectedModelItem?.category ?? MODEL_CATEGORIES[0] ?? "")

  useEffect(() => {
    if (!selectedModelItem) return
    setCategory((prev) => (prev === selectedModelItem.category ? prev : selectedModelItem.category))
  }, [selectedModelItem])

  const categoryValue = categories.includes(category) ? category : (categories[0] ?? "")

  const filteredModels = useMemo(
    () => modelOptions.filter((model) => model.category === categoryValue),
    [categoryValue, modelOptions]
  )

  const selectedModelInCategory = filteredModels.some((model) => model.path === selectedModelPath)
  const modelValue = selectedModelInCategory
    ? selectedModelPath
    : (filteredModels[0]?.path ?? "")

  useEffect(() => {
    if (!modelOptions.length) return

    const selectedExists = modelOptions.some((model) => model.path === selectedModelPath)
    if (selectedExists) return

    const fallback = modelOptions.find((model) => model.category === categoryValue) ?? modelOptions[0]
    if (fallback && fallback.path !== selectedModelPath) {
      onSelectModel(fallback.path)
    }
  }, [modelOptions, selectedModelPath, categoryValue, onSelectModel])

  const handleCategoryChange = (nextCategory: string) => {
    setCategory(nextCategory)
    const firstModelInCategory = modelOptions.find((model) => model.category === nextCategory)
    if (firstModelInCategory) {
      onSelectModel(firstModelInCategory.path)
    }
  }

  if (!modelOptions.length) {
    return (
      <div className="h-fit max-h-[calc(100vh-2rem)] w-[320px] overflow-y-auto rounded-2xl border border-border bg-card/95 p-4 shadow-lg backdrop-blur">
        <h3 className="mb-4 font-semibold text-foreground">Select Model</h3>
        <p className="text-sm text-muted-foreground">No models found.</p>
      </div>
    )
  }

  return (
    <div className="h-fit max-h-[calc(100vh-2rem)] w-[320px] overflow-y-auto rounded-2xl border border-border bg-card/95 p-4 shadow-lg backdrop-blur">
      <h3 className="mb-4 font-semibold text-foreground">Select Model</h3>

      <div className="space-y-4">
        <div>
          <p className="mb-1 block text-xs font-medium text-muted-foreground">
            Category
          </p>
          <Select
            value={categoryValue}
            onValueChange={handleCategoryChange}
          >
            <SelectTrigger className="w-full bg-background">
              <SelectValue placeholder="Select category" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((categoryOption) => (
                <SelectItem key={categoryOption} value={categoryOption}>
                  {categoryOption}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <p className="mb-1 block text-xs font-medium text-muted-foreground">
            Model
          </p>
          <Select
            value={modelValue}
            onValueChange={onSelectModel}
          >
            <SelectTrigger className="w-full bg-background">
              <SelectValue placeholder="Select model" />
            </SelectTrigger>
            <SelectContent>
              {filteredModels.map((model) => (
                <SelectItem key={model.id} value={model.path}>
                  {model.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="rounded-lg border border-border bg-background/60 p-3">
          <p className="text-xs text-muted-foreground">Currently selected</p>
          <p className="mt-1 text-sm font-medium text-foreground">{selectedModelItem.name}</p>
          <p className="mt-1 text-xs text-muted-foreground">{selectedModelItem.category}</p>
        </div>
      </div>
    </div>
  )
}
