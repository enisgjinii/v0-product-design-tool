"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import { ChevronLeft, ChevronRight, X } from "lucide-react"
import { AnimatePresence, LazyMotion, MotionConfig, domAnimation, m, useReducedMotion } from "motion/react"
import { useIsMobile } from "@/components/ui/use-mobile"
import { EditorSidebar } from "./editor-sidebar"
import { EditPanel } from "./edit-panel"
import { ModelsPanel } from "./models-panel"
import { ColorPanel } from "./color-panel"
import { BackgroundPanel } from "./background-panel"
import { ExportPanel } from "./export-panel"
import { MorePanel } from "./more-panel"

import { MockupCanvas, type MockupExportHandle } from "./mockup-canvas"
import { CanvasErrorBoundary } from "./canvas-error-boundary"
import { UploadDesignSheet } from "./upload-design-sheet"
import { PricingFab } from "./pricing-fab"
import { compressImageFile } from "@/lib/compress-image"
import {
  type EditorSession,
  type Layer,
  getDefaultEditorSession,
  loadEditorSession,
  persistEditorSession,
  persistEditorSessionSync,
} from "./editor-session"
import {
  drawPrintDesignToCanvas,
  getFallbackPrintSurfaceDimensions,
  type PrintSurfaceInfo,
  type PrintSurfaceDimensions,
} from "./print-surface"
import {
  fadeVariants,
  fadeUpVariants,
  reducedMotionTransition,
  responsiveMotionTransition,
  scaleFadeVariants,
  slideLeftVariants,
  slideUpVariants,
} from "@/lib/motion"
import { MODEL_OPTIONS } from "./models-catalog"

type ManifestModel = {
  category?: string
  id?: string
  name?: string
  path: string
}

let manifestModelsPromise: Promise<ManifestModel[]> | null = null

function getColorForModel(session: EditorSession, modelPath: string) {
  return session.productColorsByModel[modelPath] ?? null
}

const MODEL_COLOR_TOKENS = [
  "black",
  "white",
  "clear",
  "green",
  "blue",
  "red",
  "pink",
  "purple",
  "gray",
  "grey",
  "gold",
  "golden",
  "amber",
  "smoke",
  "matte",
] as const

function normalizeModelSearchText(value: string | null | undefined) {
  if (!value) return ""

  return value
    .toLowerCase()
    .replace(/%20/g, " ")
    .replace(/[_/]+/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function getKeywordBonus(searchText: string, modelText: string) {
  let score = 0

  const keywords = [
    ["pop top", 24],
    ["poptop", 24],
    ["tube", 12],
    ["pre roll", 12],
    ["preroll", 12],
    ["dram", 10],
    ["jar", 10],
    ["aviator", 10],
    ["bottle", 10],
    ["unicorn", 10],
    ["spiral", 10],
    ["sprial", 10],
    ["container", 10],
    ["cartridge", 10],
    ["dome", 10],
    ["pouch", 10],
    ["mylar", 10],
    ["grinder", 10],
  ] as const

  for (const [keyword, value] of keywords) {
    if (searchText.includes(keyword) && modelText.includes(keyword)) {
      score += value
    }
  }

  return score
}

function scoreModelMatch(searchText: string, model: ManifestModel) {
  if (!searchText) return Number.NEGATIVE_INFINITY

  const modelText = normalizeModelSearchText(`${model.name ?? ""} ${model.category ?? ""} ${model.path ?? ""}`)
  if (!modelText) return Number.NEGATIVE_INFINITY

  let score = 0
  const queryTokens = searchText.split(" ").filter((token) => token.length > 1)

  for (const token of queryTokens) {
    if (modelText.includes(token)) {
      score += token.length > 4 ? 4 : 3
    }
  }

  const mmQuery = searchText.match(/\b(\d{2,4})\s*mm\b/)
  if (mmQuery?.[1]) {
    const size = mmQuery[1]
    if (new RegExp(`\\b${size}\\s*mm\\b`).test(modelText)) score += 80
    else if (new RegExp(`\\b${size}\\b`).test(modelText)) score += 30
  }

  const dramQuery = searchText.match(/\b(\d{1,3})\s*dram\b/)
  if (dramQuery?.[1]) {
    const dramSize = dramQuery[1]
    if (new RegExp(`\\b${dramSize}\\s*dram\\b`).test(modelText)) score += 70
  }

  const colorToken = MODEL_COLOR_TOKENS.find((token) => searchText.includes(token))
  if (colorToken) {
    if (colorToken === "gold" && modelText.includes("golden")) {
      score += 30
    } else if (colorToken === "grey" && modelText.includes("gray")) {
      score += 30
    } else if (modelText.includes(colorToken)) {
      score += 30
    }
  }

  score += getKeywordBonus(searchText, modelText)

  return score
}

async function getManifestModels() {
  if (manifestModelsPromise) {
    return manifestModelsPromise
  }

  try {
    manifestModelsPromise = fetch("/models-manifest.json", { cache: "force-cache" })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { models?: ManifestModel[] } | null) =>
        Array.isArray(payload?.models)
          ? payload.models.filter((model): model is ManifestModel => typeof model.path === "string")
          : []
      )
      .catch(() => [])

    return await manifestModelsPromise
  } catch {
    return []
  }
}

function getModelSearchTextFromUrlParams() {
  if (typeof window === "undefined") return ""
  const params = new URLSearchParams(window.location.search)
  const preferredKeys = ["product", "title", "sku", "name", "handle", "variant", "model", "type", "category"]
  const preferredValues = preferredKeys.map((key) => params.get(key)).filter(Boolean)
  const fallbackValues = Array.from(params.values()).filter(Boolean)
  const queryParts = (preferredValues.length ? preferredValues : fallbackValues)
    .map((value) => {
      if (!value) return ""
      try {
        return decodeURIComponent(value)
      } catch {
        return value
      }
    })
    .filter(Boolean)

  return normalizeModelSearchText(queryParts.join(" "))
}

function resolveModelPathFromModels(searchText: string, models: ManifestModel[]) {
  if (!searchText || !models.length) return null

  let bestPath: string | null = null
  let bestScore = Number.NEGATIVE_INFINITY

  for (const model of models) {
    const score = scoreModelMatch(searchText, model)
    if (score > bestScore) {
      bestScore = score
      bestPath = model.path
    }
  }

  return bestScore > 0 ? bestPath : null
}

function resolveModelPathFromCatalog() {
  const searchText = getModelSearchTextFromUrlParams()
  if (!searchText) return null

  return resolveModelPathFromModels(searchText, MODEL_OPTIONS)
}

async function resolveModelPathFromUrlParams() {
  const searchText = getModelSearchTextFromUrlParams()
  if (!searchText) return null

  const catalogMatch = resolveModelPathFromModels(searchText, MODEL_OPTIONS)
  if (catalogMatch) return catalogMatch

  const models = await getManifestModels()
  return resolveModelPathFromModels(searchText, models)
}

export function MockupEditor() {
  const isMobile = useIsMobile()
  const shouldReduceMotion = useReducedMotion()
  const initialUrlModelPathRef = useRef<string | null>(resolveModelPathFromCatalog())
  const [session, setSession] = useState<EditorSession>(() => {
    const defaults = getDefaultEditorSession()
    const initialUrlModelPath = initialUrlModelPathRef.current

    if (!initialUrlModelPath) {
      return defaults
    }

    return {
      ...defaults,
      productColor: getColorForModel(defaults, initialUrlModelPath),
      selectedModelPath: initialUrlModelPath,
    }
  })
  const [hasRestoredSession, setHasRestoredSession] = useState(false)
  const [isFinishSummaryOpen, setIsFinishSummaryOpen] = useState(false)
  const hasLoggedStorageErrorRef = useRef(false)
  const exportHandleRef = useRef<MockupExportHandle | null>(null)
  const [animationResetVersion, setAnimationResetVersion] = useState(0)
  const [previewAnimationId, setPreviewAnimationId] = useState<string | null>(null)
  const [isPanelOpen, setIsPanelOpen] = useState(true)
  const [isUploadDesignOpen, setIsUploadDesignOpen] = useState(false)
  const [mainPrintDesignCanvas, setMainPrintDesignCanvas] = useState<HTMLCanvasElement | null>(null)
  const [capPrintDesignCanvas, setCapPrintDesignCanvas] = useState<HTMLCanvasElement | null>(null)
  const [printSurfaceDimensions, setPrintSurfaceDimensions] = useState<PrintSurfaceDimensions>(() =>
    getFallbackPrintSurfaceDimensions(getDefaultEditorSession().selectedModelPath)
  )
  const [capPrintSurfaceDimensions, setCapPrintSurfaceDimensions] = useState<PrintSurfaceDimensions | null>(null)
  const [printPreviewUrl, setPrintPreviewUrl] = useState<string | null>(null)
  const [capPrintPreviewUrl, setCapPrintPreviewUrl] = useState<string | null>(null)
  const [memoryWarning, setMemoryWarning] = useState<string | null>(null)
  const mobileChromeHeight = "clamp(5.25rem, 12svh, 6.25rem)"

  const mobileTabLabels: Record<EditorSession["activeTab"], string> = {
    background: "Background",
    color: "Color",
    edit: "Design",
    export: "Export",
    models: "Models",
    more: "Finish",
  }

  useEffect(() => {
    let isCancelled = false
    const matchedModelPathPromise = initialUrlModelPathRef.current
      ? Promise.resolve(initialUrlModelPathRef.current)
      : resolveModelPathFromUrlParams()

    void Promise.all([loadEditorSession(), matchedModelPathPromise])
      .then(async ([storedSession, matchedModelPath]) => {
        if (isCancelled) return

        setSession(
          matchedModelPath
            ? {
                ...storedSession,
                productColor: getColorForModel(storedSession, matchedModelPath),
                selectedModelPath: matchedModelPath,
                rotation: 0,
                zoom: 1,
              }
            : storedSession
        )
        setHasRestoredSession(true)
      })
      .catch((error) => {
        if (isCancelled) return

        if (!hasLoggedStorageErrorRef.current) {
          hasLoggedStorageErrorRef.current = true
          console.warn("Unable to restore mockup editor session.", error)
        }

        setHasRestoredSession(true)
      })

    return () => {
      isCancelled = true
    }
  }, [])

  useEffect(() => {
    if (!hasRestoredSession) return

    void persistEditorSession(session)
      .then(() => {
        hasLoggedStorageErrorRef.current = false
      })
      .catch((error) => {
        if (hasLoggedStorageErrorRef.current) return
        hasLoggedStorageErrorRef.current = true
        console.warn("Unable to persist mockup editor session.", error)
      })
  }, [hasRestoredSession, session])

  // Safety-net auto-save every 30 seconds (B4-03: crash recovery)
  const sessionRef = useRef(session)
  sessionRef.current = session
  useEffect(() => {
    if (!hasRestoredSession) return
    const id = setInterval(() => {
      void persistEditorSession(sessionRef.current).catch(() => {})
    }, 30_000)
    return () => clearInterval(id)
  }, [hasRestoredSession])

  useEffect(() => {
    if (!hasRestoredSession || typeof window === "undefined") return

    const persistNow = () => {
      persistEditorSessionSync(sessionRef.current)
      void persistEditorSession(sessionRef.current).catch(() => {})
    }

    window.addEventListener("pagehide", persistNow)
    window.addEventListener("beforeunload", persistNow)
    return () => {
      window.removeEventListener("pagehide", persistNow)
      window.removeEventListener("beforeunload", persistNow)
    }
  }, [hasRestoredSession])

  useEffect(() => {
    if (typeof window === "undefined") return

    const performanceWithMemory = window.performance as Performance & {
      memory?: {
        jsHeapSizeLimit?: number
        totalJSHeapSize?: number
        usedJSHeapSize?: number
      }
    }

    const checkMemory = () => {
      const usedHeap = performanceWithMemory.memory?.usedJSHeapSize
      if (!usedHeap) {
        setMemoryWarning(null)
        return
      }

      const usedMb = usedHeap / (1024 * 1024)
      if (usedMb > 500) {
        setMemoryWarning(`High browser memory usage detected (${Math.round(usedMb)} MB). Save your design before continuing.`)
        return
      }

      setMemoryWarning(null)
    }

    checkMemory()
    const intervalId = window.setInterval(checkMemory, 15_000)
    return () => window.clearInterval(intervalId)
  }, [])

  const updateSession = useCallback((updater: (prev: EditorSession) => EditorSession) => {
    setSession((prev) => updater(prev))
  }, [])

  const handleRotationChange = useCallback((rotation: number) => {
    setSession((prev) => ({
      ...prev,
      rotation,
    }))
  }, [])

  const handleZoomChange = useCallback((zoom: number) => {
    setSession((prev) => ({
      ...prev,
      zoom,
    }))
  }, [])

  const handleResetView = useCallback(() => {
    setSession((prev) => ({
      ...prev,
      rotation: 0,
      zoom: 1,
    }))
  }, [])

  const {
    activeTab,
    layers,
    selectedModelPath,
    productColor,
    selectedMaterial,
    labelFinishes,
    extraFinishes,
    stickerMaterials,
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

  useEffect(() => {
    setPrintSurfaceDimensions(getFallbackPrintSurfaceDimensions(selectedModelPath))
    setCapPrintSurfaceDimensions(null)
  }, [selectedModelPath])

  useEffect(() => {
    if (typeof document === "undefined") return
    setMainPrintDesignCanvas((current) => current ?? document.createElement("canvas"))
    setCapPrintDesignCanvas((current) => current ?? document.createElement("canvas"))
  }, [])

  useEffect(() => {
    if (!mainPrintDesignCanvas) return

    let cancelled = false
    const isDomeJarModel = selectedModelPath.toLowerCase().includes("/models/dome-jars/")
    const isUnicornBottleReducerModel = (() => {
      try {
        return decodeURIComponent(selectedModelPath).toLowerCase().includes("/models/unicorn bottle reducer/")
      } catch {
        return selectedModelPath.toLowerCase().includes("/models/unicorn bottle reducer/")
      }
    })()
    const isUnicornBottleModel = (() => {
      try {
        return decodeURIComponent(selectedModelPath).toLowerCase().includes("/models/unicorn bottles/")
      } catch {
        return selectedModelPath.toLowerCase().includes("/models/unicorn bottles/")
      }
    })()
    const isTopTube98mmModel = (() => {
      try {
        return decodeURIComponent(selectedModelPath).toLowerCase().includes("/models/pop-top tubes/top tube 98mm-")
      } catch {
        return selectedModelPath.toLowerCase().includes("/models/pop-top tubes/top tube 98mm-")
      }
    })()
    void drawPrintDesignToCanvas(
      mainPrintDesignCanvas,
      layers.filter((layer) => layer.surface !== "cap"),
      printSurfaceDimensions,
      {
        baseColor: productColor ?? "#FFFFFF",
        debugCenterDot: false,
        mirrorDesignX: isDomeJarModel,
        repeatAcrossWrap: isDomeJarModel || isUnicornBottleReducerModel || isUnicornBottleModel,
        strongWatermark: isTopTube98mmModel || isUnicornBottleReducerModel || isUnicornBottleModel,
      }
    )
      .then(() => {
        if (cancelled) return
        setPrintPreviewUrl(mainPrintDesignCanvas.toDataURL("image/png"))
      })
      .catch((error) => {
        if (cancelled) return
        console.warn("Unable to render print design preview.", error)
      })

    return () => {
      cancelled = true
    }
  }, [layers, mainPrintDesignCanvas, printSurfaceDimensions, productColor, selectedModelPath])

  useEffect(() => {
    if (!capPrintDesignCanvas || !capPrintSurfaceDimensions) {
      setCapPrintPreviewUrl(null)
      return
    }

    let cancelled = false

    void drawPrintDesignToCanvas(
      capPrintDesignCanvas,
      layers.filter((layer) => layer.surface === "cap"),
      capPrintSurfaceDimensions,
      {
        baseColor: productColor ?? "#FFFFFF",
      }
    )
      .then(() => {
        if (cancelled) return
        setCapPrintPreviewUrl(capPrintDesignCanvas.toDataURL("image/png"))
      })
      .catch((error) => {
        if (cancelled) return
        console.warn("Unable to render cap print design preview.", error)
      })

    return () => {
      cancelled = true
    }
  }, [capPrintDesignCanvas, capPrintSurfaceDimensions, layers, productColor])

  const handlePrintSurfaceInfoChange = useCallback((info: PrintSurfaceInfo) => {
    setPrintSurfaceDimensions(info.dimensions)
    setCapPrintSurfaceDimensions(info.capSurface?.dimensions ?? null)
  }, [])

  const handleOpenUploadDesign = useCallback(() => setIsUploadDesignOpen(true), [])

  const handleUpload = useCallback((file: File) => {
    compressImageFile(file).then((result) => {
      const width = 0.72
      const height = 0.72
      const newLayer: Layer = {
        height,
        id: `layer-${Date.now()}`,
        type: "image",
        name: file.name,
        preview: result,
        surface: "main",
        width,
        x: (1 - width) / 2,
        y: (1 - height) / 2,
      }
      setSession((prev) => ({
        ...prev,
        labelImage: result,
        layers: [...prev.layers, newLayer],
      }))
    })
  }, [])

  const handleAddText = useCallback(() => {
    const width = 0.62
    const height = 0.14
    const newLayer: Layer = {
      color: "#0F172A",
      fontSize: 0.085,
      id: `layer-${Date.now()}`,
      type: "text",
      name: "Text Layer",
      surface: "main",
      text: "Your text",
      height,
      width,
      x: (1 - width) / 2,
      y: (1 - height) / 2,
    }
    setSession((prev) => ({
      ...prev,
      layers: [...prev.layers, newLayer],
    }))
  }, [])



  const handleClearAll = useCallback(() => {
    exportHandleRef.current?.stopAnimation({ recordHistory: false })
    setAnimationResetVersion((version) => version + 1)
    setPreviewAnimationId(null)
    setSession((prev) => ({
      ...prev,
      layers: [],
      labelImage: null,
      rotation: 0,
      zoom: 1,
    }))
  }, [])

  const handleDeleteLayer = useCallback((layerId: string) => {
    setSession((prev) => ({
      ...prev,
      layers: prev.layers.filter((l) => l.id !== layerId),
    }))
  }, [])

  const handleSelectModel = useCallback((path: string) => {
    setSession((prev) => ({
      ...prev,
      productColor: getColorForModel(prev, path),
      selectedModelPath: path,
      rotation: 0,
      zoom: 1,
    }))
  }, [])

  const handleColorChange = useCallback((color: string | null) => {
    setSession((prev) => {
      const nextProductColorsByModel = { ...prev.productColorsByModel }
      if (color) {
        nextProductColorsByModel[prev.selectedModelPath] = color
      } else {
        delete nextProductColorsByModel[prev.selectedModelPath]
      }
      return {
        ...prev,
        productColor: color,
        productColorsByModel: nextProductColorsByModel,
      }
    })
  }, [])

  const handleBackgroundChange = useCallback((background: string) => {
    setSession((prev) => ({
      ...prev,
      selectedBackground: background,
      backgroundImage: null,
    }))
  }, [])

  const handleCustomBackgroundColorChange = useCallback((color: string) => {
    setSession((prev) => ({
      ...prev,
      customBackgroundColor: color,
      selectedBackground: "custom",
      backgroundImage: null,
    }))
  }, [])

  const handleCustomGradientChange = useCallback((start: string, end: string) => {
    setSession((prev) => ({
      ...prev,
      customGradientStart: start,
      customGradientEnd: end,
      selectedBackground: "custom-gradient",
      backgroundImage: null,
    }))
  }, [])

  const handleCustomGradientAngleChange = useCallback((angle: number) => {
    setSession((prev) => ({
      ...prev,
      customGradientAngle: angle,
      selectedBackground: "custom-gradient",
      backgroundImage: null,
    }))
  }, [])

  const handleCustomGradientTypeChange = useCallback((gradientType: "linear" | "radial") => {
    setSession((prev) => ({
      ...prev,
      customGradientType: gradientType,
      selectedBackground: "custom-gradient",
      backgroundImage: null,
    }))
  }, [])

  const handleBackgroundImageChange = useCallback((image: string | null) => {
    setSession((prev) => ({
      ...prev,
      backgroundImage: image,
    }))
  }, [])

  const handleBackgroundImageFitChange = useCallback((fit: "cover" | "contain") => {
    setSession((prev) => ({
      ...prev,
      backgroundImageFit: fit,
    }))
  }, [])

  const handleLabelFinishesChange = useCallback((finishes: string[]) => {
    setSession((prev) => ({
      ...prev,
      labelFinishes: finishes,
    }))
  }, [])

  const handleExtraFinishesChange = useCallback((finishes: string[]) => {
    setSession((prev) => ({
      ...prev,
      extraFinishes: finishes,
    }))
  }, [])

  const handleStickerMaterialsChange = useCallback((materials: string[]) => {
    setSession((prev) => ({
      ...prev,
      stickerMaterials: materials,
    }))
  }, [])

  const renderPanel = () => {
    switch (activeTab) {
      case "edit":
        return (
          <EditPanel
            layers={layers}
            onUpload={handleUpload}
            onOpenUploadDesign={handleOpenUploadDesign}
            onAddText={handleAddText}
            onClearAll={handleClearAll}
            onDeleteLayer={handleDeleteLayer}
            printSurfaceDimensions={printSurfaceDimensions}
          />
        )
      case "models":
        return (
          <ModelsPanel
            selectedModelPath={selectedModelPath}
            onSelectModel={handleSelectModel}
          />
        )
      case "color":
        return (
          <ColorPanel
            selectedColor={productColor}
            onColorChange={handleColorChange}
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
            onBackgroundChange={handleBackgroundChange}
            onCustomBackgroundColorChange={handleCustomBackgroundColorChange}
            onCustomGradientChange={handleCustomGradientChange}
            onCustomGradientAngleChange={handleCustomGradientAngleChange}
            onCustomGradientTypeChange={handleCustomGradientTypeChange}
            onBackgroundImageChange={handleBackgroundImageChange}
            onBackgroundImageFitChange={handleBackgroundImageFitChange}
          />
        )
      case "export":
        return (
          <ExportPanel
            exportRef={exportHandleRef}
            animationResetVersion={animationResetVersion}
            previewAnimationId={previewAnimationId}
            selectedBackground={selectedBackground}
            customBackgroundColor={customBackgroundColor}
            customGradientStart={customGradientStart}
            customGradientEnd={customGradientEnd}
            customGradientAngle={customGradientAngle}
            customGradientType={customGradientType}
            backgroundImage={backgroundImage}
            backgroundImageFit={backgroundImageFit}
            selectedModelPath={selectedModelPath}
            selectedMaterial={selectedMaterial}
            productColor={productColor}
            labelFinishes={labelFinishes}
            extraFinishes={extraFinishes}
            stickerMaterials={stickerMaterials}
          />
        )
      case "more":
        return (
          <MorePanel
            labelFinishes={labelFinishes}
            extraFinishes={extraFinishes}
            stickerMaterials={stickerMaterials}
            summaryOpen={isFinishSummaryOpen}
            onSummaryOpenChange={setIsFinishSummaryOpen}
            onLabelFinishesChange={handleLabelFinishesChange}
            onExtraFinishesChange={handleExtraFinishesChange}
            onStickerMaterialsChange={handleStickerMaterialsChange}
          />
        )
      default:
        return (
          <EditPanel
            layers={layers}
            onUpload={handleUpload}
            onOpenUploadDesign={handleOpenUploadDesign}
            onAddText={handleAddText}
            onClearAll={handleClearAll}
            onDeleteLayer={handleDeleteLayer}
            printSurfaceDimensions={printSurfaceDimensions}
          />
        )
    }
  }

  const handleSidebarTabChange = (tab: EditorSession["activeTab"]) => {
    if (isMobile && activeTab === tab && isPanelOpen) {
      setIsPanelOpen(false)
      return
    }

    updateSession((prev) => ({ ...prev, activeTab: tab }))
    setIsPanelOpen(true)
  }

  return (
    <CanvasErrorBoundary>
      <LazyMotion features={domAnimation}>
        <MotionConfig transition={shouldReduceMotion ? reducedMotionTransition : responsiveMotionTransition}>
          <m.div
            className="relative h-[100svh] min-h-[32rem] w-screen overflow-hidden bg-background md:h-[100dvh] md:min-h-[38rem]"
            initial={shouldReduceMotion ? false : "hidden"}
            animate={shouldReduceMotion ? undefined : "visible"}
            variants={fadeVariants}
            layout
          >
          <CanvasErrorBoundary>
            <MockupCanvas
              labelImage={labelImage}
              modelPath={selectedModelPath}
              printTextureCanvas={mainPrintDesignCanvas}
              printTextureVersion={printPreviewUrl}
              capPrintTextureCanvas={capPrintDesignCanvas}
              capPrintTextureVersion={capPrintPreviewUrl}
              productColor={productColor}
              selectedMaterial={selectedMaterial}
              labelFinishes={labelFinishes}
              extraFinishes={extraFinishes}
              stickerMaterials={stickerMaterials}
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
              onPrintSurfaceInfoChange={handlePrintSurfaceInfoChange}
              onAnimationChange={setPreviewAnimationId}
              exportRef={exportHandleRef}
              isMobile={isMobile}
              isMobilePanelOpen={isMobile ? isPanelOpen : false}
            />
          </CanvasErrorBoundary>

          <AnimatePresence>
            {memoryWarning ? (
              <m.div
                key="memory-warning"
                initial={shouldReduceMotion ? false : "hidden"}
                animate={shouldReduceMotion ? undefined : "visible"}
                exit={shouldReduceMotion ? undefined : "exit"}
                variants={fadeUpVariants}
                className="pointer-events-none absolute left-1/2 top-[calc(env(safe-area-inset-top)+0.75rem)] z-40 w-[min(calc(100vw-1.5rem),42rem)] -translate-x-1/2 rounded-2xl border border-amber-200 bg-amber-50/95 px-4 py-2 text-center text-xs font-medium text-amber-900 shadow-[0_10px_30px_rgba(15,23,42,0.12)] backdrop-blur sm:rounded-full sm:text-sm"
              >
                {memoryWarning}
              </m.div>
            ) : null}
          </AnimatePresence>

          <AnimatePresence>
            {layers.length > 0 && !isMobile ? (
              <m.button
                key="clear-design"
                type="button"
                onClick={handleClearAll}
                initial={shouldReduceMotion ? false : "hidden"}
                animate={shouldReduceMotion ? undefined : "visible"}
                exit={shouldReduceMotion ? undefined : "exit"}
                variants={slideUpVariants}
                whileHover={shouldReduceMotion ? undefined : { y: -2, scale: 1.01 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                className="pointer-events-auto absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-3.5 py-2 text-sm font-medium text-rose-600 shadow-[0_8px_24px_rgba(15,23,42,0.1)] backdrop-blur transition hover:bg-rose-50 hover:text-rose-700"
                aria-label="Clear all design layers"
              >
                <X className="size-3.5" />
                Clear Design
              </m.button>
            ) : null}
          </AnimatePresence>

          <UploadDesignSheet
            open={isUploadDesignOpen}
            onOpenChange={setIsUploadDesignOpen}
            layers={layers}
            printPreviewUrl={printPreviewUrl}
            printSurfaceDimensions={printSurfaceDimensions}
            capPrintPreviewUrl={capPrintPreviewUrl}
            capPrintSurfaceDimensions={capPrintSurfaceDimensions}
            selectedModelPath={selectedModelPath}
            printTextureCanvas={mainPrintDesignCanvas}
            printTextureVersion={printPreviewUrl}
            capPrintTextureCanvas={capPrintDesignCanvas}
            capPrintTextureVersion={capPrintPreviewUrl}
            productColor={productColor}
            selectedMaterial={selectedMaterial}
            labelFinishes={labelFinishes}
            extraFinishes={extraFinishes}
            stickerMaterials={stickerMaterials}
            onLayersChange={(nextLayers) =>
              updateSession((prev) => ({
                ...prev,
                labelImage: nextLayers.find((layer) => layer.type === "image" && layer.preview)?.preview ?? null,
                layers: nextLayers,
              }))
            }
          />

          <PricingFab
            selectedModelPath={selectedModelPath}
            selectedMaterial={selectedMaterial}
            productColor={productColor}
            labelFinishes={labelFinishes}
            extraFinishes={extraFinishes}
            stickerMaterials={stickerMaterials}
            layers={layers}
            printSurfaceDimensions={printSurfaceDimensions}
            capPrintSurfaceDimensions={capPrintSurfaceDimensions}
            printTextureCanvas={mainPrintDesignCanvas}
            capPrintTextureCanvas={capPrintDesignCanvas}
            printPreviewUrl={printPreviewUrl}
            capPrintPreviewUrl={capPrintPreviewUrl}
            mobileCompact={isMobile}
            mobileBottomOffset={
              isMobile
                ? isPanelOpen
                  ? "calc(50svh + 2rem)"
                  : "calc(env(safe-area-inset-bottom) + 8.75rem)"
                : undefined
            }
          />

          {isMobile ? (
            <>
              <AnimatePresence initial={false}>
                {isPanelOpen ? (
                  <m.div
                    key="mobile-panel"
                    initial={shouldReduceMotion ? false : "hidden"}
                    animate={shouldReduceMotion ? undefined : "visible"}
                    exit={shouldReduceMotion ? undefined : "exit"}
                    variants={slideUpVariants}
                    className="pointer-events-none absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.9rem)] z-20 px-2.5 min-[390px]:px-3"
                  >
                    <m.div
                      layout
                      variants={scaleFadeVariants}
                      className="pointer-events-auto mx-auto max-w-[34rem] overflow-hidden rounded-[1.15rem] border border-slate-200 bg-white/98 shadow-[0_18px_48px_rgba(15,23,42,0.16)] backdrop-blur min-[390px]:rounded-[1.3rem]"
                    >
                      <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2.5">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-950">{mobileTabLabels[activeTab]}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsPanelOpen(false)}
                          className="flex size-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:bg-slate-50 hover:text-slate-900"
                          aria-label="Collapse panel"
                        >
                          <ChevronLeft className="size-4" />
                        </button>
                      </div>
                      <div
                        className="[&>*]:h-full [&>*]:w-full [&>*]:max-w-none [&>*]:rounded-none [&>*]:border-0 [&>*]:shadow-none"
                        style={{
                          height: `calc(50dvh - ${mobileChromeHeight} - env(safe-area-inset-bottom))`,
                          maxHeight: "min(28rem, calc(100svh - 13rem))",
                          minHeight: "13rem",
                        }}
                      >
                        <AnimatePresence mode="sync" initial={false}>
                          <m.div
                            key={activeTab}
                            initial={shouldReduceMotion ? false : "hidden"}
                            animate={shouldReduceMotion ? undefined : "visible"}
                            exit={shouldReduceMotion ? undefined : "exit"}
                            variants={fadeUpVariants}
                            className="h-full"
                          >
                            {renderPanel()}
                          </m.div>
                        </AnimatePresence>
                      </div>
                    </m.div>
                  </m.div>
                ) : null}
              </AnimatePresence>

              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
                <div className="pointer-events-auto mx-auto max-w-[32rem]">
                  <AnimatePresence>
                    {!isPanelOpen ? (
                      <m.div
                        key="mobile-open-chip"
                        initial={shouldReduceMotion ? false : "hidden"}
                        animate={shouldReduceMotion ? undefined : "visible"}
                        exit={shouldReduceMotion ? undefined : "exit"}
                        variants={fadeUpVariants}
                        whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                        className="mb-2 flex items-center justify-between rounded-full border border-slate-200/90 bg-white/92 px-3 py-2 shadow-[0_14px_36px_rgba(15,23,42,0.12)] backdrop-blur"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">{mobileTabLabels[activeTab]}</p>
                        </div>
                        <m.button
                          type="button"
                          onClick={() => setIsPanelOpen(true)}
                          whileHover={shouldReduceMotion ? undefined : { y: -1 }}
                          whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                          className="flex h-9 items-center gap-2 rounded-full border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 shadow-sm transition hover:bg-slate-50 hover:text-slate-950"
                          aria-label="Open active panel"
                        >
                          <ChevronRight className="size-4" />
                          Open
                        </m.button>
                      </m.div>
                    ) : null}
                  </AnimatePresence>
                  <EditorSidebar
                    activeTab={activeTab}
                    onTabChange={handleSidebarTabChange}
                  />
                </div>
              </div>
            </>
          ) : (
            <m.div
              className="pointer-events-none absolute left-4 top-1/2 z-20 -translate-y-1/2 xl:left-6"
              initial={shouldReduceMotion ? false : "hidden"}
              animate={shouldReduceMotion ? undefined : "visible"}
              variants={slideLeftVariants}
            >
              <div className="pointer-events-auto flex items-start gap-2.5">
                <EditorSidebar
                  activeTab={activeTab}
                  onTabChange={handleSidebarTabChange}
                />
                <div className="relative flex items-start">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {isPanelOpen ? (
                      <m.div
                        key={`desktop-panel-${activeTab}`}
                        initial={shouldReduceMotion ? false : "hidden"}
                        animate={shouldReduceMotion ? undefined : "visible"}
                        exit={shouldReduceMotion ? undefined : "exit"}
                        variants={slideLeftVariants}
                        className="relative"
                      >
                        {renderPanel()}
                        <m.button
                          type="button"
                          onClick={() => setIsPanelOpen(false)}
                          whileHover={shouldReduceMotion ? undefined : { x: -1, y: -2 }}
                          whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                          className="absolute -right-3 top-3 z-30 flex size-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-[0_8px_24px_rgba(15,23,42,0.12)] transition hover:-translate-y-0.5 hover:bg-slate-50 hover:text-slate-900"
                          aria-label="Collapse panel"
                        >
                          <ChevronLeft className="size-4" />
                        </m.button>
                      </m.div>
                    ) : (
                      <m.button
                        key="desktop-open-panel"
                        type="button"
                        onClick={() => setIsPanelOpen(true)}
                        initial={shouldReduceMotion ? false : "hidden"}
                        animate={shouldReduceMotion ? undefined : "visible"}
                        exit={shouldReduceMotion ? undefined : "exit"}
                        variants={fadeUpVariants}
                        whileHover={shouldReduceMotion ? undefined : { x: 2 }}
                        whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                        className="mt-2 flex size-9 items-center justify-center rounded-[1rem] border border-slate-200 bg-white text-slate-600 shadow-[0_14px_36px_rgba(15,23,42,0.1)] transition hover:bg-slate-50 hover:text-slate-950"
                        aria-label="Expand panel"
                      >
                        <ChevronRight className="size-4" />
                      </m.button>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </m.div>
          )}
          </m.div>
        </MotionConfig>
      </LazyMotion>
    </CanvasErrorBoundary>
  )
}
