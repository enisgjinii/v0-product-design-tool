"use client"

import { useEffect, useRef, useState, useCallback, useMemo } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { useIsMobile } from "@/components/ui/use-mobile"
import { EditorSidebar } from "./editor-sidebar"
import { EditPanel } from "./edit-panel"
import { ModelsPanel } from "./models-panel"
import { ColorPanel } from "./color-panel"
import { MaterialPanel } from "./material-panel"
import { BackgroundPanel } from "./background-panel"
import { ExportPanel } from "./export-panel"
import { MorePanel } from "./more-panel"
import { AiPanel } from "./ai-panel"
import { MockupCanvas, type MockupExportHandle } from "./mockup-canvas"
import { UploadDesignSheet } from "./upload-design-sheet"
import {
  type EditorSession,
  type Layer,
  getDefaultEditorSession,
  loadEditorSession,
  persistEditorSession,
} from "./editor-session"
import {
  drawPrintDesignToCanvas,
  getFallbackPrintSurfaceDimensions,
  hasRenderableDesign,
} from "./print-surface"
import { Spinner } from "@/components/ui/spinner"

export function MockupEditor() {
  const isMobile = useIsMobile()
  const [session, setSession] = useState<EditorSession>(getDefaultEditorSession)
  const [isSessionReady, setIsSessionReady] = useState(false)
  const hasLoggedStorageErrorRef = useRef(false)
  const exportHandleRef = useRef<MockupExportHandle | null>(null)
  const [isPanelOpen, setIsPanelOpen] = useState(true)
  const [isUploadDesignOpen, setIsUploadDesignOpen] = useState(false)
  const [printDesignCanvas, setPrintDesignCanvas] = useState<HTMLCanvasElement | null>(null)
  const [printPreviewUrl, setPrintPreviewUrl] = useState<string | null>(null)

  useEffect(() => {
    let isCancelled = false

    void loadEditorSession()
      .then((storedSession) => {
        if (isCancelled) return

        setSession(storedSession)
        setIsSessionReady(true)
      })
      .catch((error) => {
        if (isCancelled) return

        if (!hasLoggedStorageErrorRef.current) {
          hasLoggedStorageErrorRef.current = true
          console.warn("Unable to restore mockup editor session.", error)
        }

        setIsSessionReady(true)
      })

    return () => {
      isCancelled = true
    }
  }, [])

  useEffect(() => {
    if (!isSessionReady) return

    void persistEditorSession(session)
      .then(() => {
        hasLoggedStorageErrorRef.current = false
      })
      .catch((error) => {
        if (hasLoggedStorageErrorRef.current) return
        hasLoggedStorageErrorRef.current = true
        console.warn("Unable to persist mockup editor session.", error)
      })
  }, [isSessionReady, session])

  const updateSession = (updater: (prev: EditorSession) => EditorSession) => {
    setSession((prev) => updater(prev))
  }

  const updateLayerSession = (nextLayer: Layer) => {
    updateSession((prev) => ({
      ...prev,
      layers: [...prev.layers, nextLayer],
    }))
  }

  const handleRotationChange = (rotation: number) => {
    updateSession((prev) => ({
      ...prev,
      rotation,
    }))
  }

  const handleZoomChange = (zoom: number) => {
    updateSession((prev) => ({
      ...prev,
      zoom,
    }))
  }

  const handleResetView = () => {
    updateSession((prev) => ({
      ...prev,
      rotation: 0,
      zoom: 1,
    }))
  }

  const {
    activeTab,
    layers,
    selectedModelPath,
    productColor,
    selectedMaterial,
    selectedBackground,
    customBackgroundColor,
    customGradientStart,
    customGradientEnd,
    customGradientAngle,
    customGradientType,
    backgroundImage,
    backgroundImageFit,
    labelImage,
    rotation,
    zoom,
  } = session

  const printSurfaceDimensions = useMemo(
    () => getFallbackPrintSurfaceDimensions(selectedModelPath),
    [selectedModelPath]
  )

  useEffect(() => {
    if (typeof document === "undefined") return
    setPrintDesignCanvas((current) => current ?? document.createElement("canvas"))
  }, [])

  useEffect(() => {
    if (!printDesignCanvas) return

    if (!hasRenderableDesign(layers)) {
      const context = printDesignCanvas.getContext("2d")
      context?.clearRect(0, 0, printDesignCanvas.width, printDesignCanvas.height)
      setPrintPreviewUrl(null)
      return
    }

    let cancelled = false

    void drawPrintDesignToCanvas(printDesignCanvas, layers, printSurfaceDimensions, {
      baseColor: productColor ?? "#FFFFFF",
    })
      .then(() => {
        if (cancelled) return
        setPrintPreviewUrl(printDesignCanvas.toDataURL("image/png"))
      })
      .catch((error) => {
        if (cancelled) return
        console.warn("Unable to render print design preview.", error)
      })

    return () => {
      cancelled = true
    }
  }, [layers, printDesignCanvas, printSurfaceDimensions, productColor])

  if (!isSessionReady) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <div className="flex items-center gap-3 rounded-full border border-border bg-card/95 px-4 py-2 text-sm text-muted-foreground shadow-sm backdrop-blur">
          <Spinner className="size-4" />
          Restoring your workspace
        </div>
      </div>
    )
  }

  const handleUpload = (file: File) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const result = e.target?.result as string
      const imageLayerCount = layers.filter((layer) => layer.type === "image").length
      const offset = Math.min(imageLayerCount * 0.04, 0.14)
      const newLayer: Layer = {
        height: 0.72,
        id: `layer-${Date.now()}`,
        type: "image",
        name: file.name,
        preview: result,
        width: 0.72,
        x: 0.14 + offset,
        y: 0.14 + offset,
      }
      updateSession((prev) => ({
        ...prev,
        labelImage: result,
        layers: [...prev.layers, newLayer],
      }))
    }
    reader.readAsDataURL(file)
  }

  const handleAddText = () => {
    const textLayerCount = layers.filter((layer) => layer.type === "text").length
    const newLayer: Layer = {
      color: "#0F172A",
      fontSize: 0.085,
      id: `layer-${Date.now()}`,
      type: "text",
      name: "Text Layer",
      text: `Your text ${textLayerCount + 1}`,
      height: 0.14,
      width: 0.62,
      x: 0.19,
      y: 0.16 + Math.min(textLayerCount * 0.13, 0.46),
    }
    updateLayerSession(newLayer)
  }

  const handleClearAll = () => {
    updateSession((prev) => ({
      ...prev,
      layers: [],
      labelImage: null,
    }))
  }

  const renderPanel = () => {
    switch (activeTab) {
      case "edit":
        return (
          <EditPanel
            layers={layers}
            onUpload={handleUpload}
            onOpenUploadDesign={() => setIsUploadDesignOpen(true)}
            onAddText={handleAddText}
            onClearAll={handleClearAll}
          />
        )
      case "models":
        return (
          <ModelsPanel
            selectedModelPath={selectedModelPath}
            onSelectModel={(path) =>
              updateSession((prev) => ({
                ...prev,
                selectedModelPath: path,
                rotation: 0,
                zoom: 1,
              }))
            }
          />
        )
      case "color":
        return (
          <ColorPanel
            selectedColor={productColor}
            onColorChange={(color) =>
              updateSession((prev) => ({
                ...prev,
                productColor: color,
              }))
            }
          />
        )
      case "material":
        return (
          <MaterialPanel
            selectedMaterial={selectedMaterial}
            onMaterialChange={(material) =>
              updateSession((prev) => ({
                ...prev,
                selectedMaterial: material,
              }))
            }
          />
        )
      case "background":
        return (
          <BackgroundPanel
            selectedBackground={selectedBackground}
            customBackgroundColor={customBackgroundColor}
            customGradientStart={customGradientStart}
            customGradientEnd={customGradientEnd}
            customGradientAngle={customGradientAngle}
            customGradientType={customGradientType}
            backgroundImage={backgroundImage}
            backgroundImageFit={backgroundImageFit}
            onBackgroundChange={(background) =>
              updateSession((prev) => ({
                ...prev,
                selectedBackground: background,
                backgroundImage: null,
              }))
            }
            onCustomBackgroundColorChange={(color) =>
              updateSession((prev) => ({
                ...prev,
                customBackgroundColor: color,
                selectedBackground: "custom",
                backgroundImage: null,
              }))
            }
            onCustomGradientChange={(start, end) =>
              updateSession((prev) => ({
                ...prev,
                customGradientStart: start,
                customGradientEnd: end,
                selectedBackground: "custom-gradient",
                backgroundImage: null,
              }))
            }
            onCustomGradientAngleChange={(angle) =>
              updateSession((prev) => ({
                ...prev,
                customGradientAngle: angle,
                selectedBackground: "custom-gradient",
                backgroundImage: null,
              }))
            }
            onCustomGradientTypeChange={(gradientType) =>
              updateSession((prev) => ({
                ...prev,
                customGradientType: gradientType,
                selectedBackground: "custom-gradient",
                backgroundImage: null,
              }))
            }
            onBackgroundImageChange={(image) =>
              updateSession((prev) => ({
                ...prev,
                backgroundImage: image,
              }))
            }
            onBackgroundImageFitChange={(fit) =>
              updateSession((prev) => ({
                ...prev,
                backgroundImageFit: fit,
              }))
            }
          />
        )
      case "export":
        return (
          <ExportPanel
            exportRef={exportHandleRef}
            selectedBackground={selectedBackground}
            customBackgroundColor={customBackgroundColor}
            customGradientStart={customGradientStart}
            customGradientEnd={customGradientEnd}
            customGradientAngle={customGradientAngle}
            customGradientType={customGradientType}
            backgroundImage={backgroundImage}
            backgroundImageFit={backgroundImageFit}
          />
        )
      case "more":
        return <MorePanel />
      case "ai":
        return <AiPanel />
      default:
        return (
          <EditPanel
            layers={layers}
            onUpload={handleUpload}
            onOpenUploadDesign={() => setIsUploadDesignOpen(true)}
            onAddText={handleAddText}
            onClearAll={handleClearAll}
          />
        )
    }
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-background">
      <MockupCanvas
        labelImage={labelImage}
        modelPath={selectedModelPath}
        printTextureCanvas={printPreviewUrl ? printDesignCanvas : null}
        printTextureVersion={printPreviewUrl}
        productColor={productColor}
        selectedMaterial={selectedMaterial}
        selectedBackground={selectedBackground}
        customBackgroundColor={customBackgroundColor}
        customGradientStart={customGradientStart}
        customGradientEnd={customGradientEnd}
        customGradientAngle={customGradientAngle}
        customGradientType={customGradientType}
        backgroundImage={backgroundImage}
        backgroundImageFit={backgroundImageFit}
        rotation={rotation}
        zoom={zoom}
        onRotationChange={handleRotationChange}
        onZoomChange={handleZoomChange}
        onResetView={handleResetView}
        exportRef={exportHandleRef}
      />

      <UploadDesignSheet
        open={isUploadDesignOpen}
        onOpenChange={setIsUploadDesignOpen}
        layers={layers}
        printPreviewUrl={printPreviewUrl}
        printSurfaceDimensions={printSurfaceDimensions}
        selectedModelPath={selectedModelPath}
        printTextureCanvas={printPreviewUrl ? printDesignCanvas : null}
        printTextureVersion={printPreviewUrl}
        productColor={productColor}
        selectedMaterial={selectedMaterial}
        onLayersChange={(nextLayers) =>
          updateSession((prev) => ({
            ...prev,
            labelImage: nextLayers.find((layer) => layer.type === "image" && layer.preview)?.preview ?? null,
            layers: nextLayers,
          }))
        }
        onUpload={handleUpload}
        onAddText={handleAddText}
      />

      {isMobile ? (
        <div className="pointer-events-none absolute left-4 top-4 z-20 w-[calc(100vw-2rem)] max-w-[28rem]">
          <div className="pointer-events-auto flex flex-col gap-2.5">
            <EditorSidebar
              activeTab={activeTab}
              onTabChange={(tab) => {
                updateSession((prev) => ({ ...prev, activeTab: tab }))
                setIsPanelOpen(true)
              }}
            />
            <div className="relative flex items-start">
              {isPanelOpen ? (
                <>
                  {renderPanel()}
                  <button
                    type="button"
                    onClick={() => setIsPanelOpen(false)}
                    className="absolute -right-4 top-4 z-30 flex size-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-[0_10px_30px_rgba(15,23,42,0.12)] transition hover:-translate-y-0.5 hover:bg-slate-50 hover:text-slate-900"
                    aria-label="Collapse panel"
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsPanelOpen(true)}
                  className="flex h-11 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 shadow-[0_18px_48px_rgba(15,23,42,0.12)] transition hover:bg-slate-50 hover:text-slate-950"
                  aria-label="Expand panel"
                >
                  <ChevronRight className="size-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="pointer-events-none absolute left-6 top-1/2 z-20 -translate-y-1/2">
          <div className="pointer-events-auto flex items-start gap-3">
            <EditorSidebar
              activeTab={activeTab}
              onTabChange={(tab) => {
                updateSession((prev) => ({ ...prev, activeTab: tab }))
                setIsPanelOpen(true)
              }}
            />
            <div className="relative flex items-start">
              {isPanelOpen ? (
                <>
                  {renderPanel()}
                  <button
                    type="button"
                    onClick={() => setIsPanelOpen(false)}
                    className="absolute -right-4 top-4 z-30 flex size-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-[0_10px_30px_rgba(15,23,42,0.12)] transition hover:-translate-y-0.5 hover:bg-slate-50 hover:text-slate-900"
                    aria-label="Collapse panel"
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsPanelOpen(true)}
                  className="mt-2 flex size-10 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-600 shadow-[0_18px_48px_rgba(15,23,42,0.12)] transition hover:bg-slate-50 hover:text-slate-950"
                  aria-label="Expand panel"
                >
                  <ChevronRight className="size-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
