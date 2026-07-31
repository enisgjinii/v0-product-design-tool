import { createRequire } from "node:module"
import { copyFile, mkdir, readFile, stat } from "node:fs/promises"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = dirname(fileURLToPath(import.meta.url))
const rootDir = resolve(__dirname, "..")

const targetDir = resolve(rootDir, "public/draco")

const files = ["draco_decoder.js", "draco_decoder.wasm", "draco_wasm_wrapper.js"]
const require = createRequire(import.meta.url)

function resolveSourceDir() {
  const threeEntry = require.resolve("three")
  const threePackageRoot = resolve(dirname(threeEntry), "..")

  return resolve(threePackageRoot, "examples/jsm/libs/draco/gltf")
}

async function validateSources(sourceDir) {
  const missingFiles = []

  for (const file of files) {
    const sourcePath = resolve(sourceDir, file)

    try {
      const sourceStats = await stat(sourcePath)

      if (!sourceStats.isFile() || sourceStats.size === 0) {
        missingFiles.push(`${file} (missing or empty)`)
      }
    } catch {
      missingFiles.push(`${file} (missing)`)
    }
  }

  if (missingFiles.length > 0) {
    throw new Error(
      `Three.js Draco decoder assets are unavailable in ${sourceDir}: ${missingFiles.join(", ")}`
    )
  }
}

async function copyIfChanged(sourcePath, targetPath) {
  try {
    const [source, target] = await Promise.all([readFile(sourcePath), readFile(targetPath)])

    if (source.equals(target)) {
      return false
    }
  } catch {
    // The destination may not exist yet. copyFile below will surface real source errors.
  }

  await copyFile(sourcePath, targetPath)
  return true
}

async function main() {
  const sourceDir = resolveSourceDir()
  await validateSources(sourceDir)
  await mkdir(targetDir, { recursive: true })

  const copiedFiles = []

  for (const file of files) {
    const copied = await copyIfChanged(resolve(sourceDir, file), resolve(targetDir, file))

    if (copied) {
      copiedFiles.push(file)
    }
  }

  console.log(
    copiedFiles.length > 0
      ? `Synced Draco decoder assets to ${targetDir}: ${copiedFiles.join(", ")}`
      : `Draco decoder assets are already up to date in ${targetDir}`
  )
}

main().catch((error) => {
  console.error("Failed to sync Draco decoder assets:", error)
  process.exit(1)
})
