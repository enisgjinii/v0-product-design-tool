"use client"

import { useEffect, useMemo, useState } from "react"
import { AlertCircle, CheckCircle2, Loader2, ShoppingBag, ShoppingCart } from "lucide-react"
import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"

interface PriceTableProps {
  selectedModel?: string
  modelLabel?: string
  selectedColor?: string | null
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
  customTable?: Array<{
    pricePerCase: string
    pricePerPiece: string
    quantity: string
  }> | null
  message?: string
  product: {
    handle: string
    title: string
  }
  shopifyLive: boolean
  tiers: ShopifyTier[]
  metafields?: {
    qtyTable: string[] | null
    priceTable: string[] | null
    unitTable: string[] | null
  }
}

type ThemePricingMessage = {
  type: "themePricingResponse"
  requestId?: string
  pricing?: ShopifyPricingResponse | null
}

type ThemePricingErrorMessage = {
  type: "themePricingError"
  requestId?: string
  error?: string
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
  shopifySearchTerms = [],
  className,
}: PriceTableProps) {
  const [pricing, setPricing] = useState<ShopifyPricingResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [quantity, setQuantity] = useState(100)

  const requestThemePricing = async (searchTerms: string[]) => {
    if (typeof window === "undefined" || window.parent === window) {
      return null
    }

    const requestId = `theme-pricing-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

    return await new Promise<ShopifyPricingResponse | null>((resolve) => {
      let settled = false

      const cleanup = () => {
        window.removeEventListener("message", onMessage)
      }

      const finish = (result: ShopifyPricingResponse | null) => {
        if (settled) return
        settled = true
        cleanup()
        resolve(result)
      }

      const timeout = window.setTimeout(() => {
        finish(null)
      }, 1800)

      const onMessage = (event: MessageEvent<ThemePricingMessage | ThemePricingErrorMessage>) => {
        if (event.source !== window.parent) return
        const payload = event.data
        if (!payload || typeof payload !== "object" || !("type" in payload)) return

        if ((payload.type === "themePricingResponse" || payload.type === "themePricingError") && payload.requestId !== requestId) {
          return
        }

        window.clearTimeout(timeout)

        if (payload.type === "themePricingResponse") {
          finish(payload.pricing ?? null)
          return
        }

        finish(null)
      }

      window.addEventListener("message", onMessage)

      window.parent.postMessage(
        {
          type: "requestThemePricing",
          requestId,
          modelLabel,
          selectedColor,
          searchTerms,
        },
        "*"
      )
    })
  }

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
        const themePricing = await requestThemePricing(searchTerms)
        if (!isCancelled && themePricing?.shopifyLive) {
          setPricing(themePricing)
          setIsLoading(false)
          return
        }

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
          if (!payload.shopifyLive && themePricing?.shopifyLive) {
            setPricing(themePricing)
          } else {
            setPricing(payload)
          }
        }
      } catch (requestError) {
        if (!isCancelled) {
          const themePricing = await requestThemePricing(searchTerms)
          if (themePricing?.shopifyLive) {
            setPricing(themePricing)
            setError(null)
          } else {
            setPricing(null)
            setError(requestError instanceof Error ? requestError.message : "Unable to load Shopify pricing.")
          }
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
    if (!pricing?.shopifyLive || !pricing.tiers.length) return null

    return (
      pricing.tiers.find((tier) => quantity >= tier.minQty && (tier.maxQty === null || quantity <= tier.maxQty)) ??
      pricing.tiers[pricing.tiers.length - 1] ??
      null
    )
  }, [pricing, quantity])

  const currencyCode = pricing?.currencyCode ?? "USD"
  const subtotal = activeTier ? activeTier.unitPrice * quantity : 0

  useEffect(() => {
    if (activeTier?.variantId && window.parent !== window) {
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

  if (!pricing) {
    return null
  }

  if (!pricing.shopifyLive) {
    return (
      <div className={cn("rounded-2xl border border-amber-200 bg-amber-50 p-4", className)}>
        <div className="flex items-start gap-2">
          <AlertCircle className="mt-0.5 size-4 text-amber-600" />
          <div>
            <p className="text-sm font-semibold text-amber-900">Shopify pricing unavailable</p>
            <p className="mt-1 text-xs leading-5 text-amber-800">
              {pricing.message || "Live Shopify pricing is not available for this product right now."}
            </p>
          </div>
        </div>
      </div>
    )
  }

  if (!activeTier) {
    return null
  }

  const customTableRows =
    pricing.customTable && pricing.customTable.length > 0
      ? pricing.customTable
      : pricing.metafields?.qtyTable && pricing.metafields?.priceTable && pricing.metafields?.unitTable
        ? pricing.metafields.qtyTable.map((quantityValue, index) => ({
            pricePerCase: pricing.metafields?.priceTable?.[index] ?? "",
            pricePerPiece: pricing.metafields?.unitTable?.[index] ?? "",
            quantity: quantityValue,
          }))
        : []

  const hasCustomTable = customTableRows.length > 0

  return (
    <div className={cn("space-y-4", className)}>
      {hasCustomTable ? (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-center text-sm border-collapse">
              <thead>
                <tr>
                  <th className="border-b border-slate-200 px-3 py-4 font-bold text-[#003B70]">Quantity</th>
                  <th className="border-b border-l border-slate-200 px-3 py-4 font-bold text-[#003B70]">Price Per Case</th>
                  <th className="border-b border-l border-slate-200 px-3 py-4 font-bold text-[#003B70]">Price Per Piece</th>
                </tr>
              </thead>
              <tbody>
                {customTableRows.map((row, index) => (
                  <tr key={`${row.quantity}-${index}`} className="hover:bg-slate-50 transition">
                    <td className="border-b border-slate-200 px-3 py-3.5 text-slate-700">{row.quantity}</td>
                    <td className="border-b border-l border-slate-200 px-3 py-3.5 text-slate-700">{row.pricePerCase}</td>
                    <td className="border-b border-l border-slate-200 px-3 py-3.5 text-slate-700">{row.pricePerPiece}</td>
                  </tr>
                ))}
                <tr>
                  <td colSpan={3} className="px-4 py-4 text-sm font-semibold text-[#003B70]">
                    For Higher Quantity Pricing, Please{" "}
                    <a href="mailto:info@packthc.com" className="font-bold hover:underline">
                      Email Us
                    </a>{" "}
                    or Call{" "}
                    <a href="tel:+1816PACKTHC" className="font-bold hover:underline">
                      +1(816)PACKTHC
                    </a>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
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

          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr>
                    <th className="border-b border-slate-200 px-3 py-3.5 font-semibold text-slate-600">Quantity</th>
                    <th className="border-b border-l border-slate-200 px-3 py-3.5 font-semibold text-slate-600">Unit Price</th>
                    <th className="border-b border-l border-slate-200 px-3 py-3.5 font-semibold text-slate-600">Compare At</th>
                  </tr>
                </thead>
                <tbody>
                  {pricing.tiers.map((tier) => {
                    const isActive = tier.label === activeTier.label && tier.unitPrice === activeTier.unitPrice

                    return (
                      <tr key={`${tier.label}-${tier.unitPrice}`} className={cn("transition", isActive ? "bg-emerald-50" : "hover:bg-slate-50")}>
                        <td className={cn("border-b border-slate-200 px-3 py-3", isActive ? "text-emerald-900" : "text-slate-800")}>
                          <span className="inline-flex items-center gap-1.5">
                            {isActive ? <CheckCircle2 className="size-4 text-emerald-600" /> : null}
                            {formatTierLabel(tier)}
                          </span>
                        </td>
                        <td className={cn("border-b border-l border-slate-200 px-3 py-3 font-semibold", isActive ? "text-emerald-900" : "text-slate-900")}>
                          {formatMoney(tier.unitPrice, currencyCode)}
                        </td>
                        <td className="border-b border-l border-slate-200 px-3 py-3 text-slate-600">
                          {tier.compareAtPrice && tier.compareAtPrice > tier.unitPrice
                            ? formatMoney(tier.compareAtPrice, currencyCode)
                            : "—"}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Quantity & Add to Cart Form placed directly beneath */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
        <div>
          <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500" htmlFor="price-table-quantity">
            Quantity
          </label>
          <Input
            id="price-table-quantity"
            type="number"
            min={1}
            step={1}
            value={quantity}
            onChange={(event) => {
              const nextValue = Number.parseInt(event.target.value, 10)
              setQuantity(Number.isFinite(nextValue) && nextValue > 0 ? nextValue : 1)
            }}
            className="h-11 rounded-xl border-slate-200 bg-slate-50 text-base"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            if (activeTier?.variantId && window.parent !== window) {
              window.parent.postMessage({
                type: "addToCart",
                variantId: activeTier.variantId,
                quantity: quantity,
              }, "*");
            }
          }}
          disabled={!activeTier?.variantId}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-950 font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <ShoppingCart className="size-5" />
          Add to Cart
        </button>
      </div>
    </div>
  )
}
