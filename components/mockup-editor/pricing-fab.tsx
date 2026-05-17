"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { m, useReducedMotion } from "motion/react"
import { BadgeDollarSign } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { PriceTable } from "./price-table"
import { type Layer } from "./editor-session"
import { hasRenderableDesign, type PrintSurfaceDimensions } from "./print-surface"
import { scaleFadeVariants } from "@/lib/motion"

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
  const shouldReduceMotion = useReducedMotion()
  const [open, setOpen] = useState(false)
  const uploadCacheRef = useRef<{ key: string; properties: Record<string, string> } | null>(null)
  const uploadInFlightRef = useRef<Promise<Record<string, string>> | null>(null)
  const uploadInFlightKeyRef = useRef<string | null>(null)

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
    const baseProperties: Record<string, string> = { ...cartProperties }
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

    if (uploadInFlightRef.current && uploadInFlightKeyRef.current === uploadFingerprint) {
      return uploadInFlightRef.current
    }

    const uploadPromise = (async () => {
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

        const resolvedProperties: Record<string, string> = {
          ...baseProperties,
          "Design ID": payload.designId,
          "Design package": payload.manifestUrl,
        }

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
      } catch {
        uploadCacheRef.current = {
          key: uploadFingerprint,
          properties: baseProperties,
        }

        return baseProperties
      } finally {
        if (uploadInFlightKeyRef.current === uploadFingerprint) {
          uploadInFlightKeyRef.current = null
          uploadInFlightRef.current = null
        }
      }
    })()

    uploadInFlightKeyRef.current = uploadFingerprint
    uploadInFlightRef.current = uploadPromise

    return uploadPromise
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

  useEffect(() => {
    const hasAnyArtwork =
      (Boolean(printTextureCanvas) && hasSurfaceArtwork(layers, "main")) ||
      (Boolean(capPrintTextureCanvas) && hasSurfaceArtwork(layers, "cap"))

    if (!hasAnyArtwork) return

    const prewarmTimer = window.setTimeout(() => {
      void prepareCartProperties()
    }, 350)

    return () => {
      window.clearTimeout(prewarmTimer)
    }
  }, [capPrintTextureCanvas, layers, prepareCartProperties, printTextureCanvas])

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
    mobileBottomOffset === "calc(50svh + 2rem)"
      ? "bottom-[calc(50svh+2rem)]"
      : mobileBottomOffset === "calc(env(safe-area-inset-bottom) + 8.75rem)"
        ? "bottom-[calc(env(safe-area-inset-bottom)+8.75rem)]"
        : "bottom-4"

  return (
    <>
      <m.div
        className={`pointer-events-none absolute right-4 z-40 ${mobileBottomClass}`}
        initial={shouldReduceMotion ? false : "hidden"}
        animate={shouldReduceMotion ? undefined : "visible"}
        variants={scaleFadeVariants}
        layout
      >
        <m.button
          type="button"
          onClick={() => setOpen(true)}
          whileHover={shouldReduceMotion ? undefined : { y: -2, scale: 1.01 }}
          whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
          className={[
            "pointer-events-auto flex items-center gap-2 rounded-full bg-slate-950 font-medium text-white shadow-[0_18px_42px_rgba(15,23,42,0.22)] transition hover:bg-slate-900",
            mobileCompact ? "h-10 px-3 text-xs" : "h-12 px-4 text-sm",
          ].join(" ")}
          aria-label="Open pricing"
        >
          <BadgeDollarSign className={mobileCompact ? "size-4" : "size-4.5"} />
          Pricing
        </m.button>
      </m.div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[min(88vh,900px)] w-[min(100%-1rem,32rem)] gap-0 overflow-hidden rounded-[1.5rem] border-slate-200 bg-[#f8fafc] p-0 shadow-[0_22px_70px_rgba(15,23,42,0.28)] sm:max-w-[32rem] flex flex-col">
          <DialogHeader className="border-b border-slate-200 px-5 py-4 shrink-0">
            <DialogTitle className="text-base font-semibold text-slate-950">Pricing table</DialogTitle>
            <DialogDescription className="truncate text-xs text-slate-500">{modelLabel}</DialogDescription>
          </DialogHeader>

          <div className="flex-1 space-y-4 overflow-hidden px-4 py-4 sm:px-5 sm:py-5 overflow-y-auto">{table}</div>
        </DialogContent>
      </Dialog>
    </>
  )
}
