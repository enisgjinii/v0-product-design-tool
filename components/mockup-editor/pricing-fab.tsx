"use client"

import { useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { PriceTable } from "./price-table"

interface PricingFabProps {
  selectedModelPath?: string
  selectedMaterial?: string
  productColor?: string | null
  labelFinishes?: string[]
  extraFinishes?: string[]
  stickerMaterials?: string[]
  mobileCompact?: boolean
  mobileBottomOffset?: string
}

export function PricingFab({
  selectedModelPath,
  productColor,
  mobileCompact = false,
  mobileBottomOffset,
}: PricingFabProps) {
  const searchParams = useSearchParams()
  const [open, setOpen] = useState(false)

  const modelLabel = useMemo(() => {
    if (!selectedModelPath) return "Custom product"
    return selectedModelPath
      .split("/")
      .pop()
      ?.replace(/\.glb$/i, "")
      .replace(/\s+/g, " ")
      .trim() ?? "Custom product"
  }, [selectedModelPath])

  const shopifySearchTerms = useMemo(() => {
    const keys = ["product", "title", "sku", "name", "handle", "variant", "model", "type", "category"]
    const urlTerms = keys
      .map((key) => searchParams.get(key))
      .filter((value): value is string => Boolean(value && value.trim()))

    return Array.from(new Set([...urlTerms, modelLabel, selectedModelPath || ""]))
  }, [modelLabel, searchParams, selectedModelPath])

  const table = (
    <PriceTable
      selectedModel={selectedModelPath || ""}
      modelLabel={modelLabel}
      selectedColor={productColor}
      shopifySearchTerms={shopifySearchTerms}
    />
  )

  const mobileBottomClass =
    mobileBottomOffset === "calc(50dvh + 2.5rem)"
      ? "bottom-[calc(50dvh+2.5rem)]"
      : mobileBottomOffset === "calc(env(safe-area-inset-bottom) + 8.75rem)"
        ? "bottom-[calc(env(safe-area-inset-bottom)+8.75rem)]"
        : "bottom-4"

  if (!mobileCompact) {
    return (
      <div className="pointer-events-none absolute right-4 top-4 z-40 w-[22rem]">
        <div className="pointer-events-auto max-h-[calc(100vh-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-[#f8fafc] shadow-[0_16px_36px_rgba(15,23,42,0.14)]">
          <div className="border-b border-slate-200 px-4 py-3">
            <p className="text-sm font-semibold text-slate-950">Pricing table</p>
            <p className="truncate text-xs text-slate-500">{modelLabel}</p>
          </div>
          <div className="max-h-[calc(100vh-6.5rem)] overflow-y-auto px-3 py-3">{table}</div>
        </div>
      </div>
    )
  }

  return (
    <>
      <div
        className={`pointer-events-none absolute right-4 z-40 ${mobileBottomClass}`}
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={[
            "pointer-events-auto flex items-center rounded-full bg-slate-950 font-medium text-white shadow-[0_18px_42px_rgba(15,23,42,0.22)] transition hover:bg-slate-900",
            mobileCompact ? "h-10 px-3 text-xs" : "h-12 px-4 text-sm",
          ].join(" ")}
          aria-label="Open pricing"
        >
          Pricing
        </button>
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-[26rem] max-w-[calc(100vw-1rem)] gap-0 border-slate-200 bg-[#f8fafc] p-0 sm:max-w-[26rem]">
          <SheetHeader className="border-b border-slate-200 px-4 py-4">
            <SheetTitle className="text-base font-semibold text-slate-950">Pricing table</SheetTitle>
            <SheetDescription className="text-xs text-slate-500">{modelLabel}</SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">{table}</div>
        </SheetContent>
      </Sheet>
    </>
  )
}
