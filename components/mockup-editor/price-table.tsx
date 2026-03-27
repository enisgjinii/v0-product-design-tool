"use client"

import { useMemo } from "react"
import { DollarSign, Package, Truck } from "lucide-react"
import { cn } from "@/lib/utils"

interface PriceTableProps {
  selectedModel?: string
  selectedMaterial?: string
  selectedColor?: string | null
  quantity?: number
  labelFinishes?: string[]
  extraFinishes?: string[]
  stickerMaterials?: string[]
  className?: string
}

type PriceTier = {
  minQty: number
  maxQty: number
  unitPrice: number
  setupFee: number
}

// Mock pricing data - in a real app this would come from an API
const PRODUCT_PRICING: Record<string, PriceTier[]> = {
  "6-dram": [
    { minQty: 1, maxQty: 99, unitPrice: 2.50, setupFee: 25 },
    { minQty: 100, maxQty: 499, unitPrice: 2.25, setupFee: 25 },
    { minQty: 500, maxQty: 999, unitPrice: 2.00, setupFee: 0 },
    { minQty: 1000, maxQty: 4999, unitPrice: 1.75, setupFee: 0 },
    { minQty: 5000, maxQty: Infinity, unitPrice: 1.50, setupFee: 0 },
  ],
  "19-dram": [
    { minQty: 1, maxQty: 99, unitPrice: 3.00, setupFee: 25 },
    { minQty: 100, maxQty: 499, unitPrice: 2.75, setupFee: 25 },
    { minQty: 500, maxQty: 999, unitPrice: 2.50, setupFee: 0 },
    { minQty: 1000, maxQty: 4999, unitPrice: 2.25, setupFee: 0 },
    { minQty: 5000, maxQty: Infinity, unitPrice: 2.00, setupFee: 0 },
  ],
  "30-dram": [
    { minQty: 1, maxQty: 99, unitPrice: 3.50, setupFee: 25 },
    { minQty: 100, maxQty: 499, unitPrice: 3.25, setupFee: 25 },
    { minQty: 500, maxQty: 999, unitPrice: 3.00, setupFee: 0 },
    { minQty: 1000, maxQty: 4999, unitPrice: 2.75, setupFee: 0 },
    { minQty: 5000, maxQty: Infinity, unitPrice: 2.50, setupFee: 0 },
  ],
  "60-dram": [
    { minQty: 1, maxQty: 99, unitPrice: 4.00, setupFee: 25 },
    { minQty: 100, maxQty: 499, unitPrice: 3.75, setupFee: 25 },
    { minQty: 500, maxQty: 999, unitPrice: 3.50, setupFee: 0 },
    { minQty: 1000, maxQty: 4999, unitPrice: 3.25, setupFee: 0 },
    { minQty: 5000, maxQty: Infinity, unitPrice: 3.00, setupFee: 0 },
  ],
  "pet-jar": [
    { minQty: 1, maxQty: 49, unitPrice: 8.50, setupFee: 50 },
    { minQty: 50, maxQty: 199, unitPrice: 8.00, setupFee: 50 },
    { minQty: 200, maxQty: 499, unitPrice: 7.50, setupFee: 0 },
    { minQty: 500, maxQty: 999, unitPrice: 7.00, setupFee: 0 },
    { minQty: 1000, maxQty: Infinity, unitPrice: 6.50, setupFee: 0 },
  ],
  default: [
    { minQty: 1, maxQty: 99, unitPrice: 3.00, setupFee: 25 },
    { minQty: 100, maxQty: 499, unitPrice: 2.75, setupFee: 25 },
    { minQty: 500, maxQty: 999, unitPrice: 2.50, setupFee: 0 },
    { minQty: 1000, maxQty: 4999, unitPrice: 2.25, setupFee: 0 },
    { minQty: 5000, maxQty: Infinity, unitPrice: 2.00, setupFee: 0 },
  ],
}

const LABEL_FINISH_COSTS: Record<string, number> = {
  "Gloss UV": 0.12,
  "Gloss Laminated": 0.1,
  "Drip Off": 0.18,
  "Softouch Lamination": 0.16,
  "Matte Lamination": 0.12,
  "Spot Gloss": 0.14,
  "Gloss": 0.08,
}

const EXTRA_FINISH_COSTS: Record<string, number> = {
  "3D Raised UV": 0.24,
  "Spot Foil": 0.28,
}

const STICKER_MATERIAL_COSTS: Record<string, number> = {
  Holographic: 0.22,
  Silver: 0.18,
  White: 0.1,
  Vinyl: 0.14,
  Clear: 0.12,
  Paper: 0.06,
  Matte: 0.08,
}

function getProductType(modelPath: string): string {
  const path = modelPath.toLowerCase()
  if (path.includes("6-dram")) return "6-dram"
  if (path.includes("13-dram")) return "6-dram"
  if (path.includes("19-dram")) return "19-dram" 
  if (path.includes("30-dram")) return "30-dram"
  if (path.includes("60-dram")) return "60-dram"
  if (path.includes("90-dram")) return "60-dram"
  if (path.includes("pet-jar") || path.includes("pet jar") || path.includes("pre-roll pet jar")) return "pet-jar"
  if (path.includes("dome-jars") || path.includes("dome jars")) return "pet-jar"
  return "default"
}

function getMaterialMultiplier(material: string): number {
  switch (material) {
    case "glossy": return 1.1
    case "frosted": return 1.15
    case "translucent": return 1.05
    case "ceramic": return 1.25
    case "soft-touch": return 1.2
    default: return 1.0
  }
}

export function PriceTable({ 
  selectedModel = "", 
  selectedMaterial = "standard", 
  quantity = 100,
  labelFinishes = [],
  extraFinishes = [],
  stickerMaterials = [],
  className 
}: PriceTableProps) {
  const finishDetails = useMemo(() => {
    const entries = [
      ...labelFinishes.map((name) => ({
        name,
        unitCost: LABEL_FINISH_COSTS[name] ?? 0,
      })),
      ...extraFinishes.map((name) => ({
        name,
        unitCost: EXTRA_FINISH_COSTS[name] ?? 0,
      })),
      ...stickerMaterials.map((name) => ({
        name: `${name} sticker`,
        unitCost: STICKER_MATERIAL_COSTS[name] ?? 0,
      })),
    ].filter((item) => item.unitCost > 0)

    const unitCost = entries.reduce((sum, item) => sum + item.unitCost, 0)

    return {
      entries,
      unitCost,
      totalCost: unitCost * quantity,
    }
  }, [extraFinishes, labelFinishes, quantity, stickerMaterials])

  const pricing = useMemo(() => {
    const productType = getProductType(selectedModel)
    const tiers = PRODUCT_PRICING[productType] || PRODUCT_PRICING.default
    const materialMultiplier = getMaterialMultiplier(selectedMaterial)
    
    return tiers.map(tier => ({
      ...tier,
      unitPrice: tier.unitPrice * materialMultiplier,
      totalPrice:
        ((tier.unitPrice * materialMultiplier) + finishDetails.unitCost) *
          Math.max(tier.minQty, quantity) +
        tier.setupFee
    }))
  }, [finishDetails.unitCost, selectedModel, selectedMaterial, quantity])

  const currentTier = pricing.find(tier => 
    quantity >= tier.minQty && quantity <= tier.maxQty
  ) || pricing[0]

  const baseSubtotal = currentTier.unitPrice * quantity
  const finishSubtotal = finishDetails.totalCost
  const currentTotal = baseSubtotal + finishSubtotal + currentTier.setupFee

  return (
    <div className={cn(
      "rounded-xl border border-slate-200 bg-white p-4 shadow-sm",
      className
    )}>
      <div className="mb-4 flex items-center gap-2">
        <DollarSign className="size-5 text-green-600" />
        <h3 className="font-semibold text-slate-900">Pricing</h3>
      </div>

      {/* Current Selection Summary */}
      <div className="mb-4 rounded-lg bg-slate-50 p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-slate-600">Your Total</span>
          <span className="text-lg font-bold text-slate-900">
            ${currentTotal.toFixed(2)}
          </span>
        </div>
        <div className="text-xs text-slate-500 space-y-1">
          <div className="flex justify-between">
            <span>{quantity} units × ${currentTier.unitPrice.toFixed(2)}</span>
            <span>${baseSubtotal.toFixed(2)}</span>
          </div>
          {finishDetails.totalCost > 0 && (
            <div className="flex justify-between">
              <span>Finish options</span>
              <span>${finishDetails.totalCost.toFixed(2)}</span>
            </div>
          )}
          {currentTier.setupFee > 0 && (
            <div className="flex justify-between">
              <span>Setup fee</span>
              <span>${currentTier.setupFee.toFixed(2)}</span>
            </div>
          )}
        </div>
      </div>

      {finishDetails.entries.length > 0 && (
        <div className="mb-4 rounded-lg border border-slate-200 bg-white p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-medium text-slate-700">Finish pricing</span>
            <span className="text-xs text-slate-500">${finishDetails.unitCost.toFixed(2)}/unit</span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-500">
            {finishDetails.entries.map((item) => (
              <div key={item.name} className="flex justify-between gap-3">
                <span className="truncate">{item.name}</span>
                <span>${item.unitCost.toFixed(2)}/unit</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Price Tiers */}
      <div className="space-y-2">
        <h4 className="text-sm font-medium text-slate-700">Price Breaks</h4>
        {pricing.map((tier, index) => {
          const isActive = tier === currentTier
          return (
            <div
              key={index}
              className={cn(
                "flex items-center justify-between rounded-lg border p-2 text-sm",
                isActive
                  ? "border-green-200 bg-green-50"
                  : "border-slate-200 bg-white"
              )}
            >
              <div className="flex items-center gap-2">
                <Package className="size-3 text-slate-400" />
                <span className={cn(
                  "font-medium",
                  isActive ? "text-green-900" : "text-slate-600"
                )}>
                  {tier.minQty === tier.maxQty ? tier.minQty : 
                   tier.maxQty === Infinity ? `${tier.minQty}+` : 
                   `${tier.minQty}-${tier.maxQty}`}
                </span>
              </div>
              <div className="text-right">
                <div className={cn(
                  "font-semibold",
                  isActive ? "text-green-900" : "text-slate-700"
                )}>
                  ${tier.unitPrice.toFixed(2)}
                </div>
                {finishDetails.unitCost > 0 && (
                  <div className="text-xs text-slate-500">
                    +${finishDetails.unitCost.toFixed(2)} finish
                  </div>
                )}
                {tier.setupFee > 0 && (
                  <div className="text-xs text-slate-500">
                    +${tier.setupFee} setup
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Additional Info */}
      <div className="mt-4 border-t border-slate-200 pt-3">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Truck className="size-3" />
          <span>Free shipping on orders over $500</span>
        </div>
        <div className="mt-1 text-xs text-slate-500">
          Lead time: 5-7 business days after approval
        </div>
      </div>
    </div>
  )
}
