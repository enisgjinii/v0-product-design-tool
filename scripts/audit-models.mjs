import { readdir, stat } from "node:fs/promises"
import { extname, join, relative } from "node:path"
import { fileURLToPath } from "node:url"

const rootDir = fileURLToPath(new URL("..", import.meta.url))
const modelsDir = fileURLToPath(new URL("../public/models", import.meta.url))

async function collectGlbFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []

  for (const entry of entries) {
    const fullPath = join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...(await collectGlbFiles(fullPath)))
      continue
    }

    if (entry.isFile() && extname(entry.name).toLowerCase() === ".glb") {
      files.push(fullPath)
    }
  }

  return files
}

function formatMegabytes(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

async function main() {
  const files = await collectGlbFiles(modelsDir)
  const stats = await Promise.all(
    files.map(async (file) => ({
      file,
      size: (await stat(file)).size,
    }))
  )

  const sorted = [...stats].sort((a, b) => b.size - a.size)
  const totalBytes = sorted.reduce((sum, item) => sum + item.size, 0)
  const largeFiles = sorted.filter((item) => item.size >= 1024 * 1024)

  console.log(`Model files: ${sorted.length}`)
  console.log(`Total size: ${formatMegabytes(totalBytes)}`)
  console.log(`Files >= 1 MB: ${largeFiles.length}`)
  console.log("")
  console.log("Top 25 largest models:")

  for (const item of sorted.slice(0, 25)) {
    console.log(`${formatMegabytes(item.size).padStart(9)}  ${relative(rootDir, item.file)}`)
  }
}

main().catch((error) => {
  console.error("Failed to audit models:", error)
  process.exit(1)
})
