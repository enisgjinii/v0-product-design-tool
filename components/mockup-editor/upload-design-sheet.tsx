"use client"

import { useEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import {
  Hand,
  ImagePlus,
  Maximize2,
  Minimize2,
  MousePointer2,
  Type,
  Upload,
  X,
} from "lucide-react"
import * as THREE from "three"
import { OrbitControls as ThreeOrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js"
import { Button } from "@/components/ui/button"
import { KonvaPrintEditor } from "./konva-print-editor"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { type Layer } from "./editor-session"
import { MODEL_OPTIONS } from "./models-catalog"
import {
  applyCapPrintTexture,
  applyPrintTexture,
  findPrimaryCapPrintSurfaceMeshes,
  findPrimaryPrintAreaMeshes,
  getPrintSurfaceInfo,
  type PrintSurfaceDimensions,
  type PrintSurfaceInfo,
} from "./print-surface"
import { type LayerSurface } from "./editor-session"

type UploadDesignTab = "uploads" | "text"
type SurfaceTool = "select" | "hand"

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

function getMaterialProfile(selectedMaterial: string) {
  switch (selectedMaterial) {
    case "matte":
      return { metalness: 0.02, opacity: 1, roughness: 0.94, transmission: 0 }
    case "glossy":
      return { metalness: 0.08, opacity: 1, roughness: 0.18, transmission: 0 }
    case "satin":
      return { metalness: 0.04, opacity: 1, roughness: 0.42, transmission: 0 }
    case "frosted":
      return { metalness: 0.02, opacity: 0.72, roughness: 0.84, transmission: 0.08 }
    case "translucent":
      return { metalness: 0.02, opacity: 0.68, roughness: 0.28, transmission: 0.42 }
    case "soft-touch":
      return { metalness: 0, opacity: 1, roughness: 1, transmission: 0 }
    case "hard-plastic":
      return { metalness: 0.03, opacity: 1, roughness: 0.34, transmission: 0 }
    case "ceramic":
      return { metalness: 0.02, opacity: 1, roughness: 0.24, transmission: 0 }
    case "rubber":
      return { metalness: 0, opacity: 1, roughness: 0.98, transmission: 0 }
    default:
      return { metalness: 0.04, opacity: 1, roughness: 0.56, transmission: 0 }
  }
}

function applyMaterialOverrides(
  root: THREE.Object3D,
  modelPath: string,
  productColor: string | null,
  selectedMaterial: string,
  hasPrintTexture: boolean,
  hasCapPrintTexture: boolean
) {
  const profile = getMaterialProfile(selectedMaterial)
  const printAreaTargets = new Set(findPrimaryPrintAreaMeshes(root, modelPath))
  const capPrintAreaTargets = new Set(findPrimaryCapPrintSurfaceMeshes(root))

  root.traverse((child: THREE.Object3D) => {
    if (!(child instanceof THREE.Mesh)) return
    const isPrintArea = printAreaTargets.has(child)
    const isCapPrintArea = capPrintAreaTargets.has(child)

    const materials = Array.isArray(child.material) ? child.material : [child.material]

    materials.forEach((material: THREE.Material) => {
      const originalColor =
        "color" in material && material.color instanceof THREE.Color
          ? ((material.userData.mockupOriginalColor as string | undefined) ??
            `#${material.color.getHexString()}`)
          : null

      if (originalColor) {
        material.userData.mockupOriginalColor = originalColor
      }
      const shouldApplyProductColor =
        Boolean(productColor) &&
        ((!isPrintArea && !isCapPrintArea) ||
          (isPrintArea && !hasPrintTexture) ||
          (isCapPrintArea && !hasCapPrintTexture))
      const activeColor = productColor ?? originalColor ?? null

      if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshPhysicalMaterial) {
        if (shouldApplyProductColor && activeColor) {
          material.color.set(activeColor)
        } else if (originalColor) {
          material.color.set(originalColor)
        }

        material.roughness = profile.roughness
        material.metalness = profile.metalness
        material.transparent = profile.opacity < 1 || profile.transmission > 0
        material.opacity = profile.opacity
        material.depthWrite = !material.transparent

        if (material instanceof THREE.MeshPhysicalMaterial) {
          material.transmission = profile.transmission
          material.clearcoat = selectedMaterial === "glossy" ? 0.3 : 0
          material.clearcoatRoughness = selectedMaterial === "glossy" ? 0.18 : 0
        }
      } else if ("color" in material && material.color instanceof THREE.Color) {
        material.color.set(
          shouldApplyProductColor && activeColor
            ? activeColor
            : originalColor ?? `#${material.color.getHexString()}`
        )
      }

      material.needsUpdate = true
    })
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
  layout,
  model,
}: {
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
}: {
  modelPath: string
  onSurfaceInfoChange: (info: PrintSurfaceInfo) => void
  printTextureCanvas: HTMLCanvasElement | null
  printTextureVersion: string | null
  capPrintTextureCanvas: HTMLCanvasElement | null
  capPrintTextureVersion: string | null
  productColor: string | null
  selectedMaterial: string
}) {
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading")
  const [model, setModel] = useState<THREE.Object3D | null>(null)
  const [previewSize, setPreviewSize] = useState<"compact" | "large">("compact")

  const layout = useMemo(() => (model ? computePreviewLayout(model) : null), [model])
  const isExpanded = previewSize === "large"

  useEffect(() => {
    setLoadState("loading")

    let cancelled = false
    const loader = new GLTFLoader()

    void loader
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
          Boolean(printTextureCanvas),
          Boolean(capPrintTextureCanvas)
        )
        applyPrintTexture(instance, printTextureCanvas, modelPath)
        applyCapPrintTexture(instance, capPrintTextureCanvas)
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
  }, [modelPath, onSurfaceInfoChange, printTextureCanvas, capPrintTextureCanvas, productColor, selectedMaterial])

  useEffect(() => {
    if (!model) return
    applyMaterialOverrides(
      model,
      modelPath,
      productColor,
      selectedMaterial,
      Boolean(printTextureCanvas),
      Boolean(capPrintTextureCanvas)
    )
  }, [model, modelPath, productColor, selectedMaterial, printTextureCanvas, capPrintTextureCanvas])

  useEffect(() => {
    if (!model) return
    applyPrintTexture(model, printTextureCanvas, modelPath)
    applyCapPrintTexture(model, capPrintTextureCanvas)
  }, [model, modelPath, printTextureCanvas, printTextureVersion, capPrintTextureCanvas, capPrintTextureVersion])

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
            gl.setClearColor("#000000", 0)
          }}
          shadows
        >
          <PipScene layout={layout} model={model} />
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
  onLayersChange,
}: UploadDesignSheetProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [activeTab, setActiveTab] = useState<UploadDesignTab>("uploads")
  const [activeSurface, setActiveSurface] = useState<LayerSurface>("main")
  const [surfaceTool, setSurfaceTool] = useState<SurfaceTool>("select")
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
  }, [open])

  const mergeSurfaceLayers = (surface: LayerSurface, nextSurfaceLayers: Layer[]) => {
    const preservedLayers = layers.filter((layer) => (layer.surface ?? "main") !== surface)
    onLayersChange([...preservedLayers, ...nextSurfaceLayers])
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
  }

  const appendSurfaceImage = (file: File, surface: LayerSurface) => {
    const reader = new FileReader()
    reader.onload = (loadEvent) => {
      const result = loadEvent.target?.result as string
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
    }
    reader.readAsDataURL(file)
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

          <div className="min-h-0 flex-1 px-3 pb-3 pt-14 sm:px-4 sm:pb-4 sm:pt-18 overflow-y-auto">
            <div className="relative flex h-full min-h-0 flex-col gap-4 xl:px-[13.25rem] xl:pr-[14rem]">
              <section className="flex shrink-0 min-h-0 rounded-[1.4rem] border border-slate-200/90 bg-white/95 p-3 shadow-[0_22px_60px_rgba(15,23,42,0.1)] backdrop-blur xl:absolute xl:left-0 xl:top-4 xl:z-20 xl:w-[16rem]">
                <div className="flex w-full min-h-0 flex-col gap-3">
                  <div className="rounded-[1rem] border border-slate-200 bg-[linear-gradient(180deg,#ffffff_0%,#f8fbff_100%)] p-1">
                    <div className="grid grid-cols-2 gap-1">
                    {NAV_ITEMS.map((item) => {
                      const Icon = item.icon
                      const isActive = activeTab === item.id

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveTab(item.id)}
                          className={cn(
                            "flex min-h-12 w-full flex-col items-center justify-center gap-1 rounded-[0.9rem] px-2 py-2 text-center transition",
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
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    {activeTab === "uploads" ? (
                      <div className="flex h-full min-h-0 flex-col gap-3">
                        <div className="overflow-hidden rounded-[1.1rem] border border-slate-200 bg-[radial-gradient(circle_at_top_left,#eff6ff_0%,#ffffff_52%,#f8fafc_100%)] p-3">
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-sky-700">
                                Upload
                              </p>
                              <h3 className="mt-1 text-[15px] font-semibold text-slate-950">Artwork</h3>
                              <p className="mt-1 text-[11px] text-slate-500">PNG, JPG, SVG</p>
                            </div>
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-[1rem] bg-slate-950 text-white shadow-[0_14px_30px_rgba(15,23,42,0.18)]">
                              <ImagePlus className="size-4" />
                            </div>
                          </div>

                          <Button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="mt-3 h-9 w-full rounded-xl bg-slate-950 text-sm font-semibold text-white shadow-[0_16px_30px_rgba(15,23,42,0.18)] hover:bg-slate-900"
                          >
                            <ImagePlus className="size-4" />
                            Upload
                          </Button>
                        </div>

                        <div className="rounded-[1.1rem] border border-slate-200 bg-white p-3 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                                Uploads
                              </p>
                              <h3 className="mt-1 text-sm font-semibold text-slate-950">Recent</h3>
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
                                    <p className="mt-0.5 text-[11px] text-slate-500">Image</p>
                                  </div>
                                </button>
                              ))}
                            </div>
                          ) : (
                            <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-center">
                              <p className="text-sm font-medium text-slate-900">No uploads yet</p>
                              <p className="mt-1 text-[11px] text-slate-500">Drop or upload an image</p>
                            </div>
                          )}
                        </div>

                        <div className="rounded-[1.1rem] border border-slate-200 bg-[linear-gradient(180deg,#ffffff_0%,#f8fafc_100%)] p-3">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                                Images
                              </p>
                              <p className="mt-1 text-sm font-medium text-slate-900">
                                {imageLayers.length} ready
                              </p>
                            </div>
                            <div className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                              {layers.length} layer{layers.length === 1 ? "" : "s"}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : null}

                    {activeTab === "text" ? (
                      <div className="flex h-full min-h-0 flex-col gap-3">
                        <div className="overflow-hidden rounded-[1.1rem] border border-slate-200 bg-[radial-gradient(circle_at_top_left,#f8fafc_0%,#ffffff_52%,#f1f5f9_100%)] p-3">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                            Text
                          </p>
                          <h3 className="mt-1 text-[15px] font-semibold text-slate-950">Add text</h3>
                          <p className="mt-1 text-[11px] text-slate-500">Editable layer</p>
                          <Button
                            type="button"
                            onClick={handleAddSurfaceText}
                            className="mt-3 h-9 w-full rounded-xl bg-slate-950 text-sm font-semibold text-white shadow-[0_16px_30px_rgba(15,23,42,0.18)] hover:bg-slate-900"
                          >
                            <Type className="size-4" />
                            Add text
                          </Button>
                        </div>

                        <div className="rounded-[1.1rem] border border-slate-200 bg-white p-3 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                              Actions
                            </p>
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
                                {imageLayers.length} image{imageLayers.length === 1 ? "" : "s"} on canvas
                              </div>
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              </section>

              <section className="relative flex flex-1 flex-col min-h-0 overflow-visible xl:overflow-hidden">
                <div className="flex h-full items-center justify-center p-2 sm:p-6">
                  <div className="w-full max-w-4xl">
                    <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/92 px-4 py-3 shadow-sm backdrop-blur">
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Design area</p>
                        <p className="truncate text-sm font-semibold text-slate-950">{modelDisplayName}</p>
                      </div>
                      <div className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
                        {activeSurface === "cap" ? "Cap surface" : "Main surface"}
                      </div>
                    </div>

                    <div className="flex flex-col items-center gap-8">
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
                              onRequestUpload={() => {
                                setActiveSurface("cap")
                                fileInputRef.current?.click()
                              }}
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
                            onRequestUpload={() => {
                              setActiveSurface("main")
                              fileInputRef.current?.click()
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pointer-events-none absolute inset-x-0 bottom-4 sm:bottom-6 z-30 flex justify-center px-4">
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
                    <div className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setSurfaceTool("select")}
                      className={cn(
                        "size-9 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-950",
                        surfaceTool === "select" && "bg-slate-950 text-white hover:bg-slate-950 hover:text-white"
                      )}
                    >
                      <MousePointer2 className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setSurfaceTool("hand")}
                      className={cn(
                        "size-9 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-950",
                        surfaceTool === "hand" && "bg-slate-950 text-white hover:bg-slate-950 hover:text-white"
                      )}
                    >
                      <Hand className="size-4" />
                    </Button>
                    <span className="px-2 text-xs font-medium text-slate-500">
                      {surfaceTool === "hand" ? "Pan mode" : "Select mode"}
                    </span>
                  </div>
                </div>
              </section>

              <section className="xl:absolute xl:right-0 xl:top-6 xl:z-20 xl:w-[12.75rem] w-full max-w-[20rem] mx-auto xl:max-w-none pb-20 sm:pb-0">
                  <ModelPipPreview
                    modelPath={selectedModelPath}
                    onSurfaceInfoChange={setSurfaceInfo}
                    printTextureCanvas={printTextureCanvas}
                    printTextureVersion={printTextureVersion}
                    capPrintTextureCanvas={capPrintTextureCanvas}
                    capPrintTextureVersion={capPrintTextureVersion}
                    productColor={productColor}
                    selectedMaterial={selectedMaterial}
                  />
               </section>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
