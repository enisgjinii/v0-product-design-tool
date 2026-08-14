"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { KonvaEventObject } from "konva/lib/Node"
import { Image as KonvaImageShape, Layer as KonvaLayer, Stage, Text as KonvaTextShape, Transformer } from "react-konva"
import {
  ChevronsDown,
  ChevronsUp,
  Copy,
  Crosshair,
  FlipHorizontal2,
  FlipVertical2,
  ImagePlus,
  Lock,
  MoreHorizontal,
  MoveDown,
  MoveUp,
  RotateCcw,
  RotateCw,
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
import { useIsMobile } from "@/components/ui/use-mobile"
import { type Layer } from "./editor-session"
import { type PrintSurfaceDimensions } from "./print-surface"

interface KonvaPrintEditorProps {
  dimensions: PrintSurfaceDimensions
  layers: Layer[]
  onLayersChange: (layers: Layer[]) => void
  onRequestUpload: () => void
  onSelectedLayerIdChange?: (layerId: string | null) => void
  selectedLayerId?: string | null
}

type DisplaySize = {
  height: number
  width: number
}

type SelectionState = {
  layerId: string
  locked: boolean
  opacity: number
  top: number
  type: Layer["type"]
}

const MIN_OBJECT_SIZE = 28

function loadImageElement(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new window.Image()
    image.decoding = "async"
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Unable to load image: ${src.slice(0, 40)}`))
    image.src = src
  })
}

function useLoadedImages(layers: Layer[]) {
  const [images, setImages] = useState<Record<string, HTMLImageElement>>({})

  useEffect(() => {
    let cancelled = false
    const imageLayers = layers.filter((layer) => layer.type === "image" && layer.preview)
    const missing = imageLayers
      .filter((layer) => layer.preview && !images[layer.preview])
      .map((layer) => layer.preview!)

    if (missing.length === 0) return

    void Promise.allSettled(
      missing.map(async (src) => ({
        image: await loadImageElement(src),
        src,
      }))
    ).then((results) => {
      if (cancelled) return
      setImages((current) => {
        const next = { ...current }
        results.forEach((result) => {
          if (result.status !== "fulfilled") return
          next[result.value.src] = result.value.image
        })
        return next
      })
    })

    return () => {
      cancelled = true
    }
  // `images` is intentionally not a dependency. Adding a loaded image should
  // not restart/cancel the load of another surface's image.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layers])

  return images
}

function getDefaultLayerFrame(layer: Layer, dimensions: PrintSurfaceDimensions) {
  const defaultWidth = layer.type === "image" ? 0.72 : 0.62
  const defaultHeight = layer.type === "image" ? 0.72 : 0.14

  return {
    height: (layer.height ?? defaultHeight) * dimensions.textureHeight,
    width: (layer.width ?? defaultWidth) * dimensions.textureWidth,
    x: (layer.x ?? (1 - (layer.width ?? defaultWidth)) / 2) * dimensions.textureWidth,
    y: (layer.y ?? (1 - (layer.height ?? defaultHeight)) / 2) * dimensions.textureHeight,
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function normalizeLayerBounds(layer: Layer) {
  const width = clamp(layer.width ?? (layer.type === "image" ? 0.72 : 0.62), 0.02, 1)
  const height = clamp(layer.height ?? (layer.type === "image" ? 0.72 : 0.14), 0.02, 1)

  return {
    height,
    width,
    x: clamp(layer.x ?? (1 - width) / 2, 0, Math.max(0, 1 - width)),
    y: clamp(layer.y ?? (1 - height) / 2, 0, Math.max(0, 1 - height)),
  }
}

function getLayerDisplayRect(
  layer: Layer,
  dimensions: PrintSurfaceDimensions,
  displaySize: DisplaySize
) {
  const scaleX = displaySize.width / Math.max(dimensions.textureWidth, 1)
  const scaleY = displaySize.height / Math.max(dimensions.textureHeight, 1)
  const frame = getDefaultLayerFrame(layer, dimensions)

  return {
    height: frame.height * scaleY,
    width: frame.width * scaleX,
    x: frame.x * scaleX,
    y: frame.y * scaleY,
  }
}

function createSelectionState(
  layer: Layer | undefined,
  displaySize: DisplaySize,
  dimensions: PrintSurfaceDimensions
) {
  if (!layer) return null

  const rect = getLayerDisplayRect(layer, dimensions, displaySize)
  return {
    layerId: layer.id,
    locked: Boolean(layer.locked),
    opacity: layer.opacity ?? 1,
    top: Math.max(-24, rect.y - 220),
    type: layer.type,
  } satisfies SelectionState
}

export function KonvaPrintEditor({
  dimensions,
  layers,
  onLayersChange,
  onRequestUpload,
  onSelectedLayerIdChange,
  selectedLayerId: controlledSelectedLayerId,
}: KonvaPrintEditorProps) {
  const isMobile = useIsMobile()
  const containerRef = useRef<HTMLDivElement | null>(null)
  const transformerRef = useRef<any>(null)
  const nodeRefs = useRef<Record<string, any>>({})
  const [displaySize, setDisplaySize] = useState<DisplaySize>({ height: 0, width: 0 })
  const [internalSelectedLayerId, setInternalSelectedLayerId] = useState<string | null>(null)
  const [isRemovingBackground, setIsRemovingBackground] = useState(false)
  const imageMap = useLoadedImages(layers)
  const selectedLayerId =
    controlledSelectedLayerId !== undefined ? controlledSelectedLayerId : internalSelectedLayerId

  const setSelectedLayerId = useCallback(
    (layerId: string | null) => {
      if (controlledSelectedLayerId === undefined) {
        setInternalSelectedLayerId(layerId)
      }
      onSelectedLayerIdChange?.(layerId)
    },
    [controlledSelectedLayerId, onSelectedLayerIdChange]
  )
  const hasDesign = useMemo(
    () =>
      layers.some((layer) => {
        if (layer.type === "text") {
          return Boolean(layer.text ?? layer.name)
        }

        if (layer.type === "image") {
          return Boolean(layer.preview && imageMap[layer.preview])
        }

        return false
      }),
    [imageMap, layers]
  )

  useEffect(() => {
    const container = containerRef.current
    if (!container || typeof ResizeObserver === "undefined") return

    const observer = new ResizeObserver(() => {
      setDisplaySize({
        height: Math.max(container.clientHeight, 1),
        width: Math.max(container.clientWidth, 1),
      })
    })

    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (selectedLayerId && !layers.some((layer) => layer.id === selectedLayerId)) {
      setSelectedLayerId(null)
    }
  }, [layers, selectedLayerId])

  useEffect(() => {
    const transformer = transformerRef.current
    const selectedNode = selectedLayerId ? nodeRefs.current[selectedLayerId] : null

    if (!transformer) return

    if (selectedNode) {
      transformer.nodes([selectedNode])
    } else {
      transformer.nodes([])
    }
    transformer.getLayer()?.batchDraw()
  }, [selectedLayerId, layers, displaySize])

  const selectedLayer = useMemo(
    () => layers.find((layer) => layer.id === selectedLayerId),
    [layers, selectedLayerId]
  )

  const selection = useMemo(
    () => createSelectionState(selectedLayer, displaySize, dimensions),
    [dimensions, displaySize, selectedLayer]
  )

  const updateLayer = useCallback(
    (layerId: string, updater: (layer: Layer) => Layer) => {
      onLayersChange(layers.map((layer) => (layer.id === layerId ? updater(layer) : layer)))
    },
    [layers, onLayersChange]
  )

  const handleDelete = useCallback(() => {
    if (!selectedLayerId) return
    onLayersChange(layers.filter((layer) => layer.id !== selectedLayerId))
    setSelectedLayerId(null)
  }, [layers, onLayersChange, selectedLayerId])

  const handleDuplicate = useCallback(() => {
    if (!selectedLayerId) return
    const layer = layers.find((entry) => entry.id === selectedLayerId)
    if (!layer) return

    const bounds = normalizeLayerBounds({
      ...layer,
      x: (layer.x ?? 0.2) + 0.03,
      y: (layer.y ?? 0.2) + 0.03,
    })
    const nextLayer: Layer = {
      ...layer,
      ...bounds,
      id: `layer-${Date.now()}`,
      name: `${layer.name} Copy`,
    }

    onLayersChange([...layers, nextLayer])
    setSelectedLayerId(nextLayer.id)
  }, [layers, onLayersChange, selectedLayerId])

  const handleLayerOrder = useCallback(
    (direction: "front" | "forward" | "backward" | "back") => {
      if (!selectedLayerId) return
      const currentIndex = layers.findIndex((layer) => layer.id === selectedLayerId)
      if (currentIndex < 0) return

      const nextLayers = [...layers]
      const [layer] = nextLayers.splice(currentIndex, 1)
      let nextIndex = currentIndex

      if (direction === "front") nextIndex = nextLayers.length
      if (direction === "back") nextIndex = 0
      if (direction === "forward") nextIndex = Math.min(nextLayers.length, currentIndex + 1)
      if (direction === "backward") nextIndex = Math.max(0, currentIndex - 1)

      nextLayers.splice(nextIndex, 0, layer)
      onLayersChange(nextLayers)
    },
    [layers, onLayersChange, selectedLayerId]
  )

  const handleToggleLock = useCallback(() => {
    if (!selectedLayerId) return
    updateLayer(selectedLayerId, (layer) => ({ ...layer, locked: !layer.locked }))
  }, [selectedLayerId, updateLayer])

  const handleOpacityChange = useCallback(
    (value: number[]) => {
      if (!selectedLayerId) return
      updateLayer(selectedLayerId, (layer) => ({
        ...layer,
        opacity: (value[0] ?? 100) / 100,
      }))
    },
    [selectedLayerId, updateLayer]
  )

  const handleFlip = useCallback(
    (axis: "x" | "y") => {
      if (!selectedLayerId) return
      updateLayer(selectedLayerId, (layer) => ({
        ...layer,
        flipX: axis === "x" ? !layer.flipX : layer.flipX,
        flipY: axis === "y" ? !layer.flipY : layer.flipY,
      }))
    },
    [selectedLayerId, updateLayer]
  )

  const handleRotate = useCallback(
    (delta: number) => {
      if (!selectedLayerId) return
      updateLayer(selectedLayerId, (layer) => ({
        ...layer,
        rotation: (layer.rotation ?? 0) + delta,
      }))
    },
    [selectedLayerId, updateLayer]
  )

  const handleCenterObject = useCallback(() => {
    if (!selectedLayerId) return
    updateLayer(selectedLayerId, (layer) => {
      const bounds = normalizeLayerBounds(layer)
      return {
        ...layer,
        x: (1 - bounds.width) / 2,
        y: (1 - bounds.height) / 2,
      }
    })
  }, [selectedLayerId, updateLayer])

  const handleRemoveBackground = useCallback(async () => {
    const layer = layers.find((entry) => entry.id === selectedLayerId && entry.type === "image" && entry.preview)
    if (!layer?.preview || isRemovingBackground) return

    try {
      setIsRemovingBackground(true)
      const { removeBackground } = await import("@imgly/background-removal")
      const result = await removeBackground(layer.preview, {
        device: "cpu",
        model: "isnet_quint8",
        output: {
          format: "image/png",
          quality: 1,
        },
      })

      const reader = new FileReader()
      const nextPreview = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(result)
      })

      updateLayer(layer.id, (entry) => ({
        ...entry,
        preview: nextPreview,
      }))
    } catch (error) {
      console.error("Unable to remove image background.", error)
    } finally {
      setIsRemovingBackground(false)
    }
  }, [isRemovingBackground, layers, selectedLayerId, updateLayer])

  const commitTransform = useCallback(
    (layer: Layer, event: KonvaEventObject<Event>) => {
      const node = event.target
      const rawWidth = Math.max(MIN_OBJECT_SIZE, node.width() * Math.abs(node.scaleX()))
      const rawHeight = Math.max(MIN_OBJECT_SIZE, node.height() * Math.abs(node.scaleY()))
      const width = Math.min(displaySize.width, rawWidth)
      const height = Math.min(displaySize.height, rawHeight)
      const x = clamp(node.x(), 0, Math.max(0, displaySize.width - width))
      const y = clamp(node.y(), 0, Math.max(0, displaySize.height - height))

      node.scaleX(1)
      node.scaleY(1)

      updateLayer(layer.id, (current) => ({
        ...current,
        height: height / Math.max(displaySize.height, 1),
        fontSize:
          current.type === "text"
            ? Math.max(0.02, ((current.fontSize ?? 0.085) * height) / Math.max(rawHeight, 1))
            : current.fontSize,
        rotation: node.rotation(),
        width: width / Math.max(displaySize.width, 1),
        x: x / Math.max(displaySize.width, 1),
        y: y / Math.max(displaySize.height, 1),
      }))
    },
    [displaySize.height, displaySize.width, updateLayer]
  )

  const handleDragEnd = useCallback(
    (layer: Layer, event: KonvaEventObject<DragEvent>) => {
      const rect = getLayerDisplayRect(layer, dimensions, displaySize)
      const nextX = clamp(event.target.x(), 0, Math.max(0, displaySize.width - rect.width))
      const nextY = clamp(event.target.y(), 0, Math.max(0, displaySize.height - rect.height))

      updateLayer(layer.id, (current) => ({
        ...current,
        x: nextX / Math.max(displaySize.width, 1),
        y: nextY / Math.max(displaySize.height, 1),
      }))
    },
    [dimensions, displaySize, updateLayer]
  )

  return (
    <div className="relative h-full w-full">
      {selection ? (
        <div
          className="pointer-events-none absolute left-0 top-0 z-20 flex"
          style={{
            left: "50%",
            top: isMobile ? "auto" : -24,
            bottom: isMobile ? 12 : "auto",
            transform: "translateX(-50%)",
          }}
        >
          <div className="pointer-events-auto flex w-max max-w-[calc(100%-1rem)] items-center gap-1 overflow-x-auto rounded-xl border border-black/70 bg-black/95 px-1.5 py-1.5 shadow-[0_18px_40px_rgba(15,23,42,0.28)] backdrop-blur [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {isMobile ? (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => void handleDuplicate()}
                  className="size-9 shrink-0 rounded-lg text-white/80 hover:bg-white/12 hover:text-white"
                >
                  <Copy className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleToggleLock}
                  className="size-9 shrink-0 rounded-lg text-white/80 hover:bg-white/12 hover:text-white"
                >
                  {selection.locked ? <Unlock className="size-4" /> : <Lock className="size-4" />}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleDelete}
                  className="size-9 shrink-0 rounded-lg text-rose-300 hover:bg-rose-500/18 hover:text-rose-200"
                >
                  <Trash2 className="size-4" />
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleRemoveBackground}
                  disabled={selection.type !== "image" || isRemovingBackground}
                  className="size-9 rounded-lg text-white/80 hover:bg-white/12 hover:text-white disabled:opacity-40"
                >
                  <Sparkles className="size-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" onClick={() => void handleDuplicate()} className="size-9 rounded-lg text-white/80 hover:bg-white/12 hover:text-white">
                  <Copy className="size-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" onClick={() => handleRotate(-15)} className="size-9 rounded-lg text-white/80 hover:bg-white/12 hover:text-white">
                  <RotateCcw className="size-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" onClick={() => handleRotate(15)} className="size-9 rounded-lg text-white/80 hover:bg-white/12 hover:text-white">
                  <RotateCw className="size-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" onClick={handleCenterObject} className="size-9 rounded-lg text-white/80 hover:bg-white/12 hover:text-white">
                  <Crosshair className="size-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" onClick={handleToggleLock} className="size-9 rounded-lg text-white/80 hover:bg-white/12 hover:text-white">
                  {selection.locked ? <Unlock className="size-4" /> : <Lock className="size-4" />}
                </Button>
                <Button type="button" variant="ghost" size="icon" onClick={() => handleFlip("x")} className="size-9 rounded-lg text-white/80 hover:bg-white/12 hover:text-white">
                  <FlipHorizontal2 className="size-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" onClick={() => handleFlip("y")} className="size-9 rounded-lg text-white/80 hover:bg-white/12 hover:text-white">
                  <FlipVertical2 className="size-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" onClick={() => handleLayerOrder("front")} className="size-9 rounded-lg text-white/80 hover:bg-white/12 hover:text-white">
                  <ChevronsUp className="size-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" onClick={() => handleLayerOrder("forward")} className="size-9 rounded-lg text-white/80 hover:bg-white/12 hover:text-white">
                  <MoveUp className="size-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" onClick={() => handleLayerOrder("backward")} className="size-9 rounded-lg text-white/80 hover:bg-white/12 hover:text-white">
                  <MoveDown className="size-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" onClick={() => handleLayerOrder("back")} className="size-9 rounded-lg text-white/80 hover:bg-white/12 hover:text-white">
                  <ChevronsDown className="size-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" onClick={handleDelete} className="size-9 rounded-lg text-rose-300 hover:bg-rose-500/18 hover:text-rose-200">
                  <Trash2 className="size-4" />
                </Button>
              </>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" size="icon" className="size-9 rounded-lg text-white/80 hover:bg-white/12 hover:text-white">
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64 rounded-xl border-slate-200 bg-white p-2">
                <DropdownMenuLabel className="px-2 py-1 text-xs uppercase tracking-[0.14em] text-slate-500">
                  Layer controls
                </DropdownMenuLabel>
                <DropdownMenuItem onClick={() => handleRotate(-15)} className="rounded-lg">
                  <RotateCcw className="size-4" />
                  Rotate left
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleRotate(15)} className="rounded-lg">
                  <RotateCw className="size-4" />
                  Rotate right
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void handleDuplicate()} className="rounded-lg">
                  <Copy className="size-4" />
                  Duplicate
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleCenterObject} className="rounded-lg">
                  <Crosshair className="size-4" />
                  Center on face
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={handleRemoveBackground}
                  disabled={selection.type !== "image" || isRemovingBackground}
                  className="rounded-lg"
                >
                  <Sparkles className="size-4" />
                  Remove background
                </DropdownMenuItem>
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
                <DropdownMenuItem onClick={() => handleLayerOrder("front")} className="rounded-lg">
                  <ChevronsUp className="size-4" />
                  Bring to front
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleLayerOrder("forward")} className="rounded-lg">
                  <MoveUp className="size-4" />
                  Move forward
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleLayerOrder("backward")} className="rounded-lg">
                  <MoveDown className="size-4" />
                  Move backward
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleLayerOrder("back")} className="rounded-lg">
                  <ChevronsDown className="size-4" />
                  Send to back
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

      <div ref={containerRef} className="h-full w-full overflow-visible rounded-[inherit]">
        {displaySize.width > 0 && displaySize.height > 0 ? (
          <Stage
            width={displaySize.width}
            height={displaySize.height}
            onMouseDown={(event) => {
              if (event.target === event.target.getStage()) {
                setSelectedLayerId(null)
              }
            }}
            onTouchStart={(event) => {
              if (event.target === event.target.getStage()) {
                setSelectedLayerId(null)
              }
            }}
          >
            <KonvaLayer>
              {layers.map((layer) => {
                const image = layer.type === "image" && layer.preview ? imageMap[layer.preview] : undefined
                const rect = getLayerDisplayRect(layer, dimensions, displaySize)
                const commonProps = {
                  draggable: !layer.locked,
                  onClick: () => setSelectedLayerId(layer.id),
                  onDragEnd: (event: KonvaEventObject<DragEvent>) => handleDragEnd(layer, event),
                  onTap: () => setSelectedLayerId(layer.id),
                  onTransformEnd: (event: KonvaEventObject<Event>) => commitTransform(layer, event),
                  ref: (node: any) => {
                    if (node) nodeRefs.current[layer.id] = node
                  },
                  rotation: layer.rotation ?? 0,
                  scaleX: layer.flipX ? -1 : 1,
                  scaleY: layer.flipY ? -1 : 1,
                  x: rect.x,
                  y: rect.y,
                }

                if (layer.type === "image" && image) {
                  return (
                    <KonvaImageShape
                      key={layer.id}
                      {...commonProps}
                      height={rect.height}
                      image={image}
                      opacity={layer.opacity ?? 1}
                      width={rect.width}
                    />
                  )
                }

                if (layer.type === "image") {
                  // Image selected but still loading (or failed) — skip text fallthrough.
                  return null
                }

                return (
                  <KonvaTextShape
                    key={layer.id}
                    {...commonProps}
                    fill={layer.color ?? "#0F172A"}
                    fontFamily="Inter, Arial, sans-serif"
                    fontSize={Math.max(18, Math.round((layer.fontSize ?? 0.085) * displaySize.height))}
                    height={rect.height}
                    opacity={layer.opacity ?? 1}
                    text={layer.text ?? layer.name}
                    width={rect.width}
                    wrap="word"
                    align="center"
                    verticalAlign="middle"
                  />
                )
              })}

              <Transformer
                ref={transformerRef}
                rotateEnabled
                keepRatio={false}
                centeredScaling={false}
                anchorFill="#FFFFFF"
                anchorStroke="#2563EB"
                anchorStrokeWidth={2}
                anchorCornerRadius={999}
                anchorSize={22}
                borderStroke="#2563EB"
                borderStrokeWidth={1}
                ignoreStroke
                padding={5}
                enabledAnchors={["top-left", "top-center", "top-right", "middle-left", "middle-right", "bottom-left", "bottom-center", "bottom-right"]}
                rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]}
                boundBoxFunc={(oldBox, newBox) => {
                  const width = Math.max(MIN_OBJECT_SIZE, newBox.width)
                  const height = Math.max(MIN_OBJECT_SIZE, newBox.height)
                  return {
                    ...newBox,
                    height: Math.min(displaySize.height, height),
                    width: Math.min(displaySize.width, width),
                    x: clamp(newBox.x, 0, Math.max(0, displaySize.width - width)),
                    y: clamp(newBox.y, 0, Math.max(0, displaySize.height - height)),
                  }
                }}
              />
            </KonvaLayer>
          </Stage>
        ) : null}
      </div>

      {!hasDesign ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <label
            htmlFor="upload-design-file-input"
            onClick={onRequestUpload}
            className="pointer-events-auto cursor-pointer flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white/92 px-4 py-4 text-center shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <ImagePlus className="size-7 text-slate-500" />
            <div>
              <p className="text-sm font-semibold text-slate-950">Upload</p>
            </div>
          </label>
        </div>
      ) : null}

      {selection ? (
        <div className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-sky-300/40" />
      ) : null}
    </div>
  )
}
