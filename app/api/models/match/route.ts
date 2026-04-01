import { type NextRequest, NextResponse } from "next/server"
import modelsManifest from "@/public/models-manifest.json"

interface ManifestModel {
  id: string
  name: string
  category: string
  path: string
}

const MODEL_COLOR_TOKENS = [
  "black", "white", "clear", "transparent", "red", "blue", "green",
  "yellow", "orange", "purple", "pink", "gray", "grey", "gold",
  "golden", "amber", "smoke", "matte",
] as const

// Product type keywords that map directly to a 3D model category.
// Generic words like "jar", "bottle", "tube", "plastic" are intentionally excluded
// because they appear in thousands of products without 3D models and create false positives.
const GATE_KEYWORDS = [
  "dram",
  "pop top", "poptop",
  "aviator",
  "mylar",
  "grinder",
  "unicorn",
  "spiral", "sprial",
  "pouch",
  "preroll", "pre roll",
  "blunt",
  "acrylic",
  "dome",
  "cartridge",
]

function passesGateCheck(searchText: string): boolean {
  for (const kw of GATE_KEYWORDS) {
    if (searchText.includes(kw)) return true
  }
  // "jar" only qualifies when paired with "pet" (PET Jars, Pre Roll Pet Jars).
  if (searchText.includes("jar") && searchText.includes("pet")) return true
  return false
}

function normalizeText(value: string | null | undefined): string {
  if (!value) return ""
  return value
    .toLowerCase()
    .replace(/%20/g, " ")
    .replace(/[_/]+/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function getKeywordBonus(searchText: string, modelText: string): number {
  let score = 0
  const keywords: [string, number][] = [
    ["pop top", 24], ["poptop", 24],
    ["tube", 12], ["pre roll", 12], ["preroll", 12],
    ["dram", 10], ["jar", 10], ["aviator", 10], ["bottle", 10],
    ["unicorn", 10], ["spiral", 10], ["sprial", 10], ["container", 10],
    ["cartridge", 10], ["dome", 10], ["pouch", 10], ["mylar", 10], ["grinder", 10],
  ]
  for (const [keyword, value] of keywords) {
    if (searchText.includes(keyword) && modelText.includes(keyword)) score += value
  }
  return score
}

function scoreModelMatch(searchText: string, model: ManifestModel): number {
  if (!searchText) return Number.NEGATIVE_INFINITY
  const modelText = normalizeText(`${model.name} ${model.category} ${model.path}`)
  if (!modelText) return Number.NEGATIVE_INFINITY

  let score = 0
  const queryTokens = searchText.split(" ").filter((t) => t.length > 1)
  for (const token of queryTokens) {
    if (modelText.includes(token)) score += token.length > 4 ? 4 : 3
  }

  const mmMatch = searchText.match(/\b(\d{2,4})\s*mm\b/)
  if (mmMatch?.[1]) {
    const size = mmMatch[1]
    if (new RegExp(`\\b${size}\\s*mm\\b`).test(modelText)) score += 80
    else if (new RegExp(`\\b${size}\\b`).test(modelText)) score += 30
  }

  const dramMatch = searchText.match(/\b(\d{1,3})\s*dram\b/)
  if (dramMatch?.[1]) {
    const dramSize = dramMatch[1]
    if (new RegExp(`\\b${dramSize}\\s*dram\\b`).test(modelText)) score += 70
  }

  const colorToken = MODEL_COLOR_TOKENS.find((t) => searchText.includes(t))
  if (colorToken) {
    if ((colorToken === "gold" && modelText.includes("golden")) ||
        (colorToken === "grey" && modelText.includes("gray")) ||
        modelText.includes(colorToken)) {
      score += 30
    }
  }

  score += getKeywordBonus(searchText, modelText)
  return score
}

// Minimum score to consider a product as having a matching 3D model.
// Low scores (1-5) are usually just coincidental word matches on short tokens.
const MIN_MATCH_SCORE = 8

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl

  const rawQuery = [
    searchParams.get("title"),
    searchParams.get("handle"),
    searchParams.get("sku"),
    searchParams.get("type"),
    searchParams.get("product"),
  ]
    .filter(Boolean)
    .join(" ")

  const searchText = normalizeText(rawQuery)

  if (!searchText) {
    return NextResponse.json({ matched: false, score: 0, category: null }, {
      headers: { "Cache-Control": "public, max-age=60" },
    })
  }

  // Gate check: product type must be explicitly identifiable before scoring.
  if (!passesGateCheck(searchText)) {
    return NextResponse.json({ matched: false, score: 0, category: null }, {
      headers: { "Cache-Control": "public, max-age=300" },
    })
  }

  const models = (modelsManifest.models as ManifestModel[]).filter(
    (m) => typeof m.path === "string"
  )

  let bestScore = Number.NEGATIVE_INFINITY
  let bestModel: ManifestModel | null = null

  for (const model of models) {
    const score = scoreModelMatch(searchText, model)
    if (score > bestScore) {
      bestScore = score
      bestModel = model
    }
  }

  const matched = bestScore >= MIN_MATCH_SCORE

  return NextResponse.json(
    {
      matched,
      score: bestScore,
      category: matched && bestModel ? bestModel.category : null,
      model: matched && bestModel ? { id: bestModel.id, name: bestModel.name, path: bestModel.path } : null,
    },
    { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=60" } }
  )
}
