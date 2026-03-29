import { NextResponse } from "next/server"

type PricingRequestBody = {
  modelLabel?: string
  searchTerms?: string[]
  selectedColor?: string | null
}

type ShopifyMoney = {
  amount: string
  currencyCode: string
}

type ShopifyVariant = {
  availableForSale: boolean
  compareAtPrice: ShopifyMoney | null
  id: string
  price: ShopifyMoney
  selectedOptions: Array<{ name: string; value: string }>
  sku: string | null
  title: string
}

type ShopifyProduct = {
  handle: string
  id: string
  priceRange: {
    maxVariantPrice: ShopifyMoney
    minVariantPrice: ShopifyMoney
  }
  title: string
  variants: {
    nodes: ShopifyVariant[]
  }
  qtyTable?: { value: string } | null
  priceTable?: { value: string } | null
  unitTable?: { value: string } | null
}

type ShopifyGraphQLResponse = {
  data?: {
    products?: {
      nodes?: ShopifyProduct[]
    }
  }
  errors?: Array<{ message?: string }>
}

type PricingTier = {
  compareAtPrice: number | null
  label: string
  maxQty: number | null
  minQty: number
  unitPrice: number
  variantId?: number
}

function parseGid(gid: string): number {
  return parseInt(gid.split('/').pop() || '', 10) || 0;
}

function normalizeText(value: string | null | undefined) {
  return (value ?? "")
    .toLowerCase()
    .replace(/%20/g, " ")
    .replace(/[_/]+/g, " ")
    .replace(/\.glb$/i, "")
    .replace(/\b(clear|black|white|gold|golden|amber|blue|green|red|pink|purple|gray|grey|smoke|matte)\b/g, " ")
    .replace(/[^a-z0-9+ -]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function buildSearchCandidates(body: PricingRequestBody) {
  const derived = normalizeText(body.modelLabel)
  const terms = [...(body.searchTerms ?? []), body.modelLabel ?? "", derived]

  return Array.from(
    new Set(
      terms
        .map((term) => normalizeText(term))
        .filter((term) => term.length >= 2)
    )
  )
}

function scoreTextMatch(haystack: string, needle: string) {
  if (!haystack || !needle) return 0
  if (haystack === needle) return 500
  if (haystack.includes(needle)) return 250

  const haystackTokens = new Set(haystack.split(" "))
  return needle.split(" ").reduce((score, token) => {
    if (token.length < 2) return score
    return haystackTokens.has(token) ? score + token.length * 8 : score
  }, 0)
}

function pickBestProduct(products: ShopifyProduct[], searchCandidates: string[]) {
  let bestProduct: ShopifyProduct | null = null
  let bestScore = Number.NEGATIVE_INFINITY

  for (const product of products) {
    const searchText = normalizeText(
      `${product.title} ${product.handle} ${product.variants.nodes.map((variant) => `${variant.title} ${variant.sku ?? ""}`).join(" ")}`
    )

    const score = searchCandidates.reduce((total, candidate) => total + scoreTextMatch(searchText, candidate), 0)

    if (score > bestScore) {
      bestScore = score
      bestProduct = product
    }
  }

  return bestProduct
}

function parseQuantityRange(rawValue: string, allowExact: boolean) {
  const value = rawValue.toLowerCase().replace(/,/g, "").trim()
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

  const plusMatch = value.match(/(\d+)\s*\+/)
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

  if (allowExact) {
    const exactMatch = value.match(/^(\d+)$/)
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
  }

  return null
}

function extractQuantityTier(variant: ShopifyVariant): PricingTier | null {
  const quantityOptions = variant.selectedOptions.filter((option) =>
    /qty|quant|quantity|units|unit count|count/i.test(option.name)
  )

  for (const option of quantityOptions) {
    const parsed = parseQuantityRange(option.value, true)
    if (parsed) {
      return {
        ...parsed,
        compareAtPrice: variant.compareAtPrice ? Number.parseFloat(variant.compareAtPrice.amount) : null,
        unitPrice: Number.parseFloat(variant.price.amount),
        variantId: parseGid(variant.id),
      }
    }
  }

  const titleRange = parseQuantityRange(variant.title, false)
  if (!titleRange) return null

  return {
    ...titleRange,
    compareAtPrice: variant.compareAtPrice ? Number.parseFloat(variant.compareAtPrice.amount) : null,
    unitPrice: Number.parseFloat(variant.price.amount),
    variantId: parseGid(variant.id),
  }
}

function pickVariantForColor(variants: ShopifyVariant[], selectedColor: string | null | undefined) {
  if (!variants.length) return null
  const color = normalizeText(selectedColor)
  if (!color) return variants[0] ?? null

  let bestVariant: ShopifyVariant | null = variants[0] ?? null
  let bestScore = Number.NEGATIVE_INFINITY

  for (const variant of variants) {
    const searchText = normalizeText(
      `${variant.title} ${variant.selectedOptions.map((option) => option.value).join(" ")}`
    )
    const score = scoreTextMatch(searchText, color)
    if (score > bestScore) {
      bestScore = score
      bestVariant = variant
    }
  }

  return bestVariant
}

async function queryShopifyProducts(searchTerm: string) {
  const domain = process.env.SHOPIFY_STORE_DOMAIN
  const token = process.env.SHOPIFY_STOREFRONT_TOKEN
  const apiVersion = process.env.SHOPIFY_API_VERSION || "2025-01"

  // If missing token, return empty array to trigger fallback
  if (!domain || !token || token === "YOUR_STOREFRONT_TOKEN_HERE") {
    return [];
  }

  const response = await fetch(`https://${domain}/api/${apiVersion}/graphql.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Storefront-Access-Token": token,
    },
    body: JSON.stringify({
      query: `
        query PricingProducts($query: String!) {
          products(first: 12, query: $query, sortKey: RELEVANCE) {
            nodes {
              id
              title
              handle
              qtyTable: metafield(namespace: "custom", key: "quantity_table") { value }
              priceTable: metafield(namespace: "custom", key: "price_table") { value }
              unitTable: metafield(namespace: "custom", key: "unit_table") { value }
              priceRange {
                minVariantPrice {
                  amount
                  currencyCode
                }
                maxVariantPrice {
                  amount
                  currencyCode
                }
              }
              variants(first: 100) {
                nodes {
                  id
                  title
                  sku
                  availableForSale
                  price {
                    amount
                    currencyCode
                  }
                  compareAtPrice {
                    amount
                    currencyCode
                  }
                  selectedOptions {
                    name
                    value
                  }
                }
              }
            }
          }
        }
      `,
      variables: {
        query: searchTerm,
      },
    }),
    cache: "no-store",
  })

  if (response.status === 401) {
    throw new Error("The Shopify Storefront token is invalid or missing the required Storefront API scopes.")
  }

  if (!response.ok) {
    throw new Error(`Shopify request failed with status ${response.status}.`)
  }

  const payload = (await response.json()) as ShopifyGraphQLResponse
  if (payload.errors?.length) {
    throw new Error(payload.errors[0]?.message || "Shopify returned a GraphQL error.")
  }

  return payload.data?.products?.nodes ?? []
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as PricingRequestBody
    const searchCandidates = buildSearchCandidates(body)

    if (!searchCandidates.length) {
      return NextResponse.json(
        { error: "A product search term is required to load Shopify pricing." },
        { status: 400 }
      )
    }

    let matchedProduct: ShopifyProduct | null = null

    for (const candidate of searchCandidates) {
      const products = await queryShopifyProducts(candidate)
      if (!products.length) continue

      matchedProduct = pickBestProduct(products, searchCandidates)
      if (matchedProduct) break
    }

    if (!matchedProduct) {
      // Fallback: No Shopify product found or token missing, return default pricing
      return NextResponse.json({
        currencyCode: "USD",
        product: {
          handle: "custom-product",
          title: body.modelLabel || "Custom Product",
        },
        tiers: [
          {
            compareAtPrice: null,
            label: "Standard price",
            maxQty: null,
            minQty: 1,
            unitPrice: 9.99,
            variantId: 0,
          },
        ],
        shopifyLive: false,
        message: "Live Shopify pricing unavailable, using default pricing."
      })
    }

    const quantityTiers = matchedProduct.variants.nodes
      .map(extractQuantityTier)
      .filter((tier): tier is PricingTier => Boolean(tier))
      .sort((left, right) => left.minQty - right.minQty)

    const preferredVariant = pickVariantForColor(matchedProduct.variants.nodes, body.selectedColor)
    const currencyCode =
      preferredVariant?.price.currencyCode ?? matchedProduct.priceRange.minVariantPrice.currencyCode

    return NextResponse.json({
      currencyCode,
      product: {
        handle: matchedProduct.handle,
        title: matchedProduct.title,
      },
      tiers:
        quantityTiers.length > 0
          ? quantityTiers
          : [
              {
                compareAtPrice: preferredVariant?.compareAtPrice ? Number.parseFloat(preferredVariant.compareAtPrice.amount) : null,
                label: "Standard price",
                maxQty: null,
                minQty: 1,
                unitPrice: preferredVariant
                  ? Number.parseFloat(preferredVariant.price.amount)
                  : Number.parseFloat(matchedProduct.priceRange.minVariantPrice.amount),
                variantId: preferredVariant ? parseGid(preferredVariant.id) : undefined,
              },
            ],
      shopifyLive: true,
      metafields: {
        qtyTable: matchedProduct.qtyTable?.value ? JSON.parse(matchedProduct.qtyTable.value) : null,
        priceTable: matchedProduct.priceTable?.value ? JSON.parse(matchedProduct.priceTable.value) : null,
        unitTable: matchedProduct.unitTable?.value ? JSON.parse(matchedProduct.unitTable.value) : null,
      }
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load Shopify pricing."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
