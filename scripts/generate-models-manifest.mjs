import fs from "node:fs/promises"
import path from "node:path"

const projectRoot = process.cwd()
const modelsRoot = path.join(projectRoot, "public", "models")
const outputPath = path.join(projectRoot, "public", "models-manifest.json")

function formatCategory(folderName) {
  return folderName
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (match) => match.toUpperCase())
}

function createIdFromPath(modelPath) {
  return modelPath
    .toLowerCase()
    .replace(/^\/models\//, "")
    .replace(/\.glb$/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

async function collectGlbFiles(dir) {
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

// Logical color variant order — Clear/White first, then common solids, then specialty finishes.
// Models whose names contain none of these keywords sort last alphabetically.
const COLOR_PRIORITY_KEYWORDS = [
  "clear",
  "white",
  "black",
  "golden",
  "gold",
  "gray",
  "grey",
  "silver",
  "blue",
  "aqua",
  "green",
  "amber",
  "red",
  "pink",
  "purple",
  "smoke",
  "holographic",
  "vinyl",
  "paper",
  "matte",
]

function getColorSortKey(name) {
  const lower = name.toLowerCase()
  for (let i = 0; i < COLOR_PRIORITY_KEYWORDS.length; i++) {
    if (lower.includes(COLOR_PRIORITY_KEYWORDS[i])) return i
  }
  return COLOR_PRIORITY_KEYWORDS.length
}

// Extract a leading integer from a string (e.g. "30ML" → 30, "78MM" → 78) so
// that sizes sort numerically rather than lexicographically within a category.
function getSizePrefix(name) {
  const match = name.match(/^(\d+(?:\.\d+)?)/)
  return match ? parseFloat(match[1]) : Infinity
}

async function main() {
  const filePaths = await collectGlbFiles(modelsRoot)

  const models = filePaths
    .map((filePath) => {
      const relativeFromPublic = path.relative(path.join(projectRoot, "public"), filePath)
      const webPath = `/${relativeFromPublic.split(path.sep).join("/")}`

      const relativeFromModels = path.relative(modelsRoot, filePath)
      const [topFolder = "models", fileName = ""] = relativeFromModels.split(path.sep)

      return {
        id: createIdFromPath(webPath),
        name: path.parse(fileName).name,
        category: formatCategory(topFolder),
        path: webPath,
      }
    })
    .sort((a, b) => {
      // 1. Group by category
      if (a.category !== b.category) {
        return a.category.localeCompare(b.category)
      }

      // 2. Within the same category, sort by colour/variant priority
      const colorA = getColorSortKey(a.name)
      const colorB = getColorSortKey(b.name)
      if (colorA !== colorB) return colorA - colorB

      // 3. If colours are the same priority, sort numerically by any leading size token
      const sizeA = getSizePrefix(a.name)
      const sizeB = getSizePrefix(b.name)
      if (sizeA !== sizeB) return sizeA - sizeB

      // 4. Finally, alphabetical tie-break
      return a.name.localeCompare(b.name)
    })

  await fs.writeFile(outputPath, JSON.stringify({ models }, null, 2) + "\n", "utf8")
  console.log(`Generated models manifest with ${models.length} entries.`)
}

main().catch((error) => {
  console.error("Unable to generate models manifest.", error)
  process.exitCode = 1
})
