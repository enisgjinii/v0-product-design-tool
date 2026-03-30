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

type CustomTableRow = {
  pricePerCase: string
  pricePerPiece: string
  quantity: string
}

function parseGid(gid: string): number {
  return parseInt(gid.split("/").pop() || "", 10) || 0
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

function uniquePush(target: string[], values: Array<string | null | undefined>) {
  for (const value of values) {
    const normalized = normalizeText(value)
    if (normalized.length < 2 || target.includes(normalized)) continue
    target.push(normalized)
  }
}

function safeDecodeURIComponent(value: string) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function buildSearchVariants(rawValue: string | null | undefined) {
  const value = (rawValue ?? "").trim()
  if (!value) return []

  const decoded = safeDecodeURIComponent(value)
  const pathSegments = decoded.split("/").filter(Boolean)
  const fileName = pathSegments[pathSegments.length - 1] ?? decoded
  const folderName = pathSegments[pathSegments.length - 2] ?? ""
  const variants: string[] = []

  uniquePush(variants, [
    decoded,
    fileName,
    folderName,
    `${folderName} ${fileName}`,
    normalizeText(fileName).replace(/\b(cr|v\d+)\b/g, " "),
  ])

  return variants
}

function buildSearchCandidates(body: PricingRequestBody) {
  const candidates: string[] = []

  for (const term of [...(body.searchTerms ?? []), body.modelLabel ?? ""]) {
    uniquePush(candidates, buildSearchVariants(term))
  }

  return candidates.sort((left, right) => right.length - left.length)
}

function scoreTextMatch(haystack: string, needle: string) {
  if (!haystack || !needle) return 0
  if (haystack === needle) return 500
  if (haystack.includes(needle)) return 250

  const haystackTokens = new Set(haystack.split(" "))
  return needle.split(" ").reduce((score, token) => {
    if (token.length < 2) return score
    if (haystackTokens.has(token)) {
      return score + token.length * 8 + (/\d/.test(token) ? 60 : 0)
    }

    if (/\d/.test(token)) {
      return score - 25
    }

    return score
  }, 0)
}

function hasMetafieldData(product: ShopifyProduct) {
  return Boolean(product.qtyTable?.value || product.priceTable?.value || product.unitTable?.value)
}

function pickBestProduct(products: ShopifyProduct[], searchCandidates: string[]) {
  let bestProduct: ShopifyProduct | null = null
  let bestScore = Number.NEGATIVE_INFINITY

  for (const product of products) {
    const searchText = normalizeText(
      `${product.title} ${product.handle} ${product.variants.nodes.map((variant) => `${variant.title} ${variant.sku ?? ""}`).join(" ")}`
    )

    const score =
      searchCandidates.reduce((total, candidate) => total + scoreTextMatch(searchText, candidate), 0) +
      (hasMetafieldData(product) ? 75 : 0)

    if (score > bestScore) {
      bestScore = score
      bestProduct = product
    }
  }

  return {
    product: bestProduct,
    score: bestScore,
  }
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

  if (allowExact) {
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

function parseJsonValue(rawValue: string | null | undefined): unknown {
  if (!rawValue) return null

  try {
    return JSON.parse(rawValue)
  } catch {
    return null
  }
}

function normalizeStringList(rawValue: string | null | undefined) {
  if (!rawValue) return null

  const parsed = parseJsonValue(rawValue)
  if (Array.isArray(parsed)) {
    const values = parsed
      .map((item) => (item == null ? "" : String(item).trim()))
      .filter(Boolean)
    return values.length ? values : null
  }

  if (typeof parsed === "string") {
    return normalizeStringList(parsed)
  }

  const fallback = rawValue
    .split(/\r?\n|[,;|]/)
    .map((item) => item.trim())
    .filter(Boolean)

  return fallback.length ? fallback : null
}

function normalizeCustomTableRows(product: ShopifyProduct): CustomTableRow[] | null {
  const qtyValues = normalizeStringList(product.qtyTable?.value)
  const priceValues = normalizeStringList(product.priceTable?.value)
  const unitValues = normalizeStringList(product.unitTable?.value)

  if (qtyValues && priceValues && unitValues) {
    const rowCount = Math.min(qtyValues.length, priceValues.length, unitValues.length)
    if (rowCount > 0) {
      return Array.from({ length: rowCount }, (_, index) => ({
        pricePerCase: priceValues[index] ?? "",
        pricePerPiece: unitValues[index] ?? "",
        quantity: qtyValues[index] ?? "",
      })).filter((row) => row.quantity || row.pricePerCase || row.pricePerPiece)
    }
  }

  const structuredSources = [product.qtyTable?.value, product.priceTable?.value, product.unitTable?.value]
    .map(parseJsonValue)
    .filter(Array.isArray)

  for (const source of structuredSources) {
    const rows = source
      .map((item) => {
        if (!item || typeof item !== "object") return null
        const row = item as Record<string, unknown>
        const quantity = row.quantity ?? row.qty ?? row.label
        const pricePerCase = row.pricePerCase ?? row.casePrice ?? row.price ?? row.case_price
        const pricePerPiece = row.pricePerPiece ?? row.unitPrice ?? row.unit ?? row.piecePrice ?? row.unit_price

        if (!quantity && !pricePerCase && !pricePerPiece) return null

        return {
          pricePerCase: pricePerCase == null ? "" : String(pricePerCase).trim(),
          pricePerPiece: pricePerPiece == null ? "" : String(pricePerPiece).trim(),
          quantity: quantity == null ? "" : String(quantity).trim(),
        }
      })
      .filter((row): row is CustomTableRow => Boolean(row))

    if (rows.length) return rows
  }

  return null
}

function buildUnavailablePricingResponse(body: PricingRequestBody, message: string) {
  return NextResponse.json({
    currencyCode: "USD",
    product: {
      handle: "custom-product",
      title: body.modelLabel || "Custom Product",
    },
    tiers: [],
    shopifyLive: false,
    message,
    customTable: null,
    metafields: {
      qtyTable: null,
      priceTable: null,
      unitTable: null,
    },
  })
}

async function queryShopifyProducts(searchTerm: string) {
  const domain = process.env.SHOPIFY_STORE_DOMAIN?.trim()
  const token = process.env.SHOPIFY_STOREFRONT_TOKEN?.trim()
  const apiVersion = process.env.SHOPIFY_API_VERSION || "2025-01"

  // If missing token, return empty array to trigger fallback
  if (!domain || !token || token === "YOUR_STOREFRONT_TOKEN_HERE") {
    return []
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
    const domain = process.env.SHOPIFY_STORE_DOMAIN?.trim()
    const token = process.env.SHOPIFY_STOREFRONT_TOKEN?.trim()

    if (!searchCandidates.length) {
      return NextResponse.json(
        { error: "A product search term is required to load Shopify pricing." },
        { status: 400 }
      )
    }

    if (!domain || !token || token === "YOUR_STOREFRONT_TOKEN_HERE") {
      return buildUnavailablePricingResponse(
        body,
        "Shopify pricing is not configured yet. Add a valid SHOPIFY_STOREFRONT_TOKEN in .env.local to enable live pricing."
      )
    }

    const matchedProducts = new Map<string, ShopifyProduct>()

    for (const candidate of searchCandidates) {
      const products = await queryShopifyProducts(candidate)
      for (const product of products) {
        matchedProducts.set(product.id, product)
      }
    }

    const { product: matchedProduct, score: matchedScore } = pickBestProduct(
      Array.from(matchedProducts.values()),
      searchCandidates
    )

    if (!matchedProduct || matchedScore <= 0) {
      return buildUnavailablePricingResponse(
        body,
        "We couldn't match this model to a Shopify product yet. Try passing a more specific product or handle in the URL."
      )
    }

    const quantityTiers = matchedProduct.variants.nodes
      .map(extractQuantityTier)
      .filter((tier): tier is PricingTier => Boolean(tier))
      .sort((left, right) => left.minQty - right.minQty)

    const preferredVariant = pickVariantForColor(matchedProduct.variants.nodes, body.selectedColor)
    const currencyCode =
      preferredVariant?.price.currencyCode ?? matchedProduct.priceRange.minVariantPrice.currencyCode
    const customTable = normalizeCustomTableRows(matchedProduct)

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
      customTable,
      metafields: {
        qtyTable: customTable?.map((row) => row.quantity) ?? normalizeStringList(matchedProduct.qtyTable?.value),
        priceTable: customTable?.map((row) => row.pricePerCase) ?? normalizeStringList(matchedProduct.priceTable?.value),
        unitTable: customTable?.map((row) => row.pricePerPiece) ?? normalizeStringList(matchedProduct.unitTable?.value),
      }
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load Shopify pricing."
    if (/storefront token|unauthorized|shopify request failed/i.test(message)) {
      return buildUnavailablePricingResponse(
        {},
        "Shopify rejected the configured Storefront token. Replace SHOPIFY_STOREFRONT_TOKEN with a valid Storefront API token."
      )
    }

    return NextResponse.json({ error: message }, { status: 500 })
  }
}
