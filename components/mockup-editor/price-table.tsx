"use client"

import { useEffect, useMemo, useState } from "react"
import { AlertCircle, CheckCircle2, Loader2, ShoppingBag } from "lucide-react"
import { cn } from "@/lib/utils"

interface PriceTableProps {
  selectedModel?: string
  modelLabel?: string
  selectedColor?: string | null
  quantity?: number
  shopifySearchTerms?: string[]
  className?: string
}

type ShopifyTier = {
  compareAtPrice: number | null
  label: string
  maxQty: number | null
  minQty: number
  unitPrice: number
  variantId?: number
}

type ShopifyPricingResponse = {
  currencyCode: string
  product: {
    handle: string
    title: string
  }
  tiers: ShopifyTier[]
}

function formatMoney(value: number, currencyCode: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

function formatTierLabel(tier: ShopifyTier) {
  if (tier.maxQty === null) return `${tier.minQty}+`
  if (tier.minQty === tier.maxQty) return `${tier.minQty}`
  return `${tier.minQty}-${tier.maxQty}`
}

export function PriceTable({
  selectedModel = "",
  modelLabel,
  selectedColor,
  quantity = 100,
  shopifySearchTerms = [],
  className,
}: PriceTableProps) {
  const [pricing, setPricing] = useState<ShopifyPricingResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    let isCancelled = false

    const loadPricing = async () => {
      const searchTerms = shopifySearchTerms.filter(Boolean)
      if (!searchTerms.length && !modelLabel && !selectedModel) {
        setPricing(null)
        setError("No Shopify product is selected yet.")
        return
      }

      setIsLoading(true)
      setError(null)

      try {
        const response = await fetch("/api/shopify/pricing", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            modelLabel,
            searchTerms,
            selectedColor,
          }),
        })

        const payload = (await response.json()) as ShopifyPricingResponse & { error?: string }
        if (!response.ok) {
          throw new Error(payload.error || "Unable to load Shopify pricing.")
        }

        if (!isCancelled) {
          setPricing(payload)
        }
      } catch (requestError) {
        if (!isCancelled) {
          setPricing(null)
          setError(requestError instanceof Error ? requestError.message : "Unable to load Shopify pricing.")
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false)
        }
      }
    }

    void loadPricing()

    return () => {
      isCancelled = true
    }
  }, [modelLabel, selectedColor, selectedModel, shopifySearchTerms])

  const activeTier = useMemo(() => {
    if (!pricing?.tiers.length) return null

    return (
      pricing.tiers.find((tier) => quantity >= tier.minQty && (tier.maxQty === null || quantity <= tier.maxQty)) ??
      pricing.tiers[pricing.tiers.length - 1] ??
      null
    )
  }, [pricing, quantity])

  const currencyCode = pricing?.currencyCode ?? "USD"
  const subtotal = activeTier ? activeTier.unitPrice * quantity : 0
  const hasQuantityPricing = (pricing?.tiers.length ?? 0) > 1

  useEffect(() => {
    if (activeTier && window.parent !== window) {
      window.parent.postMessage({
        type: "updatePricing",
        variantId: activeTier.variantId,
        quantity: quantity,
        price: activeTier.unitPrice,
        subtotal: subtotal
      }, "*");
    }
  }, [activeTier, quantity, subtotal]);

  if (isLoading) {
    return (
      <div className={cn("rounded-2xl border border-slate-200 bg-white p-4", className)}>
        <div className="flex items-center gap-2 text-sm font-medium text-slate-600">
          <Loader2 className="size-4 animate-spin" />
          Loading live Shopify pricing
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className={cn("rounded-2xl border border-amber-200 bg-amber-50 p-4", className)}>
        <div className="flex items-start gap-2">
          <AlertCircle className="mt-0.5 size-4 text-amber-600" />
          <div>
            <p className="text-sm font-semibold text-amber-900">Shopify pricing unavailable</p>
            <p className="mt-1 text-xs leading-5 text-amber-800">{error}</p>
          </div>
        </div>
      </div>
    )
  }

  if (!pricing || !activeTier) {
    return null
  }

  return (
    <div className={cn("space-y-3", className)}>
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ShoppingBag className="size-4 text-slate-500" />
              <p className="text-sm font-semibold text-slate-950">Live pricing</p>
            </div>
            <p className="mt-1 truncate text-xs text-slate-500">{pricing.product.title}</p>
          </div>
          <div className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
            Shopify
          </div>
        </div>

        <div className="mt-4 rounded-2xl bg-slate-50 p-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500">Subtotal</p>
              <p className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-slate-950">
                {formatMoney(subtotal, currencyCode)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Unit price</p>
              <p className="text-base font-semibold text-slate-900">
                {formatMoney(activeTier.unitPrice, currencyCode)}
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
            <span>{quantity} units</span>
            <span>{formatTierLabel(activeTier)} tier</span>
            {activeTier.compareAtPrice && activeTier.compareAtPrice > activeTier.unitPrice ? (
              <span className="text-slate-500 line-through">
                {formatMoney(activeTier.compareAtPrice, currencyCode)}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {hasQuantityPricing ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-950">Quantity pricing</p>
              <p className="text-xs text-slate-500">Directly from Shopify variants</p>
            </div>
          </div>

          <div className="space-y-2">
            {pricing.tiers.map((tier) => {
              const isActive = tier.label === activeTier.label && tier.unitPrice === activeTier.unitPrice

              return (
                <div
                  key={`${tier.label}-${tier.unitPrice}`}
                  className={cn(
                    "flex items-center justify-between rounded-xl border px-3 py-3 transition",
                    isActive ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-slate-50"
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {isActive ? <CheckCircle2 className="size-4 text-emerald-600" /> : null}
                      <p className={cn("text-sm font-medium", isActive ? "text-emerald-900" : "text-slate-800")}>
                        {formatTierLabel(tier)}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className={cn("text-sm font-semibold", isActive ? "text-emerald-900" : "text-slate-900")}>
                      {formatMoney(tier.unitPrice, currencyCode)}
                    </p>
                    <p className="text-[11px] text-slate-500">per unit</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : null}
    </div>
  )
}
