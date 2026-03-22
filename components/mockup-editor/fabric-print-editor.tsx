"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Canvas as FabricCanvas, FabricImage, Textbox } from "fabric"
import { ImagePlus } from "lucide-react"
import { type Layer } from "./editor-session"
import { hasRenderableDesign, type PrintSurfaceDimensions, type UvSegment } from "./print-surface"

interface FabricPrintEditorProps {
  dimensions: PrintSurfaceDimensions
  layers: Layer[]
  onLayersChange: (layers: Layer[]) => void
  onRequestUpload: () => void
  uvSegments: UvSegment[]
}

function getObjectLayerId(object: unknown) {
  if (!object || typeof object !== "object") return null
  const data = (object as { data?: { layerId?: string } }).data
  return typeof data?.layerId === "string" ? data.layerId : null
}

function getLayerSignature(layers: Layer[]) {
  return JSON.stringify(
    layers.map((layer) => ({
      color: layer.color ?? null,
      fontSize: layer.fontSize ?? null,
      height: layer.height ?? null,
      id: layer.id,
      name: layer.name,
      preview: layer.preview ?? null,
      text: layer.text ?? null,
      type: layer.type,
      width: layer.width ?? null,
      x: layer.x ?? null,
      y: layer.y ?? null,
    }))
  )
}

function getFrame(layer: Layer, dimensions: PrintSurfaceDimensions, index: number) {
  const defaultWidth = layer.type === "image" ? 0.72 : 0.62
  const defaultHeight = layer.type === "image" ? 0.72 : 0.14

  return {
    height: (layer.height ?? defaultHeight) * dimensions.textureHeight,
    width: (layer.width ?? defaultWidth) * dimensions.textureWidth,
    x: (layer.x ?? (1 - (layer.width ?? defaultWidth)) / 2) * dimensions.textureWidth,
    y:
      (layer.y ??
        (layer.type === "image"
          ? (1 - (layer.height ?? defaultHeight)) / 2
          : 0.16 + index * 0.13)) * dimensions.textureHeight,
  }
}

function getContainSize(
  sourceWidth: number,
  sourceHeight: number,
  frameWidth: number,
  frameHeight: number
) {
  const scale = Math.min(frameWidth / Math.max(sourceWidth, 1), frameHeight / Math.max(sourceHeight, 1))
  return {
    height: sourceHeight * scale,
    width: sourceWidth * scale,
  }
}

export function FabricPrintEditor({
  dimensions,
  layers,
  onLayersChange,
  onRequestUpload,
  uvSegments,
}: FabricPrintEditorProps) {
  const canvasElementRef = useRef<HTMLCanvasElement | null>(null)
  const fabricRef = useRef<FabricCanvas | null>(null)
  const syncingRef = useRef(false)
  const [isReady, setIsReady] = useState(false)

  const hasDesign = useMemo(() => hasRenderableDesign(layers), [layers])

  useEffect(() => {
    const canvasElement = canvasElementRef.current
    if (!canvasElement) return

    const fabricCanvas = new FabricCanvas(canvasElement, {
      backgroundColor: "#FFFFFF",
      height: dimensions.textureHeight,
      preserveObjectStacking: true,
      selection: true,
      width: dimensions.textureWidth,
    })

    fabricCanvas.renderOnAddRemove = false
    fabricRef.current = fabricCanvas
    setIsReady(true)

    return () => {
      fabricCanvas.dispose()
      fabricRef.current = null
      setIsReady(false)
    }
  }, [dimensions.textureHeight, dimensions.textureWidth])

  useEffect(() => {
    const fabricCanvas = fabricRef.current
    if (!fabricCanvas || !isReady) return

    const serializeLayers = () => {
      if (syncingRef.current) return

      const currentLayers = fabricCanvas.getObjects().map((object, index) => {
        const layerId = getObjectLayerId(object) ?? `fabric-layer-${index}`
        const sourceLayer = layers.find((layer) => layer.id === layerId)
        const width = object.getScaledWidth() / dimensions.textureWidth
        const height = object.getScaledHeight() / dimensions.textureHeight
        const x = (object.left ?? 0) / dimensions.textureWidth
        const y = (object.top ?? 0) / dimensions.textureHeight

        if (object instanceof Textbox) {
          return {
            ...(sourceLayer ?? {
              id: layerId,
              name: "Text Layer",
              type: "text" as const,
            }),
            color: object.fill ? String(object.fill) : sourceLayer?.color,
            fontSize: ((object.fontSize ?? 64) * (object.scaleY ?? 1)) / dimensions.textureHeight,
            height,
            text: object.text ?? sourceLayer?.text ?? sourceLayer?.name ?? "Text",
            width,
            x,
            y,
          } satisfies Layer
        }

        const imageLayer = sourceLayer?.type === "image" ? sourceLayer : undefined

        return {
          ...(imageLayer ?? {
            id: layerId,
            name: sourceLayer?.name ?? "Image Layer",
            preview: sourceLayer?.preview,
            type: "image" as const,
          }),
          height,
          width,
          x,
          y,
        } satisfies Layer
      })

      const nextSignature = getLayerSignature(currentLayers)
      const currentSignature = getLayerSignature(layers)
      if (nextSignature === currentSignature) return

      onLayersChange(currentLayers)
    }

    fabricCanvas.on("object:modified", serializeLayers)
    fabricCanvas.on("text:changed", serializeLayers)

    return () => {
      fabricCanvas.off("object:modified", serializeLayers)
      fabricCanvas.off("text:changed", serializeLayers)
    }
  }, [dimensions.textureHeight, dimensions.textureWidth, isReady, layers, onLayersChange])

  useEffect(() => {
    const fabricCanvas = fabricRef.current
    if (!fabricCanvas || !isReady) return

    let cancelled = false
    syncingRef.current = true

    void (async () => {
      fabricCanvas.clear()
      fabricCanvas.backgroundColor = "#FFFFFF"

      for (const [index, layer] of layers.entries()) {
        if (layer.type === "image" && layer.preview) {
          const image = await FabricImage.fromURL(layer.preview)
          if (cancelled) return

          const frame = getFrame(layer, dimensions, index)
          const size = getContainSize(image.width ?? frame.width, image.height ?? frame.height, frame.width, frame.height)

          image.set({
            cornerColor: "#0F172A",
            cornerSize: 10,
            data: { layerId: layer.id },
            left: frame.x + (frame.width - size.width) / 2,
            lockRotation: true,
            scaleX: size.width / Math.max(image.width ?? 1, 1),
            scaleY: size.height / Math.max(image.height ?? 1, 1),
            top: frame.y + (frame.height - size.height) / 2,
            transparentCorners: false,
          })

          fabricCanvas.add(image)
          continue
        }

        if (layer.type === "text") {
          const frame = getFrame(layer, dimensions, index)
          const textObject = new Textbox(layer.text ?? layer.name, {
            borderColor: "#0F172A",
            cornerColor: "#0F172A",
            cornerSize: 10,
            data: { layerId: layer.id },
            editable: true,
            fill: layer.color ?? "#0F172A",
            fontFamily: "Inter, Arial, sans-serif",
            fontSize: Math.max(34, Math.round((layer.fontSize ?? 0.085) * dimensions.textureHeight)),
            left: frame.x,
            lockRotation: true,
            textAlign: "center",
            top: frame.y,
            transparentCorners: false,
            width: frame.width,
          })

          fabricCanvas.add(textObject)
        }
      }

      fabricCanvas.renderAll()
      syncingRef.current = false
    })().finally(() => {
      if (!cancelled) {
        syncingRef.current = false
      }
    })

    return () => {
      cancelled = true
    }
  }, [dimensions, isReady, layers])

  return (
    <div className="relative h-full w-full">
      <canvas
        ref={canvasElementRef}
        className="h-full w-full rounded-[inherit]"
        style={{ display: "block" }}
      />

      {uvSegments.length > 0 ? (
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          preserveAspectRatio="none"
          viewBox="0 0 1 1"
        >
          {uvSegments.map((segment, index) => (
            <line
              key={index}
              x1={segment.x1}
              x2={segment.x2}
              y1={segment.y1}
              y2={segment.y2}
              stroke="rgba(59,130,246,0.28)"
              strokeWidth={0.002}
            />
          ))}
        </svg>
      ) : null}

      {!hasDesign ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <button
            type="button"
            onClick={onRequestUpload}
            className="pointer-events-auto flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-5 text-center shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <ImagePlus className="size-8 text-slate-500" />
            <div>
              <p className="text-base font-semibold text-slate-950">Upload your image</p>
              <p className="mt-1 text-sm text-slate-500">PNG, JPG, SVG</p>
            </div>
          </button>
        </div>
      ) : null}
    </div>
  )
}
