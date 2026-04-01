import { randomUUID } from "node:crypto"
import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { put } from "@vercel/blob"
import { NextResponse } from "next/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type UploadedAssetUrls = {
  capPrintUrl: string | null
  mainPrintUrl: string | null
}

function slugify(value: string) {
  const normalized = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

  return normalized || "custom-product"
}

function isFile(value: FormDataEntryValue | null): value is File {
  return value instanceof File
}

function sanitizeMetadata(input: unknown) {
  if (!input || typeof input !== "object") {
    return {
      capDieline: null,
      extraFinishes: [],
      labelFinishes: [],
      layers: [],
      mainDieline: null,
      model: "Custom product",
      productColor: null,
      selectedMaterial: null,
      stickerMaterials: [],
    }
  }

  const metadata = input as {
    capDieline?: unknown
    extraFinishes?: unknown
    labelFinishes?: unknown
    layers?: unknown
    mainDieline?: unknown
    model?: unknown
    productColor?: unknown
    selectedMaterial?: unknown
    stickerMaterials?: unknown
  }

  return {
    capDieline: typeof metadata.capDieline === "string" ? metadata.capDieline : null,
    extraFinishes: Array.isArray(metadata.extraFinishes)
      ? metadata.extraFinishes.filter((value): value is string => typeof value === "string")
      : [],
    labelFinishes: Array.isArray(metadata.labelFinishes)
      ? metadata.labelFinishes.filter((value): value is string => typeof value === "string")
      : [],
    layers: Array.isArray(metadata.layers) ? metadata.layers : [],
    mainDieline: typeof metadata.mainDieline === "string" ? metadata.mainDieline : null,
    model: typeof metadata.model === "string" && metadata.model.trim() ? metadata.model : "Custom product",
    productColor: typeof metadata.productColor === "string" ? metadata.productColor : null,
    selectedMaterial: typeof metadata.selectedMaterial === "string" ? metadata.selectedMaterial : null,
    stickerMaterials: Array.isArray(metadata.stickerMaterials)
      ? metadata.stickerMaterials.filter((value): value is string => typeof value === "string")
      : [],
  }
}

async function uploadFile(path: string, file: File) {
  const arrayBuffer = await file.arrayBuffer()

  return put(path, Buffer.from(arrayBuffer), {
    access: "public",
    addRandomSuffix: false,
    contentType: file.type || "application/octet-stream",
  })
}

async function uploadFileLocally(filePath: string, file: File) {
  const arrayBuffer = await file.arrayBuffer()
  const absolutePath = path.join(process.cwd(), "public", filePath)

  await mkdir(path.dirname(absolutePath), { recursive: true })
  await writeFile(absolutePath, Buffer.from(arrayBuffer))

  return {
    url: `/${filePath.replace(/^\/+/, "")}`,
  }
}

async function writeManifestLocally(filePath: string, manifest: unknown) {
  const absolutePath = path.join(process.cwd(), "public", filePath)

  await mkdir(path.dirname(absolutePath), { recursive: true })
  await writeFile(absolutePath, JSON.stringify(manifest, null, 2), "utf8")

  return {
    url: `/${filePath.replace(/^\/+/, "")}`,
  }
}

function shouldUseLocalUploadFallback() {
  return process.env.NODE_ENV !== "production"
}

export async function POST(request: Request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN && !shouldUseLocalUploadFallback()) {
    return NextResponse.json(
      {
        error: "Artwork storage is not configured yet. Add BLOB_READ_WRITE_TOKEN to continue.",
      },
      { status: 503 }
    )
  }

  try {
    const formData = await request.formData()
    const metadataRaw = formData.get("metadata")
    const mainPrint = formData.get("mainPrint")
    const capPrint = formData.get("capPrint")

    if (!isFile(mainPrint) && !isFile(capPrint)) {
      return NextResponse.json(
        {
          error: "At least one artwork preview is required for upload.",
        },
        { status: 400 }
      )
    }

    const parsedMetadata =
      typeof metadataRaw === "string"
        ? sanitizeMetadata(JSON.parse(metadataRaw) as unknown)
        : sanitizeMetadata(null)

    const designId = randomUUID()
    const datePrefix = new Date().toISOString().slice(0, 10)
    const uploadPrefix = `design-uploads/${datePrefix}/${slugify(parsedMetadata.model)}-${designId}`

    let uploadedMainPrint: { url: string } | null = null
    let uploadedCapPrint: { url: string } | null = null

    const storeUploads = async (mode: "blob" | "local") => {
      const uploadImpl = mode === "blob" ? uploadFile : uploadFileLocally

      ;[uploadedMainPrint, uploadedCapPrint] = await Promise.all([
        isFile(mainPrint)
          ? uploadImpl(`${uploadPrefix}/main-print.png`, mainPrint)
          : Promise.resolve(null),
        isFile(capPrint)
          ? uploadImpl(`${uploadPrefix}/cap-print.png`, capPrint)
          : Promise.resolve(null),
      ])
    }

    const preferLocalFallback = shouldUseLocalUploadFallback() && !process.env.BLOB_READ_WRITE_TOKEN

    if (preferLocalFallback) {
      await storeUploads("local")
    } else {
      try {
        await storeUploads("blob")
      } catch (error) {
        if (!shouldUseLocalUploadFallback()) {
          throw error
        }

        console.warn("Blob upload failed, falling back to local public uploads.", error)
        await storeUploads("local")
      }
    }

    const assets: UploadedAssetUrls = {
      capPrintUrl: uploadedCapPrint?.url ?? null,
      mainPrintUrl: uploadedMainPrint?.url ?? null,
    }

    const manifest = {
      assets,
      createdAt: new Date().toISOString(),
      designId,
      storage: preferLocalFallback ? "local" : uploadedMainPrint?.url?.startsWith("/") ? "local" : "blob",
      ...parsedMetadata,
    }

    const uploadedManifest =
      uploadedMainPrint?.url?.startsWith("/") || uploadedCapPrint?.url?.startsWith("/")
        ? await writeManifestLocally(`${uploadPrefix}/design-manifest.json`, manifest)
        : await put(`${uploadPrefix}/design-manifest.json`, JSON.stringify(manifest), {
            access: "public",
            addRandomSuffix: false,
            contentType: "application/json",
          })

    return NextResponse.json({
      assets,
      designId,
      manifestUrl: uploadedManifest.url,
    })
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Unable to upload artwork package.",
      },
      { status: 500 }
    )
  }
}