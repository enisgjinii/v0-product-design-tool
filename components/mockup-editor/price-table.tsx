"use client"

import { useEffect, useMemo, useState } from "react"
import { AlertCircle, CheckCircle2, Loader2, ShoppingBag, ShoppingCart } from "lucide-react"
import { cn } from "@/lib/utils"
import { useToast } from "@/hooks/use-toast"
import { Input } from "@/components/ui/input"

interface PriceTableProps {
  selectedModel?: string
  modelLabel?: string
  selectedColor?: string | null
  shopifySearchTerms?: string[]
  cartProperties?: Record<string, string>
  prepareCartProperties?: () => Promise<Record<string, string>>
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

type ParentCartMessage =
  | {
      type: "cartAddSuccess"
    }
  | {
      type: "cartAddError"
      error?: string
    }

type ParsedPricingTier = {
  compareAtPrice: number | null
  label: string
  maxQty: number | null
  minQty: number
  pricePerCase: number
  pricePerPiece: number | null
  variantId?: number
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

function formatQuantityLabel(quantity: number, noun: string) {
  return `${quantity} ${noun}${quantity === 1 ? "" : "s"}`
}

function parseQuantityRange(rawValue: string) {
  const value = rawValue.toLowerCase().replace(/,/g, " ").trim()
  const rangeMatch = value.match(/(\d+)\s*[-–]\s*(\d+)/)
  if (rangeMatch) {
    const minQty = Number.parseInt(rangeMatch[1] ?? "", 10)
    const maxQty = Number.parseInt(rangeMatch[2] ?? "", 10)
    if (Number.isFinite(minQty) && Number.isFinite(maxQty)) {
      return {
        label: `${minQty}-${maxQty}`,
        maxQty,
        minQty,
      }
    }
  }

  const plusMatch = value.match(/(\d+)(?:\s*[a-z]+)*\s*\+/)
  if (plusMatch) {
    const minQty = Number.parseInt(plusMatch[1] ?? "", 10)
    if (Number.isFinite(minQty)) {
      return {
        label: `${minQty}+`,
        maxQty: null,
        minQty,
      }
    }
  }

  const exactMatch = value.match(/^(\d+)(?:\s*[a-z]+)*$/)
  if (exactMatch) {
    const exactQty = Number.parseInt(exactMatch[1] ?? "", 10)
    if (Number.isFinite(exactQty)) {
      return {
        label: `${exactQty}`,
        maxQty: exactQty,
        minQty: exactQty,
      }
    }
  }

  return null
}

function parseMoneyValue(rawValue: string | number | null | undefined) {
  if (typeof rawValue === "number") {
    return Number.isFinite(rawValue) ? rawValue : null
  }

  if (typeof rawValue !== "string") return null

  const normalized = rawValue.replace(/[^0-9.-]+/g, "")
  if (!normalized) return null

  const parsed = Number.parseFloat(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

function buildCustomPricingTiers(
  rows: Array<{ pricePerCase: string; pricePerPiece: string; quantity: string }>,
  fallbackVariantId?: number
) {
  return rows
    .map<ParsedPricingTier | null>((row) => {
      const parsedRange = parseQuantityRange(row.quantity)
      const pricePerCase = parseMoneyValue(row.pricePerCase)
      const pricePerPiece = parseMoneyValue(row.pricePerPiece)

      if (!parsedRange || pricePerCase === null) {
        return null
      }

      return {
        ...parsedRange,
        compareAtPrice: null,
        pricePerCase,
        pricePerPiece,
        variantId: fallbackVariantId,
      }
    })
    .filter((tier): tier is ParsedPricingTier => Boolean(tier))
    .sort((left, right) => left.minQty - right.minQty)
}

function toParsedPricingTier(tier: ShopifyTier | null | undefined): ParsedPricingTier | null {
  if (!tier) return null

  return {
    compareAtPrice: tier.compareAtPrice,
    label: tier.label,
    maxQty: tier.maxQty,
    minQty: tier.minQty,
    pricePerCase: tier.unitPrice,
    pricePerPiece: null,
    variantId: tier.variantId,
  }
}

export function PriceTable({
  selectedModel = "",
  modelLabel,
  selectedColor,
  shopifySearchTerms = [],
  cartProperties = {},
  prepareCartProperties,
  className,
}: PriceTableProps) {
  const { toast } = useToast()
  const [pricing, setPricing] = useState<ShopifyPricingResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const [cartState, setCartState] = useState<"idle" | "submitting" | "success" | "error">("idle")
  const [cartMessage, setCartMessage] = useState<string | null>(null)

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

  useEffect(() => {
    if (typeof window === "undefined" || window.parent === window) return

    let resetTimer: number | null = null

    const scheduleReset = () => {
      if (resetTimer) {
        window.clearTimeout(resetTimer)
      }

      resetTimer = window.setTimeout(() => {
        setCartState("idle")
        setCartMessage(null)
      }, 2600)
    }

    const onMessage = (event: MessageEvent<ParentCartMessage>) => {
      if (event.source !== window.parent) return
      const payload = event.data
      if (!payload || typeof payload !== "object" || !("type" in payload)) return

      if (payload.type === "cartAddSuccess") {
        setCartState("success")
        setCartMessage("Added to cart")
        toast({
          title: "Success",
          description: "Product added to cart",
          variant: "default",
        })
        scheduleReset()
      }

      if (payload.type === "cartAddError") {
        setCartState("error")
        const errorMsg = payload.error || "Unable to add to cart"
        setCartMessage(errorMsg)
        toast({
          title: "Error",
          description: errorMsg,
          variant: "destructive",
        })
        scheduleReset()
      }
    }

    window.addEventListener("message", onMessage)

    return () => {
      window.removeEventListener("message", onMessage)
      if (resetTimer) {
        window.clearTimeout(resetTimer)
      }
    }
  }, [])

  const customTableRows = useMemo(
    () =>
      pricing?.customTable && pricing.customTable.length > 0
        ? pricing.customTable
        : pricing?.metafields?.qtyTable && pricing.metafields?.priceTable && pricing.metafields?.unitTable
          ? pricing.metafields.qtyTable.map((quantityValue, index) => ({
              pricePerCase: pricing.metafields?.priceTable?.[index] ?? "",
              pricePerPiece: pricing.metafields?.unitTable?.[index] ?? "",
              quantity: quantityValue,
            }))
          : [],
    [pricing]
  )

  const fallbackVariantId = useMemo(
    () => pricing?.tiers.find((tier) => tier.variantId)?.variantId,
    [pricing]
  )

  const customPricingTiers = useMemo(
    () => buildCustomPricingTiers(customTableRows, fallbackVariantId),
    [customTableRows, fallbackVariantId]
  )

  const activeTier = useMemo(() => {
    if (!pricing?.shopifyLive || !pricing.tiers.length) return null

    return (
      pricing.tiers.find((tier) => quantity >= tier.minQty && (tier.maxQty === null || quantity <= tier.maxQty)) ??
      pricing.tiers[pricing.tiers.length - 1] ??
      null
    )
  }, [pricing, quantity])

  const activePricing = useMemo<ParsedPricingTier | null>(() => {
    if (!pricing?.shopifyLive) return null

    if (customPricingTiers.length > 0) {
      return (
        customPricingTiers.find((tier) => quantity >= tier.minQty && (tier.maxQty === null || quantity <= tier.maxQty)) ??
        customPricingTiers[customPricingTiers.length - 1] ??
        null
      )
    }

    return toParsedPricingTier(activeTier)
  }, [activeTier, customPricingTiers, pricing])

  const currencyCode = pricing?.currencyCode ?? "USD"
  const subtotal = activePricing ? activePricing.pricePerCase * quantity : 0

  const hasCustomTable = customTableRows.length > 0

  useEffect(() => {
    if (activePricing?.variantId && window.parent !== window) {
      window.parent.postMessage({
        type: "updatePricing",
        variantId: activePricing.variantId,
        quantity: quantity,
        price: activePricing.pricePerCase,
        pricePerCase: activePricing.pricePerCase,
        pricePerPiece: activePricing.pricePerPiece,
        subtotal: subtotal
      }, "*");
    }
  }, [activePricing, quantity, subtotal]);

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

  if (!activePricing) {
    return null
  }

  const cartButtonLabel =
    cartState === "submitting"
      ? "Adding…"
      : cartState === "success"
        ? "Added to Cart"
        : cartState === "error"
          ? "Try Again"
          : "Add to Cart"

  return (
    <div className={cn("space-y-4", className)}>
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
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500">Cases subtotal</p>
              <p className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-slate-950">
                {formatMoney(subtotal, currencyCode)}
              </p>
            </div>
            <div className="space-y-1 text-right">
              <div>
                <p className="text-xs text-slate-500">Price per case</p>
                <p className="text-base font-semibold text-slate-900">
                  {formatMoney(activePricing.pricePerCase, currencyCode)}
                </p>
              </div>
              {activePricing.pricePerPiece !== null ? (
                <div>
                  <p className="text-xs text-slate-500">Price per piece</p>
                  <p className="text-sm font-semibold text-slate-700">
                    {formatMoney(activePricing.pricePerPiece, currencyCode)}
                  </p>
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
            <span>{formatQuantityLabel(quantity, "case")}</span>
            <span>{activePricing.label} tier</span>
            {activePricing.compareAtPrice && activePricing.compareAtPrice > activePricing.pricePerCase ? (
              <span className="text-slate-500 line-through">
                {formatMoney(activePricing.compareAtPrice, currencyCode)}
              </span>
            ) : null}
          </div>
        </div>
      </div>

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
                {customTableRows.map((row, index) => {
                  const parsedTier = customPricingTiers[index]
                  const isActive =
                    parsedTier &&
                    parsedTier.label === activePricing.label &&
                    parsedTier.pricePerCase === activePricing.pricePerCase

                  return (
                    <tr key={`${row.quantity}-${index}`} className={cn("transition", isActive ? "bg-emerald-50" : "hover:bg-slate-50")}>
                      <td className={cn("border-b border-slate-200 px-3 py-3.5", isActive ? "font-semibold text-emerald-900" : "text-slate-700")}>
                        <span className="inline-flex items-center gap-1.5">
                          {isActive ? <CheckCircle2 className="size-4 text-emerald-600" /> : null}
                          {row.quantity}
                        </span>
                      </td>
                      <td className={cn("border-b border-l border-slate-200 px-3 py-3.5", isActive ? "font-semibold text-emerald-900" : "text-slate-700")}>
                        {row.pricePerCase}
                      </td>
                      <td className={cn("border-b border-l border-slate-200 px-3 py-3.5", isActive ? "font-semibold text-emerald-900" : "text-slate-700")}>
                        {row.pricePerPiece}
                      </td>
                    </tr>
                  )
                })}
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
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr>
                  <th className="border-b border-slate-200 px-3 py-3.5 font-semibold text-slate-600">Quantity</th>
                  <th className="border-b border-l border-slate-200 px-3 py-3.5 font-semibold text-slate-600">Price Per Case</th>
                  <th className="border-b border-l border-slate-200 px-3 py-3.5 font-semibold text-slate-600">Compare At</th>
                </tr>
              </thead>
              <tbody>
                {pricing.tiers.map((tier) => {
                  const isActive = tier.label === activeTier?.label && tier.unitPrice === activeTier?.unitPrice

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
      )}

      {/* Quantity & Add to Cart Form placed directly beneath */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
        <div>
          <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500" htmlFor="price-table-quantity">
            Cases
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
          onClick={async () => {
            if (activePricing?.variantId && window.parent !== window) {
              setCartState("submitting")
              setCartMessage(null)

              const resolvedProperties = prepareCartProperties
                ? await prepareCartProperties()
                : cartProperties

              window.parent.postMessage({
                type: "addToCart",
                variantId: activePricing.variantId,
                quantity: quantity,
                properties: resolvedProperties,
              }, "*");
            }
          }}
          disabled={!activePricing?.variantId || cartState === "submitting"}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-950 font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <ShoppingCart className="size-5" />
          {cartButtonLabel}
        </button>

        {cartMessage ? <p className={cn("text-xs", cartState === "error" ? "text-rose-600" : "text-emerald-700")}>{cartMessage}</p> : null}
      </div>
    </div>
  )
}
