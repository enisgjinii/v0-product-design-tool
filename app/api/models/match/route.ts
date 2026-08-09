import { type NextRequest, NextResponse } from "next/server"
import modelsManifest from "@/public/models-manifest.json"
import {
  type ManifestModel,
  findBestModelMatch,
  normalizeModelSearchText,
  passesGateCheck,
} from "@/lib/model-match"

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

  const searchText = normalizeModelSearchText(rawQuery)

  if (!searchText) {
    return NextResponse.json({ matched: false, score: 0, category: null }, {
      headers: { "Cache-Control": "public, max-age=60" },
    })
  }

  if (!passesGateCheck(searchText)) {
    return NextResponse.json({ matched: false, score: 0, category: null }, {
      headers: { "Cache-Control": "public, max-age=300" },
    })
  }

  const models = (modelsManifest.models as ManifestModel[]).filter(
    (model) => typeof model.path === "string"
  )

  const result = findBestModelMatch(searchText, models)

  return NextResponse.json(
    {
      matched: result.matched,
      score: Number.isFinite(result.score) ? result.score : 0,
      category: result.matched && result.model ? result.model.category ?? null : null,
      model: result.matched && result.model
        ? { id: result.model.id, name: result.model.name, path: result.model.path }
        : null,
    },
    { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=60" } }
  )
}
