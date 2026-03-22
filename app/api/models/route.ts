import { NextResponse } from "next/server"
import fs from "node:fs/promises"
import path from "node:path"

export const runtime = "nodejs"

type ModelOption = {
  id: string
  name: string
  category: string
  path: string
}

const MODELS_ROOT = path.join(process.cwd(), "public", "models")

function formatCategory(folderName: string) {
  return folderName
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (match) => match.toUpperCase())
}

function createIdFromPath(modelPath: string) {
  return modelPath
    .toLowerCase()
    .replace(/^\/models\//, "")
    .replace(/\.glb$/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

async function collectGlbFiles(dir: string): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true })
  const nestedResults = await Promise.all(
    entries.map(async (entry) => {
      const fullPath = path.join(dir, entry.name)
      if (entry.isDirectory()) return collectGlbFiles(fullPath)
      if (entry.isFile() && entry.name.toLowerCase().endsWith(".glb")) return [fullPath]
      return []
    })
  )

  return nestedResults.flat()
}

export async function GET() {
  try {
    const filePaths = await collectGlbFiles(MODELS_ROOT)

    const models: ModelOption[] = filePaths
      .map((filePath) => {
        const relativeFromPublic = path.relative(path.join(process.cwd(), "public"), filePath)
        const webPath = `/${relativeFromPublic.split(path.sep).join("/")}`

        const relativeFromModels = path.relative(MODELS_ROOT, filePath)
        const [topFolder = "models", fileName = ""] = relativeFromModels.split(path.sep)

        const parsedName = path.parse(fileName).name

        return {
          id: createIdFromPath(webPath),
          name: parsedName,
          category: formatCategory(topFolder),
          path: webPath,
        }
      })
      .sort((a, b) => {
        if (a.category !== b.category) {
          return a.category.localeCompare(b.category)
        }
        return a.name.localeCompare(b.name)
      })

    return NextResponse.json({ models })
  } catch {
    return NextResponse.json({ models: [] }, { status: 500 })
  }
}
