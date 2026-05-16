import { randomUUID } from "node:crypto"
import { put } from "@vercel/blob"
import { NextResponse } from "next/server"
import { promises as fs } from "node:fs"
import path from "node:path"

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

async function uploadData(pathname: string, buffer: Buffer, contentType: string) {
  // Use local file system in development to avoid Vercel Blob private store errors and timeouts
  if (process.env.NODE_ENV === "development") {
    const fullPath = path.join(process.cwd(), "public", pathname)
    await fs.mkdir(path.dirname(fullPath), { recursive: true })
    await fs.writeFile(fullPath, buffer)
    return { url: `/${pathname}` }
  }

  // Fallback to Vercel Blob in production
  return put(pathname, buffer, {
    access: "public",
    addRandomSuffix: false,
    contentType,
  })
}

async function uploadFile(pathname: string, file: File) {
  const arrayBuffer = await file.arrayBuffer()
  return uploadData(pathname, Buffer.from(arrayBuffer), file.type || "application/octet-stream")
}

export async function POST(request: Request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN && process.env.NODE_ENV !== "development") {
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

    const [uploadedMainPrint, uploadedCapPrint] = await Promise.all([
      isFile(mainPrint)
        ? uploadFile(`${uploadPrefix}/main-print.png`, mainPrint)
        : Promise.resolve(null),
      isFile(capPrint)
        ? uploadFile(`${uploadPrefix}/cap-print.png`, capPrint)
        : Promise.resolve(null),
    ])

    const assets: UploadedAssetUrls = {
      capPrintUrl: uploadedCapPrint?.url ?? null,
      mainPrintUrl: uploadedMainPrint?.url ?? null,
    }

    const manifest = {
      assets,
      createdAt: new Date().toISOString(),
      designId,
      storage: "blob",
      ...parsedMetadata,
    }

    const uploadedManifest = await uploadData(
      `${uploadPrefix}/design-manifest.json`,
      Buffer.from(JSON.stringify(manifest), "utf-8"),
      "application/json"
    )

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