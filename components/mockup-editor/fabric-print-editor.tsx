"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Canvas as FabricCanvas, FabricImage, Textbox, type FabricObject } from "fabric"
import {
  ChevronsDown,
  ChevronsUp,
  Copy,
  FlipHorizontal2,
  FlipVertical2,
  ImagePlus,
  Lock,
  MoreHorizontal,
  MoveDown,
  MoveUp,
  Sparkles,
  Trash2,
  Unlock,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Slider } from "@/components/ui/slider"
import { type Layer } from "./editor-session"
import { hasRenderableDesign, type PrintSurfaceDimensions } from "./print-surface"

interface FabricPrintEditorProps {
  dimensions: PrintSurfaceDimensions
  layers: Layer[]
  onLayersChange: (layers: Layer[]) => void
  onRequestUpload: () => void
  printPreviewUrl?: string | null
}

type EditorObjectData = {
  layerId: string
  layerName: string
  layerPreview?: string
  layerType: Layer["type"]
}

type SelectionState = {
  layerId: string
  locked: boolean
  opacity: number
  top: number
  type: Layer["type"]
}

function getObjectLayerId(object: unknown) {
  if (!object || typeof object !== "object") return null
  const data = (object as { data?: { layerId?: string } }).data
  return typeof data?.layerId === "string" ? data.layerId : null
}

function getObjectLayerData(object: unknown) {
  if (!object || typeof object !== "object") return null
  const data = (object as { data?: Partial<EditorObjectData> }).data
  if (
    typeof data?.layerId !== "string" ||
    typeof data?.layerName !== "string" ||
    (data.layerType !== "image" && data.layerType !== "text")
  ) {
    return null
  }

  return {
    layerId: data.layerId,
    layerName: data.layerName,
    layerPreview: typeof data.layerPreview === "string" ? data.layerPreview : undefined,
    layerType: data.layerType,
  } satisfies EditorObjectData
}

function getLayerSignature(layers: Layer[]) {
  return JSON.stringify(
    layers.map((layer) => ({
      color: layer.color ?? null,
      flipX: layer.flipX ?? false,
      flipY: layer.flipY ?? false,
      fontSize: layer.fontSize ?? null,
      height: layer.height ?? null,
      id: layer.id,
      locked: layer.locked ?? false,
      name: layer.name,
      opacity: layer.opacity ?? 1,
      preview: layer.preview ?? null,
      text: layer.text ?? null,
      type: layer.type,
      width: layer.width ?? null,
      x: layer.x ?? null,
      y: layer.y ?? null,
    }))
  )
}

function getFrame(layer: Layer, dimensions: PrintSurfaceDimensions) {
  const defaultWidth = layer.type === "image" ? 0.72 : 0.62
  const defaultHeight = layer.type === "image" ? 0.72 : 0.14

  return {
    height: (layer.height ?? defaultHeight) * dimensions.textureHeight,
    width: (layer.width ?? defaultWidth) * dimensions.textureWidth,
    x: (layer.x ?? (1 - (layer.width ?? defaultWidth)) / 2) * dimensions.textureWidth,
    y: (layer.y ?? (1 - (layer.height ?? defaultHeight)) / 2) * dimensions.textureHeight,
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

function isTextboxObject(object: FabricObject): object is Textbox {
  return object instanceof Textbox
}

function applyObjectInteractions(object: FabricObject, locked: boolean) {
  object.set({
    borderColor: "#60A5FA",
    borderDashArray: undefined,
    cornerColor: "#FFFFFF",
    cornerSize: 14,
    cornerStrokeColor: "#2563EB",
    evented: true,
    hasBorders: true,
    hasControls: true,
    hoverCursor: locked ? "not-allowed" : "grab",
    lockMovementX: locked,
    lockMovementY: locked,
    lockRotation: locked,
    lockScalingX: locked,
    lockScalingY: locked,
    moveCursor: locked ? "not-allowed" : "grab",
    padding: 2,
    selectable: true,
    transparentCorners: false,
  })

  object.setControlsVisibility({
    bl: true,
    br: true,
    mb: true,
    ml: true,
    mr: true,
    mt: true,
    mtr: true,
    tl: true,
    tr: true,
  })

  const controls = (object as FabricObject & { controls?: Record<string, { offsetY?: number; withConnection?: boolean }> }).controls
  if (controls?.mtr) {
    controls.mtr.offsetY = -38
    controls.mtr.withConnection = true
  }

  if (isTextboxObject(object)) {
    object.set({
      editable: !locked,
    })
  }
}

function readFileAsDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export function FabricPrintEditor({
  dimensions,
  layers,
  onLayersChange,
  onRequestUpload,
  printPreviewUrl,
}: FabricPrintEditorProps) {
  const canvasHostRef = useRef<HTMLDivElement | null>(null)
  const canvasElementRef = useRef<HTMLCanvasElement | null>(null)
  const fabricRef = useRef<FabricCanvas | null>(null)
  const syncingRef = useRef(false)
  const pendingSelectionLayerIdRef = useRef<string | null>(null)
  const [isReady, setIsReady] = useState(false)
  const [selection, setSelection] = useState<SelectionState | null>(null)
  const [isRemovingBackground, setIsRemovingBackground] = useState(false)

  const hasDesign = useMemo(() => hasRenderableDesign(layers), [layers])

  const updateSelectionState = useCallback(() => {
    const fabricCanvas = fabricRef.current
    const canvasElement = canvasElementRef.current

    if (!fabricCanvas || !canvasElement) {
      setSelection(null)
      return
    }

    const activeObject = fabricCanvas.getActiveObject()
    if (!activeObject || activeObject.type === "activeSelection") {
      setSelection(null)
      return
    }

    const layerId = getObjectLayerId(activeObject)
    if (!layerId) {
      setSelection(null)
      return
    }

    const bounds = activeObject.getBoundingRect()
    const scaleX = canvasElement.clientWidth / Math.max(dimensions.textureWidth, 1)
    const scaleY = canvasElement.clientHeight / Math.max(dimensions.textureHeight, 1)

    setSelection({
      layerId,
      locked: Boolean(activeObject.lockMovementX && activeObject.lockMovementY),
      opacity: activeObject.opacity ?? 1,
      top: Math.max(12, bounds.top * scaleY - 58),
      type: isTextboxObject(activeObject) ? "text" : "image",
    })
  }, [dimensions.textureHeight, dimensions.textureWidth])

  const serializeLayers = useCallback(() => {
    const fabricCanvas = fabricRef.current
    if (!fabricCanvas || syncingRef.current) return

    const currentLayers = fabricCanvas.getObjects().map((object, index) => {
      const objectData = getObjectLayerData(object)
      const layerId = getObjectLayerId(object) ?? objectData?.layerId ?? `fabric-layer-${index}`
      const sourceLayer = layers.find((layer) => layer.id === layerId)
      const width = object.getScaledWidth() / dimensions.textureWidth
      const height = object.getScaledHeight() / dimensions.textureHeight
      const x = (object.left ?? 0) / dimensions.textureWidth
      const y = (object.top ?? 0) / dimensions.textureHeight
      const locked = Boolean(object.lockMovementX && object.lockMovementY)
      const opacity = object.opacity ?? sourceLayer?.opacity ?? 1
      const flipX = Boolean(object.flipX)
      const flipY = Boolean(object.flipY)

      if (isTextboxObject(object)) {
        return {
          ...(sourceLayer ?? {
            id: layerId,
            name: objectData?.layerName ?? "Text Layer",
            type: "text" as const,
          }),
          color: object.fill ? String(object.fill) : sourceLayer?.color,
          flipX,
          flipY,
          fontSize: ((object.fontSize ?? 64) * (object.scaleY ?? 1)) / dimensions.textureHeight,
          height,
          locked,
          opacity,
          text: object.text ?? sourceLayer?.text ?? objectData?.layerName ?? "Text",
          width,
          x,
          y,
        } satisfies Layer
      }

      return {
        ...(sourceLayer ?? {
          id: layerId,
          name: objectData?.layerName ?? "Image Layer",
          preview: objectData?.layerPreview,
          type: "image" as const,
        }),
        flipX,
        flipY,
        height,
        locked,
        opacity,
        preview: sourceLayer?.preview ?? objectData?.layerPreview,
        width,
        x,
        y,
      } satisfies Layer
    })

    if (getLayerSignature(currentLayers) === getLayerSignature(layers)) return
    onLayersChange(currentLayers)
  }, [dimensions.textureHeight, dimensions.textureWidth, layers, onLayersChange])

  const requestCanvasSync = useCallback(
    (nextSelectedLayerId?: string | null) => {
      pendingSelectionLayerIdRef.current = nextSelectedLayerId ?? selection?.layerId ?? null
      serializeLayers()
      updateSelectionState()
    },
    [selection?.layerId, serializeLayers, updateSelectionState]
  )

  const withActiveObject = useCallback(
    (action: (fabricCanvas: FabricCanvas, activeObject: FabricObject) => void) => {
      const fabricCanvas = fabricRef.current
      const activeObject = fabricCanvas?.getActiveObject()

      if (!fabricCanvas || !activeObject || activeObject.type === "activeSelection") return
      action(fabricCanvas, activeObject)
    },
    []
  )

  useEffect(() => {
    const canvasHost = canvasHostRef.current
    if (!canvasHost) return

    const canvasElement = document.createElement("canvas")
    canvasElement.className = "h-full w-full rounded-[inherit]"
    canvasElement.style.display = "block"
    canvasHost.replaceChildren(canvasElement)
    canvasElementRef.current = canvasElement

    const fabricCanvas = new FabricCanvas(canvasElement, {
      backgroundColor: "#FFFFFF",
      height: dimensions.textureHeight,
      preserveObjectStacking: true,
      selection: true,
      width: dimensions.textureWidth,
    })

    fabricCanvas.renderOnAddRemove = false
    fabricCanvas.skipTargetFind = false
    fabricRef.current = fabricCanvas
    setIsReady(true)

    return () => {
      fabricCanvas.dispose()
      fabricRef.current = null
      canvasElementRef.current = null
      canvasHost.replaceChildren()
      setIsReady(false)
      setSelection(null)
    }
  }, [dimensions.textureHeight, dimensions.textureWidth])

  useEffect(() => {
    const fabricCanvas = fabricRef.current
    if (!fabricCanvas || !isReady) return

    const handleSelection = () => updateSelectionState()
    const handleModified = () => {
      serializeLayers()
      updateSelectionState()
    }

    fabricCanvas.on("object:modified", handleModified)
    fabricCanvas.on("text:changed", handleModified)
    fabricCanvas.on("selection:created", handleSelection)
    fabricCanvas.on("selection:updated", handleSelection)
    fabricCanvas.on("selection:cleared", handleSelection)
    return () => {
      fabricCanvas.off("object:modified", handleModified)
      fabricCanvas.off("text:changed", handleModified)
      fabricCanvas.off("selection:created", handleSelection)
      fabricCanvas.off("selection:updated", handleSelection)
      fabricCanvas.off("selection:cleared", handleSelection)
    }
  }, [isReady, serializeLayers, updateSelectionState])

  useEffect(() => {
    const canvasElement = canvasElementRef.current
    if (!canvasElement || typeof ResizeObserver === "undefined") return

    const observer = new ResizeObserver(() => {
      updateSelectionState()
    })

    observer.observe(canvasElement)
    return () => observer.disconnect()
  }, [updateSelectionState])

  useEffect(() => {
    const fabricCanvas = fabricRef.current
    if (!fabricCanvas || !isReady) return

    let cancelled = false
    syncingRef.current = true

    void (async () => {
      fabricCanvas.clear()
      fabricCanvas.backgroundColor = "#FFFFFF"

      for (const layer of layers) {
        if (layer.type === "image" && layer.preview) {
          const image = await FabricImage.fromURL(layer.preview)
          if (cancelled) return

          const frame = getFrame(layer, dimensions)
          const size = getContainSize(
            image.width ?? frame.width,
            image.height ?? frame.height,
            frame.width,
            frame.height
          )

          image.set({
            data: {
              layerId: layer.id,
              layerName: layer.name,
              layerPreview: layer.preview,
              layerType: "image",
            } satisfies EditorObjectData,
            flipX: layer.flipX ?? false,
            flipY: layer.flipY ?? false,
            left: frame.x + (frame.width - size.width) / 2,
            opacity: layer.opacity ?? 1,
            scaleX: size.width / Math.max(image.width ?? 1, 1),
            scaleY: size.height / Math.max(image.height ?? 1, 1),
            top: frame.y + (frame.height - size.height) / 2,
          })

          applyObjectInteractions(image, layer.locked ?? false)
          fabricCanvas.add(image)
          continue
        }

        if (layer.type === "text") {
          const frame = getFrame(layer, dimensions)
          const textObject = new Textbox(layer.text ?? layer.name, {
            borderColor: "#60A5FA",
            cornerColor: "#FFFFFF",
            cornerSize: 14,
            cornerStrokeColor: "#2563EB",
            data: {
              layerId: layer.id,
              layerName: layer.name,
              layerType: "text",
            } satisfies EditorObjectData,
            editable: !(layer.locked ?? false),
            fill: layer.color ?? "#0F172A",
            flipX: layer.flipX ?? false,
            flipY: layer.flipY ?? false,
            fontFamily: "Inter, Arial, sans-serif",
            fontSize: Math.max(34, Math.round((layer.fontSize ?? 0.085) * dimensions.textureHeight)),
            left: frame.x,
            opacity: layer.opacity ?? 1,
            textAlign: "center",
            top: frame.y,
            width: frame.width,
          })

          applyObjectInteractions(textObject, layer.locked ?? false)
          fabricCanvas.add(textObject)
        }
      }

      const desiredLayerId = pendingSelectionLayerIdRef.current ?? selection?.layerId ?? null
      if (desiredLayerId) {
        const nextActiveObject = fabricCanvas
          .getObjects()
          .find((object) => getObjectLayerId(object) === desiredLayerId)

        if (nextActiveObject) {
          fabricCanvas.setActiveObject(nextActiveObject)
        }
      }

      fabricCanvas.renderAll()
      syncingRef.current = false
      updateSelectionState()
    })().finally(() => {
      if (!cancelled) syncingRef.current = false
    })

    return () => {
      cancelled = true
    }
  }, [dimensions, isReady, layers, selection?.layerId, updateSelectionState])

  const handleDuplicate = useCallback(async () => {
    withActiveObject(async (fabricCanvas, activeObject) => {
      const cloned = await activeObject.clone()
      const nextLayerId = `layer-${Date.now()}`
      const sourceData = getObjectLayerData(activeObject)

      cloned.set({
        data: {
          layerId: nextLayerId,
          layerName: sourceData?.layerName ?? (isTextboxObject(activeObject) ? "Text Layer" : "Image Layer"),
          layerPreview: sourceData?.layerPreview,
          layerType: sourceData?.layerType ?? (isTextboxObject(activeObject) ? "text" : "image"),
        } satisfies EditorObjectData,
        left: (activeObject.left ?? 0) + 28,
        top: (activeObject.top ?? 0) + 28,
      })

      applyObjectInteractions(cloned, Boolean(cloned.lockMovementX && cloned.lockMovementY))
      fabricCanvas.add(cloned)
      fabricCanvas.setActiveObject(cloned)
      fabricCanvas.renderAll()
      requestCanvasSync(nextLayerId)
    })
  }, [requestCanvasSync, withActiveObject])

  const handleDelete = useCallback(() => {
    withActiveObject((fabricCanvas, activeObject) => {
      fabricCanvas.remove(activeObject)
      fabricCanvas.discardActiveObject()
      fabricCanvas.renderAll()
      pendingSelectionLayerIdRef.current = null
      serializeLayers()
      updateSelectionState()
    })
  }, [serializeLayers, updateSelectionState, withActiveObject])

  const handleLayerOrder = useCallback(
    (direction: "front" | "forward" | "backward" | "back") => {
      withActiveObject((fabricCanvas, activeObject) => {
        if (direction === "front") fabricCanvas.bringObjectToFront(activeObject)
        if (direction === "forward") fabricCanvas.bringObjectForward(activeObject)
        if (direction === "backward") fabricCanvas.sendObjectBackwards(activeObject)
        if (direction === "back") fabricCanvas.sendObjectToBack(activeObject)

        fabricCanvas.setActiveObject(activeObject)
        fabricCanvas.renderAll()
        requestCanvasSync(getObjectLayerId(activeObject))
      })
    },
    [requestCanvasSync, withActiveObject]
  )

  const handleToggleLock = useCallback(() => {
    withActiveObject((fabricCanvas, activeObject) => {
      const nextLocked = !(activeObject.lockMovementX && activeObject.lockMovementY)
      applyObjectInteractions(activeObject, nextLocked)
      activeObject.setCoords()
      fabricCanvas.renderAll()
      requestCanvasSync(getObjectLayerId(activeObject))
    })
  }, [requestCanvasSync, withActiveObject])

  const handleOpacityChange = useCallback(
    (value: number[]) => {
      withActiveObject((fabricCanvas, activeObject) => {
        activeObject.set({ opacity: (value[0] ?? 100) / 100 })
        activeObject.setCoords()
        fabricCanvas.renderAll()
        requestCanvasSync(getObjectLayerId(activeObject))
      })
    },
    [requestCanvasSync, withActiveObject]
  )

  const handleFlip = useCallback(
    (axis: "x" | "y") => {
      withActiveObject((fabricCanvas, activeObject) => {
        activeObject.set(axis === "x" ? { flipX: !activeObject.flipX } : { flipY: !activeObject.flipY })
        activeObject.setCoords()
        fabricCanvas.renderAll()
        requestCanvasSync(getObjectLayerId(activeObject))
      })
    },
    [requestCanvasSync, withActiveObject]
  )

  const handleRemoveBackground = useCallback(async () => {
    const layerId = selection?.layerId
    const targetLayer = layers.find((layer) => layer.id === layerId && layer.type === "image")
    const previewSource = targetLayer?.preview

    if (!layerId || !previewSource || isRemovingBackground) return

    try {
      setIsRemovingBackground(true)
      const { removeBackground } = await import("@imgly/background-removal")
      const result = await removeBackground(previewSource, {
        device: "cpu",
        model: "isnet_quint8",
        output: {
          format: "image/png",
          quality: 1,
        },
      })

      const nextPreview = await readFileAsDataUrl(result)
      pendingSelectionLayerIdRef.current = layerId

      onLayersChange(
        layers.map((layer) => (
          layer.id === layerId
            ? {
                ...layer,
                preview: nextPreview,
              }
            : layer
        ))
      )
    } catch (error) {
      console.error("Unable to remove image background.", error)
    } finally {
      setIsRemovingBackground(false)
    }
  }, [isRemovingBackground, layers, onLayersChange, selection?.layerId])

  return (
    <div className="relative h-full w-full">
      {selection ? (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-center"
          style={{
            top: selection.top,
          }}
        >
          <div className="pointer-events-auto flex max-w-[calc(100%-1.5rem)] items-center gap-1 rounded-xl border border-slate-200 bg-white/96 px-1.5 py-1.5 shadow-[0_16px_36px_rgba(15,23,42,0.16)] backdrop-blur">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={handleRemoveBackground}
              disabled={selection.type !== "image" || isRemovingBackground}
              className="size-9 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-950 disabled:opacity-40"
            >
              <Sparkles className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => void handleDuplicate()}
              className="size-9 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-950"
            >
              <Copy className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => handleLayerOrder("front")}
              className="size-9 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-950"
            >
              <ChevronsUp className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => handleLayerOrder("forward")}
              className="size-9 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-950"
            >
              <MoveUp className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => handleLayerOrder("backward")}
              className="size-9 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-950"
            >
              <MoveDown className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => handleLayerOrder("back")}
              className="size-9 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-950"
            >
              <ChevronsDown className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={handleDelete}
              className="size-9 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-600"
            >
              <Trash2 className="size-4" />
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-9 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                >
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64 rounded-xl border-slate-200 bg-white p-2">
                <DropdownMenuLabel className="px-2 py-1 text-xs uppercase tracking-[0.14em] text-slate-500">
                  Layer controls
                </DropdownMenuLabel>
                <DropdownMenuItem onClick={handleToggleLock} className="rounded-lg">
                  {selection.locked ? <Unlock className="size-4" /> : <Lock className="size-4" />}
                  {selection.locked ? "Unlock layer" : "Lock layer"}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleFlip("x")} className="rounded-lg">
                  <FlipHorizontal2 className="size-4" />
                  Flip horizontal
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleFlip("y")} className="rounded-lg">
                  <FlipVertical2 className="size-4" />
                  Flip vertical
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <div className="px-2 pb-2 pt-1">
                  <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-600">
                    <span>Transparency</span>
                    <span>{Math.round(selection.opacity * 100)}%</span>
                  </div>
                  <Slider
                    min={0}
                    max={100}
                    step={1}
                    value={[Math.round(selection.opacity * 100)]}
                    onValueChange={handleOpacityChange}
                    className="[&_[data-slot=slider-range]]:bg-slate-900"
                  />
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      ) : null}

      {!hasDesign && printPreviewUrl ? (
        <div className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center">
          <img
            src={printPreviewUrl}
            alt="Print area placeholder"
            className="h-full w-full object-contain"
          />
        </div>
      ) : null}

      <div
        ref={canvasHostRef}
        className="h-full w-full rounded-[inherit]"
        style={{
          opacity: !hasDesign && printPreviewUrl ? 0 : 1,
        }}
      />

      {!hasDesign ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <button
            type="button"
            onClick={onRequestUpload}
            className="pointer-events-auto flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white/92 px-5 py-5 text-center shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <ImagePlus className="size-8 text-slate-500" />
            <div>
              <p className="text-base font-semibold text-slate-950">Upload your images/text</p>
              <p className="mt-1 text-sm text-slate-500">PNG, JPG, SVG</p>
            </div>
          </button>
        </div>
      ) : null}

      {selection ? (
        <div className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-sky-300/40" />
      ) : null}
    </div>
  )
}
