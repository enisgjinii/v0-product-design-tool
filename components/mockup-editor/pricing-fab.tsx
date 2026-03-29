"use client"

import { useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Input } from "@/components/ui/input"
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

  return (
    <>
      <div
        className="pointer-events-none absolute right-4 z-40"
        style={{ bottom: mobileBottomOffset ?? "1rem" }}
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
            <SheetTitle className="text-base font-semibold text-slate-950">Pricing</SheetTitle>
            <SheetDescription className="text-xs text-slate-500">{modelLabel}</SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
            <PriceTable
              selectedModel={selectedModelPath || ""}
              modelLabel={modelLabel}
              selectedColor={productColor}
              shopifySearchTerms={shopifySearchTerms}
            />
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
