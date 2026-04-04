/**
 * Batch-compress all GLB files in public/models/ with Draco geometry compression.
 *
 * Prerequisites (install once):
 *   pnpm add -D @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions draco3d
 *
 * Usage:
 *   node scripts/compress-models.mjs
 *   node scripts/compress-models.mjs --dry-run   # list files without modifying
 *
 * Each GLB is overwritten in-place with a Draco-compressed version.
 * Typical size reduction: 70–90 %.
 */

import { readdir, stat } from "node:fs/promises"
import { join, extname } from "node:path"

const DRY_RUN = process.argv.includes("--dry-run")
const MODELS_DIR = new URL("../public/models", import.meta.url).pathname

async function collectGlbFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const fullPath = join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...(await collectGlbFiles(fullPath)))
    } else if (entry.isFile() && extname(entry.name).toLowerCase() === ".glb") {
      files.push(fullPath)
    }
  }
  return files
}

async function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

async function main() {
  // Lazy-import so the script still gives a helpful error if deps are missing.
  let NodeIO, draco, ALL_EXTENSIONS, draco3d
  try {
    ;({ NodeIO } = await import("@gltf-transform/core"))
    ;({ draco } = await import("@gltf-transform/functions"))
    ;({ ALL_EXTENSIONS } = await import("@gltf-transform/extensions"))
    draco3d = (await import("draco3d")).default
  } catch {
    console.error(
      "Missing dependencies. Run:\n  pnpm add -D @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions draco3d"
    )
    process.exit(1)
  }

  const [encoder, decoder] = await Promise.all([
    draco3d.createEncoderModule(),
    draco3d.createDecoderModule(),
  ])

  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({
      "draco3d.encoder": encoder,
      "draco3d.decoder": decoder,
    })

  const files = await collectGlbFiles(MODELS_DIR)
  console.log(`Found ${files.length} GLB file(s) under ${MODELS_DIR}\n`)

  let totalBefore = 0
  let totalAfter = 0

  for (const file of files) {
    const before = (await stat(file)).size
    totalBefore += before

    if (DRY_RUN) {
      console.log(`[dry-run] ${file} (${await formatBytes(before)})`)
      totalAfter += before
      continue
    }

    try {
      const doc = await io.read(file)
      await doc.transform(draco({ method: "edgebreaker" }))
      await io.write(file, doc)
      const after = (await stat(file)).size
      totalAfter += after
      const pct = (((before - after) / before) * 100).toFixed(1)
      console.log(`✓ ${file}\n  ${await formatBytes(before)} → ${await formatBytes(after)} (−${pct}%)`)
    } catch (err) {
      console.error(`✗ ${file}: ${err.message}`)
    }
  }

  if (!DRY_RUN) {
    const saved = totalBefore - totalAfter
    const pct = totalBefore > 0 ? (((saved) / totalBefore) * 100).toFixed(1) : "0.0"
    console.log(`\nTotal: ${await formatBytes(totalBefore)} → ${await formatBytes(totalAfter)} (saved ${await formatBytes(saved)}, −${pct}%)`)
  }
}

main()
