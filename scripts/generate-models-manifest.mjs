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
      if (a.category !== b.category) {
        return a.category.localeCompare(b.category)
      }

      return a.name.localeCompare(b.name)
    })

  await fs.writeFile(outputPath, JSON.stringify({ models }, null, 2) + "\n", "utf8")
  console.log(`Generated models manifest with ${models.length} entries.`)
}

main().catch((error) => {
  console.error("Unable to generate models manifest.", error)
  process.exitCode = 1
})
