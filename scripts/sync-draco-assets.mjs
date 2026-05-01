import { copyFile, mkdir } from "node:fs/promises"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = dirname(fileURLToPath(import.meta.url))
const rootDir = resolve(__dirname, "..")

const sourceDir = resolve(rootDir, "node_modules/.pnpm/three@0.180.0/node_modules/three/examples/jsm/libs/draco/gltf")
const targetDir = resolve(rootDir, "public/draco")

const files = ["draco_decoder.js", "draco_decoder.wasm", "draco_wasm_wrapper.js"]

async function main() {
  await mkdir(targetDir, { recursive: true })

  await Promise.all(
    files.map(async (file) => {
      await copyFile(resolve(sourceDir, file), resolve(targetDir, file))
    })
  )

  console.log(`Synced Draco decoder assets to ${targetDir}`)
}

main().catch((error) => {
  console.error("Failed to sync Draco decoder assets:", error)
  process.exit(1)
})
