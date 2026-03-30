"use client"

import { useCallback, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { PriceTable } from "./price-table"
import { type Layer } from "./editor-session"
import { hasRenderableDesign, type PrintSurfaceDimensions } from "./print-surface"

interface PricingFabProps {
  selectedModelPath?: string
  selectedMaterial?: string
  productColor?: string | null
  labelFinishes?: string[]
  extraFinishes?: string[]
  stickerMaterials?: string[]
  layers?: Layer[]
  printSurfaceDimensions?: PrintSurfaceDimensions
  capPrintSurfaceDimensions?: PrintSurfaceDimensions | null
  printTextureCanvas?: HTMLCanvasElement | null
  capPrintTextureCanvas?: HTMLCanvasElement | null
  printPreviewUrl?: string | null
  capPrintPreviewUrl?: string | null
  mobileCompact?: boolean
  mobileBottomOffset?: string
}

type DesignUploadResponse = {
  assets: {
    capPrintUrl: string | null
    mainPrintUrl: string | null
  }
  designId: string
  manifestUrl: string
}

function truncateValue(value: string, maxLength = 240) {
  const normalized = value.replace(/\s+/g, " ").trim()
  if (normalized.length <= maxLength) return normalized
  return `${normalized.slice(0, maxLength - 1)}…`
}

function formatDieline(dimensions?: PrintSurfaceDimensions | null) {
  if (!dimensions) return null
  return `${Math.round(dimensions.widthMm)} × ${Math.round(dimensions.heightMm)} mm`
}

function hasSurfaceArtwork(layers: Layer[], surface: "main" | "cap") {
  return hasRenderableDesign(
    layers.filter((layer) => (layer.surface ?? "main") === surface)
  )
}

function sanitizeLayer(layer: Layer) {
  return {
    color: layer.color ?? null,
    flipX: Boolean(layer.flipX),
    flipY: Boolean(layer.flipY),
    fontSize: layer.fontSize ?? null,
    height: layer.height ?? null,
    id: layer.id,
    name: layer.name,
    opacity: layer.opacity ?? 1,
    rotation: layer.rotation ?? 0,
    surface: layer.surface ?? "main",
    text: layer.type === "text" ? layer.text ?? "" : null,
    type: layer.type,
    width: layer.width ?? null,
    x: layer.x ?? null,
    y: layer.y ?? null,
  }
}

function canvasToBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob)
        return
      }

      reject(new Error("Unable to generate artwork preview."))
    }, "image/png")
  })
}

export function PricingFab({
  selectedModelPath,
  selectedMaterial,
  productColor,
  labelFinishes = [],
  extraFinishes = [],
  stickerMaterials = [],
  layers = [],
  printSurfaceDimensions,
  capPrintSurfaceDimensions,
  printTextureCanvas,
  capPrintTextureCanvas,
  printPreviewUrl,
  capPrintPreviewUrl,
  mobileCompact = false,
  mobileBottomOffset,
}: PricingFabProps) {
  const searchParams = useSearchParams()
  const [open, setOpen] = useState(false)
  const uploadCacheRef = useRef<{ key: string; properties: Record<string, string> } | null>(null)

  const modelLabel = useMemo(() => {
    if (!selectedModelPath) return "Custom product"
    return selectedModelPath
      .split("/")
      .pop()
      ?.replace(/\.glb$/i, "")
      .replace(/\s+/g, " ")
      .trim() ?? "Custom product"
  }, [selectedModelPath])

  const shopifySearchTerms = useMemo(() => {
    const keys = ["product", "title", "sku", "name", "handle", "variant", "model", "type", "category"]
    const urlTerms = keys
      .map((key) => searchParams.get(key))
      .filter((value): value is string => Boolean(value && value.trim()))

    return Array.from(new Set([...urlTerms, modelLabel, selectedModelPath || ""]))
  }, [modelLabel, searchParams, selectedModelPath])

  const cartProperties = useMemo(() => {
    const imageNames = layers
      .filter((layer) => layer.type === "image")
      .map((layer) => layer.name)
      .filter(Boolean)
    const textValues = layers
      .filter((layer) => layer.type === "text")
      .map((layer) => layer.text?.trim())
      .filter((value): value is string => Boolean(value))

    const properties: Record<string, string> = {
      "Configured in 3D": "Yes",
      Model: truncateValue(modelLabel),
      "Artwork summary": `${imageNames.length} image${imageNames.length === 1 ? "" : "s"}, ${textValues.length} text layer${textValues.length === 1 ? "" : "s"}`,
    }

    if (productColor) {
      properties.Color = truncateValue(productColor)
    }

    if (selectedMaterial) {
      properties.Material = truncateValue(selectedMaterial)
    }

    if (labelFinishes.length) {
      properties["Label finish"] = truncateValue(labelFinishes.join(", "))
    }

    if (extraFinishes.length) {
      properties["Extra finish"] = truncateValue(extraFinishes.join(", "))
    }

    if (stickerMaterials.length) {
      properties["Sticker material"] = truncateValue(stickerMaterials.join(", "))
    }

    if (imageNames.length) {
      properties["Image layers"] = truncateValue(imageNames.join(", "))
    }

    if (textValues.length) {
      properties["Text layers"] = truncateValue(textValues.join(" | "))
    }

    const mainDieline = formatDieline(printSurfaceDimensions)
    if (mainDieline) {
      properties["Main dieline"] = mainDieline
    }

    const capDieline = formatDieline(capPrintSurfaceDimensions)
    if (capDieline) {
      properties["Cap dieline"] = capDieline
    }

    return properties
  }, [
    capPrintSurfaceDimensions,
    extraFinishes,
    labelFinishes,
    layers,
    modelLabel,
    printSurfaceDimensions,
    productColor,
    selectedMaterial,
    stickerMaterials,
  ])

  const prepareCartProperties = useCallback(async () => {
    const baseProperties = { ...cartProperties }
    const hasMainArtwork = Boolean(printTextureCanvas) && hasSurfaceArtwork(layers, "main")
    const hasCapArtwork = Boolean(capPrintTextureCanvas) && hasSurfaceArtwork(layers, "cap")

    if (!hasMainArtwork && !hasCapArtwork) {
      delete baseProperties["Design upload status"]
      return baseProperties
    }

    const uploadFingerprint = JSON.stringify({
      capPrintPreviewUrl,
      capPrintSurfaceDimensions: capPrintSurfaceDimensions
        ? {
            heightMm: capPrintSurfaceDimensions.heightMm,
            widthMm: capPrintSurfaceDimensions.widthMm,
          }
        : null,
      extraFinishes,
      labelFinishes,
      layers: layers.map((layer) => ({
        color: layer.color ?? null,
        id: layer.id,
        name: layer.name,
        opacity: layer.opacity ?? 1,
        preview: layer.type === "image" ? layer.preview ?? null : null,
        rotation: layer.rotation ?? 0,
        surface: layer.surface ?? "main",
        text: layer.type === "text" ? layer.text ?? "" : null,
        type: layer.type,
      })),
      modelLabel,
      printPreviewUrl,
      printSurfaceDimensions: printSurfaceDimensions
        ? {
            heightMm: printSurfaceDimensions.heightMm,
            widthMm: printSurfaceDimensions.widthMm,
          }
        : null,
      productColor,
      selectedMaterial,
      stickerMaterials,
    })

    if (uploadCacheRef.current?.key === uploadFingerprint) {
      return uploadCacheRef.current.properties
    }

    try {
      const formData = new FormData()
      const metadata = {
        capDieline: formatDieline(capPrintSurfaceDimensions),
        extraFinishes,
        labelFinishes,
        layers: layers.map(sanitizeLayer),
        mainDieline: formatDieline(printSurfaceDimensions),
        model: modelLabel,
        productColor,
        selectedMaterial,
        stickerMaterials,
      }

      formData.append("metadata", JSON.stringify(metadata))

      if (hasMainArtwork && printTextureCanvas) {
        const mainPrintBlob = await canvasToBlob(printTextureCanvas)
        formData.append("mainPrint", new File([mainPrintBlob], "main-print.png", { type: "image/png" }))
      }

      if (hasCapArtwork && capPrintTextureCanvas) {
        const capPrintBlob = await canvasToBlob(capPrintTextureCanvas)
        formData.append("capPrint", new File([capPrintBlob], "cap-print.png", { type: "image/png" }))
      }

      const response = await fetch("/api/design-uploads", {
        body: formData,
        method: "POST",
      })

      const payload = (await response.json()) as (DesignUploadResponse & { error?: string })
      if (!response.ok) {
        throw new Error(payload.error || "Unable to upload the design package.")
      }

      const resolvedProperties = {
        ...baseProperties,
        "Design ID": payload.designId,
        "Design package": payload.manifestUrl,
      }

      delete resolvedProperties["Design upload status"]

      if (payload.assets.mainPrintUrl) {
        resolvedProperties["Main artwork preview"] = payload.assets.mainPrintUrl
      }

      if (payload.assets.capPrintUrl) {
        resolvedProperties["Cap artwork preview"] = payload.assets.capPrintUrl
      }

      uploadCacheRef.current = {
        key: uploadFingerprint,
        properties: resolvedProperties,
      }

      return resolvedProperties
    } catch (error) {
      return {
        ...baseProperties,
        "Design upload status": truncateValue(
          error instanceof Error ? error.message : "Artwork upload unavailable"
        ),
      }
    }
  }, [
    capPrintPreviewUrl,
    capPrintSurfaceDimensions,
    capPrintTextureCanvas,
    cartProperties,
    extraFinishes,
    labelFinishes,
    layers,
    modelLabel,
    printPreviewUrl,
    printSurfaceDimensions,
    printTextureCanvas,
    productColor,
    selectedMaterial,
    stickerMaterials,
  ])

  const table = (
    <PriceTable
      selectedModel={selectedModelPath || ""}
      modelLabel={modelLabel}
      selectedColor={productColor}
      shopifySearchTerms={shopifySearchTerms}
      cartProperties={cartProperties}
      prepareCartProperties={prepareCartProperties}
    />
  )

  const mobileBottomClass =
    mobileBottomOffset === "calc(50dvh + 2.5rem)"
      ? "bottom-[calc(50dvh+2.5rem)]"
      : mobileBottomOffset === "calc(env(safe-area-inset-bottom) + 8.75rem)"
        ? "bottom-[calc(env(safe-area-inset-bottom)+8.75rem)]"
        : "bottom-4"

  if (!mobileCompact) {
    return (
      <div className="pointer-events-none absolute right-4 top-4 z-40 w-[22rem]">
        <div className="pointer-events-auto max-h-[calc(100vh-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-[#f8fafc] shadow-[0_16px_36px_rgba(15,23,42,0.14)]">
          <div className="border-b border-slate-200 px-4 py-3">
            <p className="text-sm font-semibold text-slate-950">Pricing table</p>
            <p className="truncate text-xs text-slate-500">{modelLabel}</p>
          </div>
          <div className="max-h-[calc(100vh-6.5rem)] overflow-y-auto px-3 py-3">{table}</div>
        </div>
      </div>
    )
  }

  return (
    <>
      <div
        className={`pointer-events-none absolute right-4 z-40 ${mobileBottomClass}`}
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={[
            "pointer-events-auto flex items-center rounded-full bg-slate-950 font-medium text-white shadow-[0_18px_42px_rgba(15,23,42,0.22)] transition hover:bg-slate-900",
            mobileCompact ? "h-10 px-3 text-xs" : "h-12 px-4 text-sm",
          ].join(" ")}
          aria-label="Open pricing"
        >
          Pricing
        </button>
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-[26rem] max-w-[calc(100vw-1rem)] gap-0 border-slate-200 bg-[#f8fafc] p-0 sm:max-w-[26rem]">
          <SheetHeader className="border-b border-slate-200 px-4 py-4">
            <SheetTitle className="text-base font-semibold text-slate-950">Pricing table</SheetTitle>
            <SheetDescription className="text-xs text-slate-500">{modelLabel}</SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">{table}</div>
        </SheetContent>
      </Sheet>
    </>
  )
}
