"use client"

import { useMemo, useState } from "react"
import { DollarSign } from "lucide-react"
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
  mobileBottomOffset?: string
}

export function PricingFab({
  selectedModelPath,
  selectedMaterial,
  productColor,
  labelFinishes = [],
  extraFinishes = [],
  stickerMaterials = [],
  mobileBottomOffset,
}: PricingFabProps) {
  const [open, setOpen] = useState(false)
  const [quantity, setQuantity] = useState(100)

  const modelLabel = useMemo(() => {
    if (!selectedModelPath) return "Custom product"
    return selectedModelPath
      .split("/")
      .pop()
      ?.replace(/\.glb$/i, "")
      .replace(/\s+/g, " ")
      .trim() ?? "Custom product"
  }, [selectedModelPath])

  return (
    <>
      <div
        className="pointer-events-none absolute right-4 z-40"
        style={{ bottom: mobileBottomOffset ?? "1rem" }}
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="pointer-events-auto flex h-12 items-center gap-2 rounded-full bg-slate-950 px-4 text-sm font-medium text-white shadow-[0_18px_42px_rgba(15,23,42,0.22)] transition hover:bg-slate-900"
          aria-label="Open pricing"
        >
          <DollarSign className="size-4" />
          Pricing
        </button>
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-[24rem] max-w-[calc(100vw-1rem)] gap-0 border-slate-200 bg-white p-0 sm:max-w-[24rem]">
          <SheetHeader className="border-b border-slate-200 px-4 py-4">
            <SheetTitle className="text-base font-semibold text-slate-950">Pricing</SheetTitle>
            <SheetDescription className="text-xs text-slate-500">{modelLabel}</SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500" htmlFor="pricing-fab-quantity">
                Quantity
              </label>
              <Input
                id="pricing-fab-quantity"
                type="number"
                min={1}
                step={1}
                value={quantity}
                onChange={(event) => {
                  const nextValue = Number.parseInt(event.target.value, 10)
                  setQuantity(Number.isFinite(nextValue) && nextValue > 0 ? nextValue : 1)
                }}
                className="h-10 rounded-xl border-slate-200 bg-white"
              />
            </div>

            <PriceTable
              selectedModel={selectedModelPath || ""}
              selectedMaterial={selectedMaterial || "standard"}
              selectedColor={productColor}
              quantity={quantity}
              labelFinishes={labelFinishes}
              extraFinishes={extraFinishes}
              stickerMaterials={stickerMaterials}
              className="border-slate-200 shadow-none"
            />
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
