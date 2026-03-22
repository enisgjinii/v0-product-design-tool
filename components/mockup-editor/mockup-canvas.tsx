"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  ArcRotateCamera,
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  HemisphericLight,
  Material,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
  SceneLoader,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3,
} from "@babylonjs/core"
import "@babylonjs/loaders/glTF"
import {
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Maximize2,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

interface MockupCanvasProps {
  labelImage: string | null
  modelPath: string
  productColor: string
  selectedMaterial: string
  selectedBackground: string
  customBackgroundColor: string | null
  backgroundImage: string | null
  rotation: number
  zoom: number
  onRotationChange: (rotation: number) => void
  onZoomChange: (zoom: number) => void
  onResetView: () => void
}

type MaterialPreset = {
  roughness: number
  metallic: number
  alpha: number
  transmission: number
  clearcoat: number
  clearcoatRoughness: number
  environmentIntensity: number
  thickness?: number
  ior?: number
}

type CameraDefaults = {
  position: Vector3
  target: Vector3
}

const MATERIAL_PRESETS: Record<string, MaterialPreset> = {
  standard: {
    roughness: 0.42,
    metallic: 0.04,
    alpha: 1,
    transmission: 0,
    clearcoat: 0.3,
    clearcoatRoughness: 0.25,
    environmentIntensity: 0.85,
  },
  matte: {
    roughness: 0.92,
    metallic: 0.02,
    alpha: 1,
    transmission: 0,
    clearcoat: 0,
    clearcoatRoughness: 1,
    environmentIntensity: 0.55,
  },
  glossy: {
    roughness: 0.12,
    metallic: 0.08,
    alpha: 1,
    transmission: 0,
    clearcoat: 0.95,
    clearcoatRoughness: 0.06,
    environmentIntensity: 1.1,
  },
  satin: {
    roughness: 0.4,
    metallic: 0.05,
    alpha: 1,
    transmission: 0,
    clearcoat: 0.38,
    clearcoatRoughness: 0.24,
    environmentIntensity: 0.82,
  },
  frosted: {
    roughness: 0.56,
    metallic: 0,
    alpha: 0.82,
    transmission: 0.58,
    thickness: 0.6,
    ior: 1.35,
    clearcoat: 0.12,
    clearcoatRoughness: 0.62,
    environmentIntensity: 0.92,
  },
  translucent: {
    roughness: 0.08,
    metallic: 0,
    alpha: 0.72,
    transmission: 0.9,
    thickness: 0.7,
    ior: 1.45,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    environmentIntensity: 1.2,
  },
  "soft-touch": {
    roughness: 0.96,
    metallic: 0.01,
    alpha: 1,
    transmission: 0,
    clearcoat: 0.02,
    clearcoatRoughness: 0.9,
    environmentIntensity: 0.45,
  },
  "hard-plastic": {
    roughness: 0.28,
    metallic: 0.04,
    alpha: 1,
    transmission: 0,
    clearcoat: 0.52,
    clearcoatRoughness: 0.18,
    environmentIntensity: 0.88,
  },
  plastic: {
    roughness: 0.42,
    metallic: 0.04,
    alpha: 1,
    transmission: 0,
    clearcoat: 0.3,
    clearcoatRoughness: 0.25,
    environmentIntensity: 0.85,
  },
  glass: {
    roughness: 0.08,
    metallic: 0,
    alpha: 0.72,
    transmission: 0.9,
    thickness: 0.7,
    ior: 1.45,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    environmentIntensity: 1.2,
  },
  metal: {
    roughness: 0.24,
    metallic: 0.96,
    alpha: 1,
    transmission: 0,
    clearcoat: 0.12,
    clearcoatRoughness: 0.16,
    environmentIntensity: 1.35,
  },
  ceramic: {
    roughness: 0.68,
    metallic: 0.06,
    alpha: 1,
    transmission: 0,
    clearcoat: 0.2,
    clearcoatRoughness: 0.3,
    environmentIntensity: 0.75,
  },
  paper: {
    roughness: 0.92,
    metallic: 0.02,
    alpha: 1,
    transmission: 0,
    clearcoat: 0,
    clearcoatRoughness: 1,
    environmentIntensity: 0.55,
  },
  wood: {
    roughness: 0.88,
    metallic: 0.03,
    alpha: 1,
    transmission: 0,
    clearcoat: 0.08,
    clearcoatRoughness: 0.65,
    environmentIntensity: 0.6,
  },
  rubber: {
    roughness: 0.98,
    metallic: 0,
    alpha: 1,
    transmission: 0,
    clearcoat: 0,
    clearcoatRoughness: 1,
    environmentIntensity: 0.35,
  },
}

const BACKGROUND_PRESETS: Record<string, { color: string; floor: [string, string] }> = {
  studio: { color: "#f6f7fb", floor: ["#d9dde5", "#e8ebf1"] },
  dark: { color: "#111827", floor: ["#374151", "#1f2937"] },
  "gradient-blue": { color: "#6b7af8", floor: ["#9ca3ff", "#7c8cfb"] },
  "gradient-sunset": { color: "#ef7c8e", floor: ["#f6a37e", "#f08a9b"] },
  "gradient-mint": { color: "#c6ebe6", floor: ["#d5f5ea", "#d9d9f7"] },
  wood: { color: "#8b5a3c", floor: ["#b07f5e", "#935f42"] },
  marble: { color: "#eceef4", floor: ["#d8dde6", "#f4f5f7"] },
  concrete: { color: "#a1abb3", floor: ["#a7b0b8", "#c8d0d7"] },
}

const NEUTRAL_GROUND = {
  diffuse: "#FFFFFF",
  specular: "#D7DCE3",
}

function getAssetLocation(modelPath: string) {
  const encodedPath = encodeURI(modelPath)
  const lastSlashIndex = encodedPath.lastIndexOf("/")

  if (lastSlashIndex === -1) {
    return {
      rootUrl: "/",
      sceneFilename: encodedPath.replace(/^\//, ""),
    }
  }

  return {
    rootUrl: encodedPath.slice(0, lastSlashIndex + 1),
    sceneFilename: encodedPath.slice(lastSlashIndex + 1),
  }
}

function toColor3(hex: string) {
  return Color3.FromHexString(hex)
}

function toColor4(hex: string) {
  const color = Color4.FromHexString(hex)
  color.a = 1
  return color
}

function toTransparentColor4(hex: string) {
  const color = Color4.FromHexString(hex)
  color.a = 0
  return color
}

function getBackgroundPreset(selectedBackground: string, customBackgroundColor: string | null) {
  if (selectedBackground === "custom" && customBackgroundColor) {
    return {
      color: customBackgroundColor,
      floor: [customBackgroundColor, customBackgroundColor] as [string, string],
    }
  }

  return BACKGROUND_PRESETS[selectedBackground] ?? BACKGROUND_PRESETS.studio
}

function applyMaterialSettings(material: Material, selectedMaterial: string) {
  const preset = MATERIAL_PRESETS[selectedMaterial] ?? MATERIAL_PRESETS.standard

  if (material instanceof PBRMaterial) {
    material.metallic = preset.metallic
    material.roughness = preset.roughness
    material.alpha = preset.alpha
    material.environmentIntensity = preset.environmentIntensity
    material.transparencyMode =
      preset.alpha < 1 || preset.transmission > 0
        ? PBRMaterial.PBRMATERIAL_ALPHABLEND
        : PBRMaterial.PBRMATERIAL_OPAQUE
    material.useSpecularOverAlpha = true
    material.backFaceCulling = false
    material.cullBackFaces = false
    material.separateCullingPass = false
    material.twoSidedLighting = true
    material.indexOfRefraction = preset.ior ?? 1.5
    material.linkRefractionWithTransparency = preset.transmission > 0

    material.clearCoat.isEnabled = preset.clearcoat > 0
    material.clearCoat.intensity = preset.clearcoat
    material.clearCoat.roughness = preset.clearcoatRoughness

    material.subSurface.isRefractionEnabled = preset.transmission > 0
    material.subSurface.volumeIndexOfRefraction = preset.ior ?? 1.5
    material.subSurface.minimumThickness = preset.thickness ?? 0
    material.subSurface.maximumThickness = preset.thickness ?? 0
    material.subSurface.tintColorAtDistance = Math.max(0.7, preset.thickness ?? 1)
    return
  }

  if (material instanceof StandardMaterial) {
    material.alpha = preset.alpha
    material.roughness = preset.roughness
    material.backFaceCulling = false
    material.cullBackFaces = false
    material.twoSidedLighting = true
    material.specularColor = Color3.White().scale(1 - Math.min(0.85, preset.roughness * 0.7))
  }
}

export function MockupCanvas({
  labelImage,
  modelPath,
  productColor,
  selectedMaterial,
  selectedBackground,
  customBackgroundColor,
  backgroundImage,
  rotation,
  zoom,
  onRotationChange,
  onZoomChange,
  onResetView,
}: MockupCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<Engine | null>(null)
  const sceneRef = useRef<Scene | null>(null)
  const cameraRef = useRef<ArcRotateCamera | null>(null)
  const shadowGeneratorRef = useRef<ShadowGenerator | null>(null)
  const groundMaterialRef = useRef<StandardMaterial | null>(null)
  const rotationNodeRef = useRef<TransformNode | null>(null)
  const zoomNodeRef = useRef<TransformNode | null>(null)
  const fitNodeRef = useRef<TransformNode | null>(null)
  const modelRootRef = useRef<TransformNode | null>(null)
  const currentModelContainerRef = useRef<Awaited<ReturnType<typeof SceneLoader.LoadAssetContainerAsync>> | null>(null)
  const loadRequestIdRef = useRef(0)
  const defaultCameraStateRef = useRef<CameraDefaults>({
    position: new Vector3(0, 1.25, 4.5),
    target: new Vector3(0, 0.5, 0),
  })

  const [sceneReady, setSceneReady] = useState(false)
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading")

  const disposeCurrentModel = useCallback(() => {
    currentModelContainerRef.current?.dispose()
    currentModelContainerRef.current = null

    modelRootRef.current?.dispose()
    modelRootRef.current = null
  }, [])

  const applyCurrentMaterials = useCallback(() => {
    const container = currentModelContainerRef.current
    if (!container) return

    container.materials.forEach((material) => {
      applyMaterialSettings(material, selectedMaterial)
    })
  }, [selectedMaterial])

  const fitCameraToModel = useCallback(() => {
    const engine = engineRef.current
    const camera = cameraRef.current
    const modelRoot = modelRootRef.current
    if (!engine || !camera || !modelRoot) return

    modelRoot.computeWorldMatrix(true)

    const { min, max } = modelRoot.getHierarchyBoundingVectors(true)
    const size = max.subtract(min)
    const maxDimension = Math.max(size.x, size.y, size.z) || 1
    const baseScale = 2.4 / maxDimension
    const center = min.add(max).scale(0.5)

    modelRoot.position.set(-center.x * baseScale, -min.y * baseScale, -center.z * baseScale)
    modelRoot.scaling.setAll(baseScale)
    modelRoot.computeWorldMatrix(true)

    const modelHeight = Math.max(0.4, size.y * baseScale)
    const modelRadius = Math.max(0.4, size.length() * 0.5 * baseScale)
    const targetY = Math.max(0.2, modelHeight * 0.5)
    const aspectRatio = engine.getRenderWidth() / Math.max(engine.getRenderHeight(), 1)
    const fitHeightDistance = (modelRadius * 1.8) / Math.tan(camera.fov / 2)
    const fitWidthDistance = fitHeightDistance / Math.max(aspectRatio, 0.1)
    const distance = Math.max(fitHeightDistance, fitWidthDistance)
    const azimuth = (28 * Math.PI) / 180
    const cameraPosition = new Vector3(
      Math.sin(azimuth) * distance * 0.98,
      Math.max(modelHeight * 0.62, distance * 0.34),
      Math.cos(azimuth) * distance * 0.98
    )
    const target = new Vector3(0, targetY, 0)

    camera.lowerBetaLimit = 0.35
    camera.upperBetaLimit = 1.45
    camera.lowerRadiusLimit = modelRadius * 0.9
    camera.upperRadiusLimit = modelRadius * 5.5
    camera.minZ = Math.max(0.01, distance / 100)
    camera.maxZ = distance * 100
    camera.setTarget(target)
    camera.setPosition(cameraPosition)

    defaultCameraStateRef.current = {
      position: cameraPosition.clone(),
      target: target.clone(),
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const engine = new Engine(canvas, true, {
      antialias: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
      stencil: true,
    })
    const scene = new Scene(engine)
    const cappedDpr = Math.min(window.devicePixelRatio || 1, 1.25)
    const initialBackgroundPreset = getBackgroundPreset(selectedBackground, customBackgroundColor)

    engine.setHardwareScalingLevel(1 / cappedDpr)
    scene.clearColor = backgroundImage
      ? toTransparentColor4(initialBackgroundPreset.color)
      : toColor4(initialBackgroundPreset.color)

    const camera = new ArcRotateCamera(
      "mockup-camera",
      0,
      1.1,
      4.5,
      defaultCameraStateRef.current.target.clone(),
      scene
    )
    camera.setPosition(defaultCameraStateRef.current.position.clone())
    camera.fov = (42 * Math.PI) / 180
    camera.lowerBetaLimit = 0.35
    camera.upperBetaLimit = 1.45
    camera.wheelDeltaPercentage = 0.02
    camera.panningSensibility = 0
    camera.useBouncingBehavior = false
    camera.attachControl(canvas, true)

    const ambientLight = new HemisphericLight("ambient-light", new Vector3(0, 1, 0), scene)
    ambientLight.intensity = 1.1
    ambientLight.groundColor = new Color3(0.94, 0.95, 0.97)
    ambientLight.specular = new Color3(0.18, 0.18, 0.18)

    const frontFillLight = new HemisphericLight("front-fill-light", new Vector3(0.4, 0.85, 0.55), scene)
    frontFillLight.intensity = 0.55
    frontFillLight.groundColor = new Color3(0.96, 0.96, 0.98)
    frontFillLight.specular = new Color3(0.12, 0.12, 0.12)

    const keyLight = new DirectionalLight("key-light", new Vector3(-0.4, -1, -0.4), scene)
    keyLight.position = new Vector3(4.5, 8, 4.5)
    keyLight.intensity = 1.45

    const fillLight = new DirectionalLight("fill-light", new Vector3(0.75, -0.45, 0.3), scene)
    fillLight.position = new Vector3(-5, 3, -2)
    fillLight.intensity = 0.72

    const shadowGenerator = new ShadowGenerator(1024, keyLight)
    shadowGenerator.useBlurExponentialShadowMap = true
    shadowGenerator.blurKernel = 16
    shadowGenerator.normalBias = 0.02

    const ground = MeshBuilder.CreateGround("mockup-ground", { width: 24, height: 24 }, scene)
    ground.position.y = -0.001
    ground.receiveShadows = true

    const groundMaterial = new StandardMaterial("mockup-ground-material", scene)
    // Keep the floor neutral so the shadow does not inherit a color cast from the selected backdrop.
    groundMaterial.diffuseColor = toColor3(NEUTRAL_GROUND.diffuse)
    groundMaterial.specularColor = toColor3(NEUTRAL_GROUND.specular).scale(0.12)
    groundMaterial.alpha = 0.98
    ground.material = groundMaterial

    const rotationNode = new TransformNode("model-rotation-root", scene)
    const zoomNode = new TransformNode("model-zoom-root", scene)
    const fitNode = new TransformNode("model-fit-root", scene)

    zoomNode.parent = rotationNode
    fitNode.parent = zoomNode

    engine.runRenderLoop(() => {
      scene.render()
    })

    const handleResize = () => {
      engine.resize()
      fitCameraToModel()
    }

    window.addEventListener("resize", handleResize)

    engineRef.current = engine
    sceneRef.current = scene
    cameraRef.current = camera
    shadowGeneratorRef.current = shadowGenerator
    groundMaterialRef.current = groundMaterial
    rotationNodeRef.current = rotationNode
    zoomNodeRef.current = zoomNode
    fitNodeRef.current = fitNode
    setSceneReady(true)

    return () => {
      window.removeEventListener("resize", handleResize)
      setSceneReady(false)
      disposeCurrentModel()
      camera.detachControl()
      scene.dispose()
      engine.dispose()
      engineRef.current = null
      sceneRef.current = null
      cameraRef.current = null
      shadowGeneratorRef.current = null
      groundMaterialRef.current = null
      rotationNodeRef.current = null
      zoomNodeRef.current = null
      fitNodeRef.current = null
    }
  }, [disposeCurrentModel, fitCameraToModel])

  useEffect(() => {
    const scene = sceneRef.current
    const fitNode = fitNodeRef.current
    const shadowGenerator = shadowGeneratorRef.current
    if (!scene || !fitNode || !shadowGenerator || !sceneReady) return

    const requestId = ++loadRequestIdRef.current
    const { rootUrl, sceneFilename } = getAssetLocation(modelPath)

    setLoadState("loading")
    disposeCurrentModel()

    void SceneLoader.LoadAssetContainerAsync(rootUrl, sceneFilename, scene)
      .then((container) => {
        if (loadRequestIdRef.current !== requestId) {
          container.dispose()
          return
        }

        container.addAllToScene()

        const modelRoot = new TransformNode("loaded-model-root", scene)
        modelRoot.parent = fitNode

        container.rootNodes.forEach((node) => {
          if (node === modelRoot) return
          if (node instanceof TransformNode || node instanceof Mesh) {
            node.parent = modelRoot
          }
        })

        container.meshes.forEach((mesh) => {
          mesh.receiveShadows = true
          shadowGenerator.addShadowCaster(mesh, true)
        })

        currentModelContainerRef.current = container
        modelRootRef.current = modelRoot
        applyCurrentMaterials()
        fitCameraToModel()
        setLoadState("ready")
      })
      .catch((error) => {
        if (loadRequestIdRef.current !== requestId) return

        console.error("Unable to load Babylon model preview.", error)
        setLoadState("error")
      })
  }, [applyCurrentMaterials, disposeCurrentModel, fitCameraToModel, modelPath, sceneReady])

  useEffect(() => {
    if (!sceneReady) return
    applyCurrentMaterials()
  }, [applyCurrentMaterials, sceneReady])

  useEffect(() => {
    const scene = sceneRef.current
    const groundMaterial = groundMaterialRef.current
    if (!scene || !groundMaterial || !sceneReady) return

    const preset = getBackgroundPreset(selectedBackground, customBackgroundColor)
    scene.clearColor = backgroundImage
      ? toTransparentColor4(preset.color)
      : toColor4(preset.color)
    groundMaterial.diffuseColor = toColor3(NEUTRAL_GROUND.diffuse)
    groundMaterial.specularColor = toColor3(NEUTRAL_GROUND.specular).scale(0.12)
  }, [backgroundImage, customBackgroundColor, sceneReady, selectedBackground])

  useEffect(() => {
    const rotationNode = rotationNodeRef.current
    if (!rotationNode || !sceneReady) return

    rotationNode.rotation.y = (rotation * Math.PI) / 180
  }, [rotation, sceneReady])

  useEffect(() => {
    const zoomNode = zoomNodeRef.current
    if (!zoomNode || !sceneReady) return

    zoomNode.scaling.setAll(zoom)
  }, [sceneReady, zoom])

  const handleResetCamera = useCallback(() => {
    const camera = cameraRef.current
    if (!camera) return

    const defaults = defaultCameraStateRef.current
    camera.setTarget(defaults.target.clone())
    camera.setPosition(defaults.position.clone())
  }, [])

  return (
    <div className="relative h-full w-full overflow-hidden bg-background">
      {backgroundImage ? (
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: `url(${backgroundImage})` }}
        />
      ) : null}
      <canvas ref={canvasRef} className="h-full w-full touch-none" />

      {loadState !== "ready" && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-background/45 backdrop-blur-sm">
          <div className="rounded-lg bg-card px-4 py-3 text-sm text-muted-foreground shadow-lg">
            {loadState === "error" ? "Unable to load the 3D preview." : "Loading 3D preview..."}
          </div>
        </div>
      )}

      {labelImage && (
        <Badge className="absolute left-1/2 top-4 -translate-x-1/2 rounded-full px-3 py-1">
          Label uploaded
        </Badge>
      )}

      <Card className="absolute bottom-4 left-1/2 z-20 flex w-[calc(100vw-2rem)] max-w-max -translate-x-1/2 gap-1.5 rounded-xl border-border/70 bg-card/95 p-1.5 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-card/88 sm:bottom-auto sm:left-auto sm:right-4 sm:top-1/2 sm:w-auto sm:-translate-x-0 sm:-translate-y-1/2 sm:gap-2 sm:p-2">
        <Button
          variant="ghost"
          size="icon"
          className="rounded-lg shadow-none"
          onClick={() => onRotationChange(rotation - 15)}
        >
          <RotateCcw className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="rounded-lg shadow-none"
          onClick={() => onRotationChange(rotation + 15)}
        >
          <RotateCw className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="rounded-lg shadow-none"
          onClick={() => onZoomChange(Math.min(2, zoom + 0.1))}
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="rounded-lg shadow-none"
          onClick={() => onZoomChange(Math.max(0.5, zoom - 0.1))}
        >
          <ZoomOut className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="rounded-lg shadow-none"
          onClick={() => {
            onResetView()
            handleResetCamera()
          }}
        >
          <Maximize2 className="h-4 w-4" />
        </Button>
      </Card>
    </div>
  )
}
