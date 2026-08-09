export type ManifestModel = {
  category?: string
  id?: string
  name?: string
  path: string
}

export type ModelMatchResult = {
  matched: boolean
  model: ManifestModel | null
  score: number
}

const MODEL_COLOR_TOKENS = [
  "black",
  "white",
  "clear",
  "transparent",
  "red",
  "blue",
  "green",
  "yellow",
  "orange",
  "purple",
  "pink",
  "gray",
  "grey",
  "gold",
  "golden",
  "amber",
  "smoke",
  "matte",
] as const

export const GATE_KEYWORDS = [
  "dram",
  "pop top",
  "poptop",
  "aviator",
  "mylar",
  "grinder",
  "unicorn",
  "spiral",
  "sprial",
  "pouch",
  "preroll",
  "pre roll",
  "blunt",
  "acrylic",
  "dome",
  "cartridge",
] as const

/** Minimum score required to accept a fuzzy model match (fail closed below this). */
export const MIN_MATCH_SCORE = 60

export function normalizeModelSearchText(value: string | null | undefined): string {
  if (!value) return ""

  return value
    .toLowerCase()
    .replace(/%20/g, " ")
    .replace(/[_/]+/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export function getGateKeywords(searchText: string): string[] {
  const matched: string[] = []

  for (const keyword of GATE_KEYWORDS) {
    if (searchText.includes(keyword)) matched.push(keyword)
  }

  const hasCone = searchText.includes(" cone") || searchText.includes("cone ")
  if (searchText.includes("preroll") && !searchText.includes("prerolled") && !hasCone) {
    if (!matched.includes("preroll")) matched.push("preroll")
  }
  if (searchText.includes("pre roll") && !searchText.includes("pre rolled") && !hasCone) {
    if (!matched.includes("pre roll")) matched.push("pre roll")
  }

  if (searchText.includes("jar") && searchText.includes("pet")) {
    matched.push("jar")
  }

  return matched
}

export function passesGateCheck(searchText: string): boolean {
  return getGateKeywords(searchText).length > 0
}

function modelSharesGateKeyword(modelText: string, gateWords: string[]): boolean {
  return gateWords.some((gate) => {
    if (gate === "spiral") return modelText.includes("spiral") || modelText.includes("sprial")
    if (gate === "sprial") return modelText.includes("sprial") || modelText.includes("spiral")
    if (gate === "jar") return modelText.includes("jar") && modelText.includes("pet")
    if (gate === "pre roll") return modelText.includes("pre roll") || modelText.includes("preroll")
    if (gate === "preroll") return modelText.includes("preroll") || modelText.includes("pre roll")
    return modelText.includes(gate)
  })
}

function extractOz(text: string): number | null {
  const labeled = text.match(/\b(\d+(?:\.\d+)?)\s*oz\b/)
  if (labeled?.[1]) return Number.parseFloat(labeled[1])

  const sku = text.match(/\b(\d+(?:\.\d+)?)oz(?:wm|xl)?\b/)
  return sku?.[1] ? Number.parseFloat(sku[1]) : null
}

function extractCc(text: string): number | null {
  const match = text.match(/\b(\d+(?:\.\d+)?)\s*cc\b/)
  return match?.[1] ? Number.parseFloat(match[1]) : null
}

function extractMl(text: string): number | null {
  const match = text.match(/\b(\d+(?:\.\d+)?)\s*ml\b/)
  return match?.[1] ? Number.parseFloat(match[1]) : null
}

function nearlyEqual(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.01
}

type ProductFlags = {
  aviator: boolean
  bottle: boolean
  cartridge: boolean
  clear: boolean
  container: boolean
  jar: boolean
  opaque: boolean
  pet: boolean
  spiral: boolean
  tube: boolean
  wideMouth: boolean
  xl: boolean
}

function getProductFlags(text: string): ProductFlags {
  return {
    aviator: /\baviator\b/.test(text),
    bottle: /\bbottle\b/.test(text),
    cartridge: /\bcartridge\b/.test(text),
    clear: /\bclear\b/.test(text),
    container: /\bcontainer\b/.test(text),
    jar: /\bjar\b/.test(text),
    opaque: /\bopaque\b/.test(text),
    pet: /\bpet\b/.test(text),
    spiral: /\bspiral\b|\bsprial\b/.test(text),
    tube: /\btube\b/.test(text),
    wideMouth: /\bwide\s*mouth\b|\bozwm\b/.test(text) || /\bwm\b/.test(text),
    xl: /\bxl\b|\bozxl\b/.test(text),
  }
}

function getKeywordBonus(searchText: string, modelText: string): number {
  let score = 0
  const keywords = [
    ["pop top", 24],
    ["poptop", 24],
    ["tube", 12],
    ["pre roll", 12],
    ["preroll", 12],
    ["dram", 10],
    ["jar", 10],
    ["aviator", 10],
    ["bottle", 10],
    ["unicorn", 10],
    ["spiral", 10],
    ["sprial", 10],
    ["container", 10],
    ["cartridge", 10],
    ["dome", 10],
    ["pouch", 10],
    ["mylar", 10],
    ["grinder", 10],
  ] as const

  for (const [keyword, value] of keywords) {
    if (searchText.includes(keyword) && modelText.includes(keyword)) {
      score += value
    }
  }

  return score
}

export function scoreModelMatch(searchText: string, model: ManifestModel): number {
  if (!searchText) return Number.NEGATIVE_INFINITY

  const modelText = normalizeModelSearchText(`${model.name ?? ""} ${model.category ?? ""} ${model.path ?? ""}`)
  if (!modelText) return Number.NEGATIVE_INFINITY

  let score = 0
  const queryTokens = searchText.split(" ").filter((token) => token.length > 1)

  for (const token of queryTokens) {
    if (modelText.includes(token)) {
      score += token.length > 4 ? 4 : 3
    }
  }

  const queryOz = extractOz(searchText)
  const modelOz = extractOz(modelText)
  const queryCc = extractCc(searchText)
  const modelCc = extractCc(modelText)
  const queryMl = extractMl(searchText)
  const modelMl = extractMl(modelText)

  if (queryOz != null || queryCc != null || queryMl != null) {
    let capacityHit = false

    if (queryCc != null && modelCc != null) {
      if (nearlyEqual(queryCc, modelCc)) {
        score += 110
        capacityHit = true
      } else {
        score -= 170
      }
    } else if (queryCc != null && modelCc == null) {
      score -= 110
    }

    if (queryOz != null && modelOz != null) {
      if (nearlyEqual(queryOz, modelOz)) {
        score += 90
        capacityHit = true
      } else {
        score -= 140
      }
    } else if (queryOz != null && modelOz == null) {
      score -= 90
    }

    if (queryMl != null && modelMl != null) {
      if (nearlyEqual(queryMl, modelMl)) {
        score += 90
        capacityHit = true
      } else {
        score -= 140
      }
    } else if (queryMl != null && modelMl == null) {
      score -= 60
    }

    if (!capacityHit && (queryOz != null || queryCc != null)) {
      score -= 30
    }
  }

  const mmQuery = searchText.match(/\b(\d{2,4})\s*mm\b/)
  if (mmQuery?.[1]) {
    const size = mmQuery[1]
    if (new RegExp(`\\b${size}\\s*mm\\b`).test(modelText)) score += 80
    else score -= 40
  }

  const dramQuery = searchText.match(/\b(\d{1,3})\s*dram\b/)
  if (dramQuery?.[1]) {
    const dramSize = dramQuery[1]
    if (new RegExp(`\\b${dramSize}\\s*dram\\b`).test(modelText)) score += 70
    else score -= 40
  }

  const queryFlags = getProductFlags(searchText)
  const modelFlags = getProductFlags(modelText)

  if (queryFlags.wideMouth && modelFlags.wideMouth) score += 85
  if (queryFlags.wideMouth && !modelFlags.wideMouth) score -= 150
  if (queryFlags.xl && modelFlags.xl) score += 70
  if (queryFlags.xl && !modelFlags.xl) score -= 100

  if (queryFlags.opaque && modelFlags.clear) score -= 55
  if (queryFlags.clear && modelFlags.clear) score += 25

  if (queryFlags.spiral && modelFlags.spiral) score += 20
  if (queryFlags.aviator && modelFlags.aviator) score += 20
  if (queryFlags.spiral && modelFlags.aviator) score -= 200
  if (queryFlags.aviator && modelFlags.spiral) score -= 200

  if (queryFlags.container && !queryFlags.cartridge && modelFlags.cartridge) score -= 120
  if (queryFlags.cartridge && !modelFlags.cartridge) score -= 80
  if (queryFlags.bottle && modelFlags.container && !modelFlags.bottle) score -= 40
  if (queryFlags.container && modelFlags.bottle && !modelFlags.container) score -= 40
  if (queryFlags.jar && modelFlags.jar) score += 30
  if (queryFlags.pet && modelFlags.pet) score += 20

  const colorToken = MODEL_COLOR_TOKENS.find((token) => searchText.includes(token))
  if (colorToken) {
    if (colorToken === "gold" && modelText.includes("golden")) {
      score += 30
    } else if (colorToken === "grey" && modelText.includes("gray")) {
      score += 30
    } else if (modelText.includes(colorToken)) {
      score += 30
    }
  }

  score += getKeywordBonus(searchText, modelText)

  return score
}

export function findBestModelMatch(
  searchText: string,
  models: ManifestModel[],
  options?: {
    minScore?: number
    requireGate?: boolean
  }
): ModelMatchResult {
  const normalized = normalizeModelSearchText(searchText)
  const minScore = options?.minScore ?? MIN_MATCH_SCORE
  const requireGate = options?.requireGate ?? true

  if (!normalized || !models.length) {
    return { matched: false, model: null, score: Number.NEGATIVE_INFINITY }
  }

  const gateWords = getGateKeywords(normalized)
  if (requireGate && gateWords.length === 0) {
    return { matched: false, model: null, score: 0 }
  }

  let bestScore = Number.NEGATIVE_INFINITY
  let bestModel: ManifestModel | null = null

  for (const model of models) {
    const modelText = normalizeModelSearchText(`${model.name ?? ""} ${model.category ?? ""} ${model.path ?? ""}`)
    if (gateWords.length > 0 && !modelSharesGateKeyword(modelText, gateWords)) {
      continue
    }

    const score = scoreModelMatch(normalized, model)
    if (score > bestScore) {
      bestScore = score
      bestModel = model
    }
  }

  const matched = Boolean(bestModel) && bestScore >= minScore
  return {
    matched,
    model: matched ? bestModel : null,
    score: bestScore,
  }
}

export function resolveModelPathFromModels(
  searchText: string,
  models: ManifestModel[],
  options?: {
    minScore?: number
    requireGate?: boolean
  }
): string | null {
  return findBestModelMatch(searchText, models, options).model?.path ?? null
}
