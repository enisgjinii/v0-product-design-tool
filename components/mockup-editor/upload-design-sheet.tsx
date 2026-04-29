"use client"

import { useEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { compressImageFile } from "@/lib/compress-image"
import {
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Maximize2,
  Minimize2,
  Trash2,
  Type,
  Upload,
  X,
} from "lucide-react"
import * as THREE from "three"
import { OrbitControls as ThreeOrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js"
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js"
import { Button } from "@/components/ui/button"
import { KonvaPrintEditor } from "./konva-print-editor"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { type Layer } from "./editor-session"
import { MODEL_OPTIONS } from "./models-catalog"
import { useIsMobile } from "@/components/ui/use-mobile"
import {
  applyCapPrintTexture,
  applyPrintTexture,
  getPrintSurfaceInfo,
  type PrintSurfaceDimensions,
  type PrintSurfaceInfo,
} from "./print-surface"
import { type LayerSurface } from "./editor-session"
import { applyMaterialOverrides } from "./material-effects"
import { createStudioEnvironment } from "./studio-environment"

type UploadDesignTab = "uploads" | "text"

interface UploadDesignSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  layers: Layer[]
  printPreviewUrl: string | null
  printSurfaceDimensions: PrintSurfaceDimensions
  capPrintPreviewUrl: string | null
  capPrintSurfaceDimensions: PrintSurfaceDimensions | null
  selectedModelPath: string
  productColor: string | null
  selectedMaterial: string
  labelFinishes: string[]
  extraFinishes: string[]
  stickerMaterials: string[]
  printTextureCanvas: HTMLCanvasElement | null
  printTextureVersion: string | null
  capPrintTextureCanvas: HTMLCanvasElement | null
  capPrintTextureVersion: string | null
  onLayersChange: (layers: Layer[]) => void
}

type PipPreviewLayout = {
  cameraPosition: THREE.Vector3
  modelPosition: THREE.Vector3
  modelScale: number
  receiverSize: number
  target: THREE.Vector3
}

const dracoLoader = new DRACOLoader()
dracoLoader.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.6/")
dracoLoader.preload()

const pipModelLoader = new GLTFLoader()
pipModelLoader.setDRACOLoader(dracoLoader)

const NAV_ITEMS: Array<{
  id: UploadDesignTab
  label: string
  icon: ComponentType<{ className?: string }>
}> = [
  { id: "uploads", label: "Uploads", icon: Upload },
  { id: "text", label: "Text", icon: Type },
]

function getCompactName(name: string, maxChars = 18) {
  if (name.length <= maxChars) return name
  return `${name.slice(0, maxChars)}...`
}

function getArtboardWatermarkStyle(): CSSProperties {
  return {
    backgroundImage: "url('/PackTHC Logo - DARK.png')",
    backgroundPosition: "0 0",
    backgroundRepeat: "repeat",
    backgroundSize: "132px auto",
    opacity: 0.05,
  }
}

function cloneMeshMaterials(root: THREE.Object3D) {
  root.traverse((child: THREE.Object3D) => {
    if (!(child instanceof THREE.Mesh)) return

    if (Array.isArray(child.material)) {
      child.material = child.material.map((material: THREE.Material) => material.clone())
      return
    }

    if (child.material) {
      child.material = child.material.clone()
    }
  })
}

function computePreviewLayout(object: THREE.Object3D): PipPreviewLayout {
  object.updateWorldMatrix(true, true)

  const box = new THREE.Box3().setFromObject(object)
  const size = box.getSize(new THREE.Vector3())
  const center = box.getCenter(new THREE.Vector3())
  const maxDimension = Math.max(size.x, size.y, size.z) || 1
  const modelScale = 1.7 / maxDimension
  const modelHeight = Math.max(0.5, size.y * modelScale)
  const modelRadius = Math.max(0.45, size.length() * 0.45 * modelScale)
  const distance = Math.max(modelRadius * 2.6, 2.45)
  const azimuth = (26 * Math.PI) / 180
  const target = new THREE.Vector3(0, Math.max(0.22, modelHeight * 0.48), 0)

  return {
    cameraPosition: new THREE.Vector3(
      Math.sin(azimuth) * distance,
      Math.max(modelHeight * 0.72, distance * 0.4),
      Math.cos(azimuth) * distance
    ),
    modelPosition: new THREE.Vector3(
      -center.x * modelScale,
      -box.min.y * modelScale + 0.001,
      -center.z * modelScale
    ),
    modelScale,
    receiverSize: Math.max(2.7, Math.max(size.x, size.z) * modelScale * 2.8),
    target,
  }
}

function disposeModel(root: THREE.Object3D | null) {
  if (!root) return

  root.traverse((child: THREE.Object3D) => {
    if (!(child instanceof THREE.Mesh)) return
    child.geometry?.dispose()

    if (Array.isArray(child.material)) {
      child.material.forEach((material: THREE.Material) => material.dispose())
    } else {
      child.material?.dispose()
    }
  })
}

function PipScene({
  environment,
  layout,
  model,
}: {
  environment: THREE.Texture | null
  layout: PipPreviewLayout | null
  model: THREE.Object3D | null
}) {
  const groupRef = useRef<THREE.Group | null>(null)
  const controlsRef = useRef<ThreeOrbitControls | null>(null)
  const { camera, gl } = useThree()

  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera) || !layout) return

    camera.fov = 38
    camera.near = 0.01
    camera.far = 100
    camera.position.copy(layout.cameraPosition)
    camera.lookAt(layout.target)
    camera.updateProjectionMatrix()
  }, [camera, layout])

  useEffect(() => {
    const controls = new ThreeOrbitControls(camera, gl.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.enablePan = false
    controls.minPolarAngle = 0.35
    controls.maxPolarAngle = 1.45
    controls.rotateSpeed = 0.72
    controls.zoomSpeed = 0.85
    controlsRef.current = controls

    return () => {
      controls.dispose()
      controlsRef.current = null
    }
  }, [camera, gl.domElement])

  useEffect(() => {
    const controls = controlsRef.current
    if (!controls || !layout) return

    controls.target.copy(layout.target)
    controls.minDistance = 1.2
    controls.maxDistance = Math.max(layout.cameraPosition.length() * 1.4, 4.4)
    controls.update()
  }, [layout])

  useFrame(() => {
    controlsRef.current?.update()
  })

  return (
    <>
      {environment ? <primitive attach="environment" object={environment} /> : null}
      <ambientLight intensity={0.58} />
      <hemisphereLight args={["#ffffff", "#eef2f7", 1.1]} />
      <directionalLight
        castShadow
        intensity={1.5}
        position={[3.4, 5.2, 3]}
        shadow-mapSize-height={1024}
        shadow-mapSize-width={1024}
      />
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} visible={!!layout}>
        <planeGeometry args={[layout?.receiverSize ?? 1, layout?.receiverSize ?? 1]} />
        <shadowMaterial opacity={0.16} transparent />
      </mesh>
      <group ref={groupRef}>
        {model && layout ? (
          <primitive
            object={model}
            position={layout.modelPosition.toArray()}
            scale={layout.modelScale}
          />
        ) : null}
      </group>
    </>
  )
}

function ModelPipPreview({
  modelPath,
  onSurfaceInfoChange,
  printTextureCanvas,
  printTextureVersion,
  capPrintTextureCanvas,
  capPrintTextureVersion,
  productColor,
  selectedMaterial,
  labelFinishes,
  extraFinishes,
  stickerMaterials,
}: {
  modelPath: string
  onSurfaceInfoChange: (info: PrintSurfaceInfo) => void
  printTextureCanvas: HTMLCanvasElement | null
  printTextureVersion: string | null
  capPrintTextureCanvas: HTMLCanvasElement | null
  capPrintTextureVersion: string | null
  productColor: string | null
  selectedMaterial: string
  labelFinishes: string[]
  extraFinishes: string[]
  stickerMaterials: string[]
}) {
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading")
  const [model, setModel] = useState<THREE.Object3D | null>(null)
  const [previewSize, setPreviewSize] = useState<"compact" | "large">("compact")
  const environmentRef = useRef<{ dispose: () => void; texture: THREE.Texture } | null>(null)

  const layout = useMemo(() => (model ? computePreviewLayout(model) : null), [model])
  const isExpanded = previewSize === "large"

  useEffect(() => {
    return () => {
      environmentRef.current?.dispose()
      environmentRef.current = null
    }
  }, [])

  useEffect(() => {
    setLoadState("loading")

    let cancelled = false
    void pipModelLoader
      .loadAsync(encodeURI(modelPath))
      .then((gltf: { scene: THREE.Group; scenes: THREE.Group[] }) => {
        if (cancelled) return

        const source = gltf.scene || gltf.scenes[0]
        const instance = cloneSkeleton(source)
        cloneMeshMaterials(instance)
        applyMaterialOverrides(
          instance,
          modelPath,
          productColor,
          selectedMaterial,
          labelFinishes,
          extraFinishes,
          stickerMaterials,
          Boolean(printTextureCanvas),
          Boolean(capPrintTextureCanvas)
        )
        applyPrintTexture(instance, printTextureCanvas, modelPath)
        applyCapPrintTexture(instance, capPrintTextureCanvas)
        applyMaterialOverrides(
          instance,
          modelPath,
          productColor,
          selectedMaterial,
          labelFinishes,
          extraFinishes,
          stickerMaterials,
          Boolean(printTextureCanvas),
          Boolean(capPrintTextureCanvas)
        )
        onSurfaceInfoChange(getPrintSurfaceInfo(instance, modelPath))
        setModel((current) => {
          disposeModel(current)
          return instance
        })
        setLoadState("ready")
      })
      .catch((error: unknown) => {
        if (cancelled) return
        console.error("Unable to load PiP model preview.", error)
        setLoadState("error")
      })

    return () => {
      cancelled = true
      setModel((current) => {
        disposeModel(current)
        return null
      })
    }
  }, [
    capPrintTextureCanvas,
    extraFinishes,
    labelFinishes,
    modelPath,
    onSurfaceInfoChange,
    printTextureCanvas,
    productColor,
    selectedMaterial,
    stickerMaterials,
  ])

  useEffect(() => {
    if (!model) return
    applyMaterialOverrides(
      model,
      modelPath,
      productColor,
      selectedMaterial,
      labelFinishes,
      extraFinishes,
      stickerMaterials,
      Boolean(printTextureCanvas),
      Boolean(capPrintTextureCanvas)
    )
  }, [
    capPrintTextureCanvas,
    extraFinishes,
    labelFinishes,
    model,
    modelPath,
    printTextureCanvas,
    productColor,
    selectedMaterial,
    stickerMaterials,
  ])

  useEffect(() => {
    if (!model) return
    applyPrintTexture(model, printTextureCanvas, modelPath)
    applyCapPrintTexture(model, capPrintTextureCanvas)
    applyMaterialOverrides(
      model,
      modelPath,
      productColor,
      selectedMaterial,
      labelFinishes,
      extraFinishes,
      stickerMaterials,
      Boolean(printTextureCanvas),
      Boolean(capPrintTextureCanvas)
    )
  }, [
    capPrintTextureCanvas,
    capPrintTextureVersion,
    extraFinishes,
    labelFinishes,
    model,
    modelPath,
    printTextureCanvas,
    printTextureVersion,
    productColor,
    selectedMaterial,
    stickerMaterials,
  ])

  return (
    <div
      className={cn(
        "relative mt-2 sm:mt-4 overflow-hidden rounded-[1.25rem] sm:rounded-[1.6rem] border border-slate-200 bg-[linear-gradient(180deg,#f5f6f8_0%,#eef1f5_100%)] shadow-md sm:shadow-[0_14px_36px_rgba(15,23,42,0.08)] transition-all duration-200",
        isExpanded ? "xl:scale-[1.03]" : ""
      )}
    >
      <div className={cn("w-full transition-all duration-200", isExpanded ? "aspect-[1.18]" : "aspect-[1.4] sm:aspect-square")}>
        <Canvas
          camera={{ fov: 38, near: 0.01, far: 100, position: [0, 1.15, 3.1] }}
          className="h-full w-full"
          dpr={[1, 1.5]}
          gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
          onCreated={({ gl }) => {
            gl.outputColorSpace = THREE.SRGBColorSpace
            gl.shadowMap.enabled = true
            gl.shadowMap.type = THREE.PCFSoftShadowMap
            environmentRef.current?.dispose()
            environmentRef.current = createStudioEnvironment(gl)
            gl.setClearColor("#000000", 0)
          }}
        shadows
        >
          <PipScene environment={environmentRef.current?.texture ?? null} layout={layout} model={model} />
        </Canvas>
      </div>

      <div className="pointer-events-none absolute right-3 top-3 z-10 flex h-8 items-center rounded-full border border-slate-200/90 bg-white/90 px-2.5 text-[0.7rem] font-semibold tracking-[0.02em] text-slate-700 shadow-sm backdrop-blur">
        3D
      </div>

      <div className="absolute bottom-3 left-3 z-10">
        <div className="flex items-center gap-1 rounded-full border border-slate-200/90 bg-white/92 p-1 shadow-sm backdrop-blur">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setPreviewSize("compact")}
            className={cn(
              "h-8 rounded-full px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-950",
              previewSize === "compact" && "bg-slate-950 text-white hover:bg-slate-950 hover:text-white"
            )}
          >
            <Minimize2 className="mr-1 size-3.5" />
            Fit
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setPreviewSize("large")}
            className={cn(
              "h-8 rounded-full px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-950",
              previewSize === "large" && "bg-slate-950 text-white hover:bg-slate-950 hover:text-white"
            )}
          >
            <Maximize2 className="mr-1 size-3.5" />
            Large
          </Button>
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-0 left-0 h-10 w-10 overflow-hidden rounded-tr-[1.1rem]">
        <div className="absolute -bottom-3 -left-3 h-10 w-10 rotate-45 border-r border-t border-slate-300/80" />
        <div className="absolute -bottom-0.5 -left-0.5 h-6 w-6 rotate-45 border-r border-t border-slate-300/60" />
      </div>

      {loadState !== "ready" ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-[1px]">
          <div className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-500 shadow-sm">
            {loadState === "error" ? "Unable to load 3D preview" : "Loading 3D preview..."}
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function UploadDesignSheet({
  open,
  onOpenChange,
  layers,
  printPreviewUrl,
  printSurfaceDimensions,
  capPrintPreviewUrl,
  capPrintSurfaceDimensions,
  selectedModelPath,
  printTextureCanvas,
  printTextureVersion,
  capPrintTextureCanvas,
  capPrintTextureVersion,
  productColor,
  selectedMaterial,
  labelFinishes,
  extraFinishes,
  stickerMaterials,
  onLayersChange,
}: UploadDesignSheetProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const isMobile = useIsMobile()
  const [activeTab, setActiveTab] = useState<UploadDesignTab>("uploads")
  const [activeSurface, setActiveSurface] = useState<LayerSurface>("main")
  const [selectedLayerIds, setSelectedLayerIds] = useState<Record<LayerSurface, string | null>>({
    cap: null,
    main: null,
  })
  const [showMobilePreview, setShowMobilePreview] = useState(false)
  const [surfaceInfo, setSurfaceInfo] = useState<PrintSurfaceInfo>({
    capSurface: null,
    dimensions: printSurfaceDimensions,
    segments: [],
  })

  const currentModel = useMemo(
    () => MODEL_OPTIONS.find((model) => model.path === selectedModelPath),
    [selectedModelPath]
  )
  const modelDisplayName = useMemo(
    () =>
      currentModel?.name ??
      selectedModelPath
        .split("/")
        .pop()
        ?.replace(/\.glb$/i, "")
        .replace(/\s+/g, " ")
        .trim() ??
      "Selected model",
    [currentModel, selectedModelPath]
  )

  const imageLayers = useMemo(
    () => layers.filter((layer) => layer.type === "image"),
    [layers]
  )
  const textLayers = useMemo(
    () => layers.filter((layer) => layer.type === "text"),
    [layers]
  )
  const currentSurfaceLayers = useMemo(
    () => layers.filter((layer) => (layer.surface ?? "main") === activeSurface),
    [activeSurface, layers]
  )
  const selectedSurfaceLayer = useMemo(
    () => currentSurfaceLayers.find((layer) => layer.id === selectedLayerIds[activeSurface]) ?? null,
    [activeSurface, currentSurfaceLayers, selectedLayerIds]
  )
  const selectedTextLayer = selectedSurfaceLayer?.type === "text" ? selectedSurfaceLayer : null

  const faceAreaLayout = useMemo(() => {
    const aspectRatio = Math.max(surfaceInfo.dimensions.aspectRatio || 1, 0.1)
    const maxWidthRatio = 0.9
    const maxHeightRatio = 0.72
    const maxAspectRatio = maxWidthRatio / maxHeightRatio

    let widthRatio = maxWidthRatio
    let heightRatio = maxHeightRatio

    if (aspectRatio >= maxAspectRatio) {
      heightRatio = widthRatio / aspectRatio
    } else {
      widthRatio = heightRatio * aspectRatio
    }

    const leftRatio = (1 - widthRatio) / 2
    const topRatio = (1 - heightRatio) / 2
    const horizontalGuideY = topRatio + heightRatio * 0.32
    const verticalGuideX = leftRatio + widthRatio * 0.78

    return {
      frame: {
        height: `${heightRatio * 100}%`,
        left: `${leftRatio * 100}%`,
        top: `${topRatio * 100}%`,
        width: `${widthRatio * 100}%`,
      },
      heightLabel: {
        left: `${(verticalGuideX + 0.008) * 100}%`,
        top: "50%",
      },
      horizontalGuide: {
        left: `${leftRatio * 100}%`,
        top: `${horizontalGuideY * 100}%`,
        width: `${widthRatio * 100}%`,
      },
      verticalGuide: {
        height: `${heightRatio * 100}%`,
        left: `${verticalGuideX * 100}%`,
        top: `${topRatio * 100}%`,
      },
      widthLabel: {
        left: "50%",
        top: `${(horizontalGuideY - 0.015) * 100}%`,
      },
    }
  }, [surfaceInfo.dimensions.aspectRatio])

  useEffect(() => {
    setSurfaceInfo({
      capSurface: capPrintSurfaceDimensions
        ? {
            dimensions: capPrintSurfaceDimensions,
            segments: [],
          }
        : null,
      dimensions: printSurfaceDimensions,
      segments: [],
    })
    setActiveSurface("main")
  }, [capPrintSurfaceDimensions, printSurfaceDimensions, selectedModelPath])

  useEffect(() => {
    if (!open) return
    setActiveTab("uploads")
    setActiveSurface("main")
    setShowMobilePreview(false)
  }, [open])

  useEffect(() => {
    setSelectedLayerIds((current) => ({
      cap: current.cap && layers.some((layer) => layer.id === current.cap) ? current.cap : null,
      main: current.main && layers.some((layer) => layer.id === current.main) ? current.main : null,
    }))
  }, [layers])

  const mergeSurfaceLayers = (surface: LayerSurface, nextSurfaceLayers: Layer[]) => {
    const preservedLayers = layers.filter((layer) => (layer.surface ?? "main") !== surface)
    onLayersChange([...preservedLayers, ...nextSurfaceLayers])
  }

  const handleDeleteSelectedLayer = () => {
    const selectedLayerId = selectedLayerIds[activeSurface]
    if (!selectedLayerId) return

    onLayersChange(layers.filter((layer) => layer.id !== selectedLayerId))
    setSelectedLayerIds((current) => ({
      ...current,
      [activeSurface]: null,
    }))
  }

  const handleAddSurfaceText = () => {
    const nextLayer: Layer = {
      color: "#0F172A",
      fontSize: activeSurface === "cap" ? 0.16 : 0.085,
      height: activeSurface === "cap" ? 0.28 : 0.14,
      id: `layer-${Date.now()}`,
      name: activeSurface === "cap" ? "Cap Text" : "Text Layer",
      surface: activeSurface,
      text: "Your text",
      type: "text",
      width: activeSurface === "cap" ? 0.56 : 0.62,
      x: activeSurface === "cap" ? 0.22 : 0.19,
      y: activeSurface === "cap" ? 0.36 : 0.43,
    }
    onLayersChange([...layers, nextLayer])
    setSelectedLayerIds((current) => ({
      ...current,
      [activeSurface]: nextLayer.id,
    }))
    setActiveTab("text")
  }

  const appendSurfaceImage = (file: File, surface: LayerSurface) => {
    compressImageFile(file).then((result) => {
      const nextLayer: Layer = {
        height: surface === "cap" ? 0.54 : 0.72,
        id: `layer-${Date.now()}`,
        name: file.name,
        preview: result,
        surface,
        type: "image",
        width: surface === "cap" ? 0.54 : 0.72,
        x: surface === "cap" ? 0.23 : 0.14,
        y: surface === "cap" ? 0.23 : 0.14,
      }
      onLayersChange([...layers, nextLayer])
      setSelectedLayerIds((current) => ({
        ...current,
        [surface]: nextLayer.id,
      }))
      setActiveSurface(surface)
      setActiveTab("uploads")
    })
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      appendSurfaceImage(file, activeSurface)
      event.target.value = ""
    }
  }

  const handleSheetArtboardDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    const file = event.dataTransfer.files?.[0]
    if (file) {
      appendSurfaceImage(file, activeSurface)
      setActiveTab("uploads")
    }
  }

  const handleSelectLayer = (layer: Layer) => {
    const surface = layer.surface ?? "main"
    setActiveSurface(surface)
    setSelectedLayerIds((current) => ({
      ...current,
      [surface]: layer.id,
    }))
    setActiveTab(layer.type === "text" ? "text" : "uploads")
  }

  const updateSelectedTextLayer = (updates: Partial<Layer>) => {
    if (!selectedTextLayer) return
    onLayersChange(
      layers.map((layer) =>
        layer.id === selectedTextLayer.id
          ? {
              ...layer,
              ...updates,
            }
          : layer
      )
    )
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="[&>button]:hidden h-screen rounded-none border-0 bg-[#f8fafc] p-0 text-slate-950"
      >
        <SheetTitle className="sr-only">Upload and design studio</SheetTitle>
        <SheetDescription className="sr-only">
          Upload artwork, place text and images on the print surface, and preview the design on the 3D model.
        </SheetDescription>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/svg+xml"
          className="sr-only"
          tabIndex={-1}
          onChange={handleFileChange}
        />

        <div className="flex h-full flex-col bg-[radial-gradient(circle_at_top,#ffffff_0%,#f8fafc_44%,#eef2f7_100%)]">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onOpenChange(false)}
            className="absolute left-4 top-4 z-30 size-9 rounded-lg border border-slate-200 bg-white/90 text-slate-600 shadow-sm backdrop-blur hover:bg-white hover:text-slate-950"
          >
            <X className="size-5" />
            <span className="sr-only">Close upload and design studio</span>
          </Button>

          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3 pt-14 sm:px-4 sm:pb-4 sm:pt-18">
            <div className="relative flex h-full min-h-0 flex-col gap-3 xl:px-[11.5rem] xl:pr-[12.75rem]">
              <section className="flex min-h-0 shrink-0 rounded-[1.2rem] border border-slate-200/90 bg-white/95 p-2.5 shadow-[0_18px_48px_rgba(15,23,42,0.08)] backdrop-blur xl:absolute xl:left-0 xl:top-4 xl:z-20 xl:w-[14rem]">
                <div className="flex w-full min-h-0 flex-col gap-2.5">
                  <div className="rounded-[1rem] border border-slate-200 bg-[linear-gradient(180deg,#ffffff_0%,#f8fbff_100%)] p-1">
                    <div className="grid grid-cols-3 gap-1">
                      {NAV_ITEMS.map((item) => {
                        const Icon = item.icon
                        const isActive = activeTab === item.id

                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setActiveTab(item.id)}
                            className={cn(
                              "flex min-h-10 w-full flex-col items-center justify-center gap-1 rounded-[0.9rem] px-2 py-1.5 text-center transition",
                              isActive
                                ? "bg-slate-950 text-white shadow-[0_16px_32px_rgba(15,23,42,0.22)]"
                                : "bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-950"
                            )}
                          >
                            <Icon className="size-4" />
                            <span className="text-[10px] font-semibold leading-tight">{item.label}</span>
                          </button>
                        )
                      })}
                      <button
                        type="button"
                        onClick={handleDeleteSelectedLayer}
                        disabled={!selectedLayerIds[activeSurface]}
                        className={cn(
                          "flex min-h-10 w-full flex-col items-center justify-center gap-1 rounded-[0.9rem] px-2 py-1.5 text-center transition",
                          selectedLayerIds[activeSurface]
                            ? "bg-white text-rose-500 hover:bg-rose-50 hover:text-rose-600"
                            : "bg-white text-slate-300"
                        )}
                      >
                        <Trash2 className="size-4" />
                        <span className="text-[10px] font-semibold leading-tight">Delete</span>
                      </button>
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    {activeTab === "uploads" ? (
                      <div className="flex h-full min-h-0 flex-col gap-2.5">
                        <div className="overflow-hidden rounded-[1rem] border border-slate-200 bg-[radial-gradient(circle_at_top_left,#eff6ff_0%,#ffffff_52%,#f8fafc_100%)] p-2.5">
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <h3 className="text-[14px] font-semibold text-slate-950">Artwork</h3>
                            </div>
                            <div className="flex size-8 shrink-0 items-center justify-center rounded-[0.9rem] bg-slate-950 text-white shadow-[0_14px_30px_rgba(15,23,42,0.18)]">
                              <ImagePlus className="size-4" />
                            </div>
                          </div>

                          <Button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="mt-2.5 h-9 w-full rounded-xl bg-slate-950 text-sm font-semibold text-white shadow-[0_16px_30px_rgba(15,23,42,0.18)] hover:bg-slate-900"
                          >
                            <ImagePlus className="size-4" />
                            Upload
                          </Button>
                        </div>

                        <div className="rounded-[1rem] border border-slate-200 bg-white p-2.5 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <h3 className="text-sm font-semibold text-slate-950">Uploads</h3>
                            </div>
                            <div className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                              {imageLayers.length}
                            </div>
                          </div>
                          {imageLayers.length > 0 ? (
                            <div className="mt-3 grid grid-cols-1 gap-2">
                              {imageLayers.slice(0, 6).map((layer) => (
                                <button
                                  key={layer.id}
                                  type="button"
                                  onClick={() => handleSelectLayer(layer)}
                                  className="group flex items-center gap-2.5 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/80 p-2 text-left transition hover:-translate-y-0.5 hover:border-slate-300 hover:bg-white"
                                  title={layer.name}
                                >
                                  <div className="size-10 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                                    {layer.preview ? (
                                      <img
                                        src={layer.preview}
                                        alt={layer.name}
                                        className="h-full w-full object-contain"
                                      />
                                    ) : (
                                      <div className="flex h-full items-center justify-center text-slate-400">
                                        <ImagePlus className="size-6" />
                                      </div>
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1 overflow-hidden">
                                    <p className="truncate text-[12px] font-semibold text-slate-900">
                                      {getCompactName(layer.name)}
                                    </p>
                                    <p className="mt-0.5 text-[11px] text-slate-500">
                                      {(layer.surface ?? "main") === "cap" ? "Cap image" : "Main image"}
                                    </p>
                                  </div>
                                </button>
                              ))}
                            </div>
                          ) : (
                            <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-center">
                              <p className="text-sm font-medium text-slate-900">No uploads</p>
                            </div>
                          )}
                        </div>

                        <div className="rounded-[1rem] border border-slate-200 bg-[linear-gradient(180deg,#ffffff_0%,#f8fafc_100%)] p-2.5">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="text-sm font-medium text-slate-900">{imageLayers.length} ready</p>
                            </div>
                            <div className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                              {layers.length} layer{layers.length === 1 ? "" : "s"}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : null}

                    {activeTab === "text" ? (
                      <div className="flex h-full min-h-0 flex-col gap-2.5">
                        <div className="overflow-hidden rounded-[1rem] border border-slate-200 bg-[radial-gradient(circle_at_top_left,#f8fafc_0%,#ffffff_52%,#f1f5f9_100%)] p-2.5">
                          <h3 className="text-[14px] font-semibold text-slate-950">Text</h3>
                          <Button
                            type="button"
                            onClick={handleAddSurfaceText}
                            className="mt-2.5 h-9 w-full rounded-xl bg-slate-950 text-sm font-semibold text-white shadow-[0_16px_30px_rgba(15,23,42,0.18)] hover:bg-slate-900"
                          >
                            <Type className="size-4" />
                            Add text
                          </Button>
                        </div>

                        <div className="rounded-[1rem] border border-slate-200 bg-white p-2.5 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-sm font-semibold text-slate-950">Text layers</p>
                            <div className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                              {textLayers.filter((layer) => (layer.surface ?? "main") === activeSurface).length}
                            </div>
                          </div>
                          {textLayers.filter((layer) => (layer.surface ?? "main") === activeSurface).length > 0 ? (
                            <div className="mt-3 grid gap-2">
                              {textLayers
                                .filter((layer) => (layer.surface ?? "main") === activeSurface)
                                .map((layer) => (
                                  <button
                                    key={layer.id}
                                    type="button"
                                    onClick={() => handleSelectLayer(layer)}
                                    className={cn(
                                      "rounded-xl border px-3 py-2 text-left transition",
                                      selectedTextLayer?.id === layer.id
                                        ? "border-slate-950 bg-slate-950 text-white"
                                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white"
                                    )}
                                  >
                                    <p className="truncate text-sm font-semibold">
                                      {layer.text?.trim() || layer.name}
                                    </p>
                                    <p
                                      className={cn(
                                        "mt-1 text-[11px]",
                                        selectedTextLayer?.id === layer.id ? "text-white/70" : "text-slate-500"
                                      )}
                                    >
                                      {(layer.surface ?? "main") === "cap" ? "Cap surface" : "Main surface"}
                                    </p>
                                  </button>
                                ))}
                            </div>
                          ) : (
                            <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-center">
                              <p className="text-sm font-medium text-slate-900">No text on this surface yet</p>
                            </div>
                          )}
                        </div>

                        <div className="rounded-[1rem] border border-slate-200 bg-white p-2.5 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-sm font-semibold text-slate-950">Editor</p>
                            <div className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                              {activeSurface === "cap" ? "Cap" : "Main"}
                            </div>
                          </div>

                          {selectedTextLayer ? (
                            <div className="mt-3 space-y-3">
                              <label className="block">
                                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                                  Text
                                </span>
                                <textarea
                                  value={selectedTextLayer.text ?? ""}
                                  onChange={(event) =>
                                    updateSelectedTextLayer({
                                      name: event.target.value.trim() || selectedTextLayer.name,
                                      text: event.target.value,
                                    })
                                  }
                                  rows={4}
                                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-950 outline-none transition focus:border-slate-950 focus:bg-white"
                                  placeholder="Type your artwork text"
                                />
                              </label>

                              <label className="block">
                                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                                  Color
                                </span>
                                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                                  <input
                                    type="color"
                                    value={selectedTextLayer.color ?? "#0F172A"}
                                    onChange={(event) => updateSelectedTextLayer({ color: event.target.value })}
                                    className="h-9 w-12 rounded-md border-0 bg-transparent p-0"
                                  />
                                  <span className="text-sm font-medium text-slate-600">
                                    {(selectedTextLayer.color ?? "#0F172A").toUpperCase()}
                                  </span>
                                </div>
                              </label>
                            </div>
                          ) : (
                            <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-center">
                              <p className="text-sm font-medium text-slate-900">Select a text layer to edit it</p>
                            </div>
                          )}
                        </div>

                        <div className="rounded-[1rem] border border-slate-200 bg-white p-2.5 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">Assets</p>
                            <div className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                              {layers.length} layer{layers.length === 1 ? "" : "s"}
                            </div>
                          </div>
                          <div className="mt-3 grid gap-2">
                              <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="flex h-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-950"
                              >
                                Upload image
                              </button>
                              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                                {currentSurfaceLayers.length} layer{currentSurfaceLayers.length === 1 ? "" : "s"} on this surface
                              </div>
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              </section>

              <section className="relative flex flex-1 flex-col min-h-0 overflow-visible xl:overflow-hidden">
                <div className="flex h-full items-center justify-center p-2 sm:p-4">
                  <div className="w-full max-w-4xl">
                    <div className="mb-3 flex items-center justify-between gap-3 rounded-[1.1rem] border border-slate-200 bg-white/92 px-3 py-2.5 shadow-sm backdrop-blur">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-950">{modelDisplayName}</p>
                      </div>
                      <div className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
                        {activeSurface === "cap" ? "Cap surface" : "Main surface"}
                      </div>
                    </div>

                    <div className="flex flex-col items-center gap-6">
                      {surfaceInfo.capSurface ? (
                        <div
                          className={cn(
                            "relative flex aspect-square w-full max-w-[17rem] items-center justify-center rounded-full bg-white p-4 shadow-[0_22px_60px_rgba(15,23,42,0.12)] transition sm:max-w-[18rem]",
                            activeSurface === "cap" && "ring-2 ring-sky-400 ring-offset-4 ring-offset-slate-50"
                          )}
                          onClick={() => setActiveSurface("cap")}
                        >
                          <div className="absolute inset-4 rounded-full border border-slate-300 bg-white" />
                          <div className="absolute inset-6 rounded-full" style={getArtboardWatermarkStyle()} />
                          <div className="absolute left-[28%] right-[28%] top-1/2 h-px -translate-y-1/2 bg-sky-300" />
                          <div className="absolute left-[28%] top-1/2 h-2.5 w-px -translate-y-1/2 bg-sky-300" />
                          <div className="absolute right-[28%] top-1/2 h-2.5 w-px -translate-y-1/2 bg-sky-300" />
                          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/96 px-2 text-[0.8rem] font-medium text-sky-400">
                            {Math.round(surfaceInfo.capSurface.dimensions.widthMm)} mm
                          </span>
                          <div className="absolute inset-4 z-10 overflow-visible rounded-full bg-transparent">
                            <KonvaPrintEditor
                              dimensions={surfaceInfo.capSurface.dimensions}
                              layers={layers.filter((layer) => (layer.surface ?? "main") === "cap")}
                              onLayersChange={(nextCapLayers) => mergeSurfaceLayers("cap", nextCapLayers)}
                              onSelectedLayerIdChange={(layerId) =>
                                setSelectedLayerIds((current) => ({ ...current, cap: layerId }))
                              }
                              onRequestUpload={() => {
                                setActiveSurface("cap")
                                fileInputRef.current?.click()
                              }}
                              selectedLayerId={selectedLayerIds.cap}
                            />
                          </div>
                        </div>
                      ) : null}

                      <div
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={handleSheetArtboardDrop}
                        onClick={() => setActiveSurface("main")}
                        className={cn(
                          "relative flex aspect-square sm:aspect-[2.43] w-full max-w-4xl items-center justify-center rounded-[1.5rem] bg-white p-4 shadow-[0_22px_60px_rgba(15,23,42,0.12)] transition sm:p-6",
                          activeSurface === "main" && "ring-2 ring-sky-400 ring-offset-4 ring-offset-slate-50"
                        )}
                      >
                        <div className="absolute inset-4 rounded-[1.1rem] border border-slate-300 bg-white sm:inset-5" />
                        <div className="absolute inset-5 rounded-[1rem] sm:inset-6" style={getArtboardWatermarkStyle()} />

                        <div
                          className="absolute rounded-[0.9rem] border border-sky-400 bg-white/75"
                          style={faceAreaLayout.frame}
                        />

                        <div
                          className="absolute h-px bg-sky-300"
                          style={faceAreaLayout.horizontalGuide}
                        />
                        <div
                          className="absolute w-px bg-sky-300"
                          style={faceAreaLayout.verticalGuide}
                        />

                        <span
                          className="absolute -translate-x-1/2 px-2 text-[0.72rem] font-medium text-sky-400"
                          style={faceAreaLayout.widthLabel}
                        >
                          {Math.round(surfaceInfo.dimensions.widthMm)} mm
                        </span>
                        <span
                          className="absolute -translate-y-1/2 px-2 text-[0.72rem] font-medium text-sky-400"
                          style={faceAreaLayout.heightLabel}
                        >
                          {Math.round(surfaceInfo.dimensions.heightMm)} mm
                        </span>

                        <div
                          className="absolute z-10 overflow-visible rounded-[0.9rem] bg-transparent"
                          style={faceAreaLayout.frame}
                        >
                          <KonvaPrintEditor
                            dimensions={surfaceInfo.dimensions}
                            layers={layers.filter((layer) => (layer.surface ?? "main") === "main")}
                            onLayersChange={(nextMainLayers) => mergeSurfaceLayers("main", nextMainLayers)}
                            onSelectedLayerIdChange={(layerId) =>
                              setSelectedLayerIds((current) => ({ ...current, main: layerId }))
                            }
                            onRequestUpload={() => {
                              setActiveSurface("main")
                              fileInputRef.current?.click()
                            }}
                            selectedLayerId={selectedLayerIds.main}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pointer-events-none absolute inset-x-0 bottom-4 z-30 flex justify-center px-4">
                  <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white/96 px-2 py-1.5 shadow-lg backdrop-blur">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setActiveSurface("main")}
                      className={cn(
                        "h-9 rounded-lg px-3 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-950",
                        activeSurface === "main" && "bg-slate-950 text-white hover:bg-slate-950 hover:text-white"
                      )}
                    >
                      Main surface
                    </Button>
                    {surfaceInfo.capSurface ? (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setActiveSurface("cap")}
                        className={cn(
                          "h-9 rounded-lg px-3 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-950",
                          activeSurface === "cap" && "bg-slate-950 text-white hover:bg-slate-950 hover:text-white"
                        )}
                      >
                        Cap surface
                      </Button>
                    ) : null}
                  </div>
                </div>
              </section>

              {isMobile ? (
                <section className="w-full pb-20">
                  <button
                    type="button"
                    onClick={() => setShowMobilePreview((current) => !current)}
                    className="flex w-full items-center justify-between rounded-[1rem] border border-slate-200 bg-white px-3 py-3 text-left shadow-sm"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-950">3D preview</p>
                      <p className="text-xs text-slate-500">Open only when you want to check placement</p>
                    </div>
                    {showMobilePreview ? (
                      <ChevronUp className="size-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="size-4 text-slate-500" />
                    )}
                  </button>
                  {showMobilePreview ? (
                    <div className="mt-3 mx-auto w-full max-w-[18rem]">
                      <ModelPipPreview
                        modelPath={selectedModelPath}
                        onSurfaceInfoChange={setSurfaceInfo}
                        printTextureCanvas={printTextureCanvas}
                        printTextureVersion={printTextureVersion}
                        capPrintTextureCanvas={capPrintTextureCanvas}
                        capPrintTextureVersion={capPrintTextureVersion}
                        productColor={productColor}
                        selectedMaterial={selectedMaterial}
                        labelFinishes={labelFinishes}
                        extraFinishes={extraFinishes}
                        stickerMaterials={stickerMaterials}
                      />
                    </div>
                  ) : null}
                </section>
              ) : (
                <section className="mx-auto w-full max-w-[18rem] pb-20 xl:absolute xl:right-0 xl:top-6 xl:z-20 xl:w-[11.5rem] xl:max-w-none sm:pb-0">
                  <ModelPipPreview
                    modelPath={selectedModelPath}
                    onSurfaceInfoChange={setSurfaceInfo}
                    printTextureCanvas={printTextureCanvas}
                    printTextureVersion={printTextureVersion}
                    capPrintTextureCanvas={capPrintTextureCanvas}
                    capPrintTextureVersion={capPrintTextureVersion}
                    productColor={productColor}
                    selectedMaterial={selectedMaterial}
                    labelFinishes={labelFinishes}
                    extraFinishes={extraFinishes}
                    stickerMaterials={stickerMaterials}
                  />
                </section>
              )}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
