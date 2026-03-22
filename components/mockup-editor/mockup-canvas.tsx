"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  ArcRotateCamera,
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  Scene,
  SceneLoader,
  StandardMaterial,
  DynamicTexture,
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
  customGradientStart: string | null
  customGradientEnd: string | null
  customGradientAngle: number
  customGradientType: "linear" | "radial"
  backgroundImage: string | null
  backgroundImageFit: "cover" | "contain"
  rotation: number
  zoom: number
  onRotationChange: (rotation: number) => void
  onZoomChange: (zoom: number) => void
  onResetView: () => void
}

type CameraDefaults = {
  position: Vector3
  target: Vector3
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

const MODEL_FLOOR_OFFSET = 0.03
const CONTACT_SHADOW_Y = 0.002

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

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function mixHexColors(startHex: string, endHex: string, weight = 0.5) {
  const start = Color3.FromHexString(startHex)
  const end = Color3.FromHexString(endHex)
  const t = clamp(weight, 0, 1)

  const mixed = new Color3(
    start.r + (end.r - start.r) * t,
    start.g + (end.g - start.g) * t,
    start.b + (end.b - start.b) * t
  )

  return mixed.toHexString()
}

function isLightHexColor(hex: string) {
  const color = Color3.FromHexString(hex)
  const luminance = color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722

  return luminance >= 0.82
}

function getBackgroundPreset(
  selectedBackground: string,
  customBackgroundColor: string | null,
  customGradientStart: string | null,
  customGradientEnd: string | null
) {
  if (selectedBackground === "custom" && customBackgroundColor) {
    const floor = isLightHexColor(customBackgroundColor)
      ? (["#F7F8FA", "#FFFFFF"] as [string, string])
      : ([customBackgroundColor, customBackgroundColor] as [string, string])

    return {
      color: customBackgroundColor,
      floor,
    }
  }

  if (selectedBackground === "custom-gradient" && customGradientStart && customGradientEnd) {
    const average = mixHexColors(customGradientStart, customGradientEnd, 0.5)
    const floor = isLightHexColor(average)
      ? (["#F4F6F8", "#FFFFFF"] as [string, string])
      : ([
          mixHexColors(average, "#FFFFFF", 0.18),
          mixHexColors(average, "#FFFFFF", 0.42),
        ] as [string, string])

    return {
      color: average,
      floor,
    }
  }

  return BACKGROUND_PRESETS[selectedBackground] ?? BACKGROUND_PRESETS.studio
}

export function MockupCanvas({
  labelImage,
  modelPath,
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
  const contactShadowRef = useRef<Mesh | null>(null)
  const castShadowRef = useRef<Mesh | null>(null)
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

  const fitCameraToModel = useCallback(() => {
    const engine = engineRef.current
    const camera = cameraRef.current
    const modelRoot = modelRootRef.current
    const contactShadow = contactShadowRef.current
    const castShadow = castShadowRef.current
    if (!engine || !camera || !modelRoot) return

    modelRoot.computeWorldMatrix(true)

    const { min, max } = modelRoot.getHierarchyBoundingVectors(true)
    const size = max.subtract(min)
    const maxDimension = Math.max(size.x, size.y, size.z) || 1
    const baseScale = 2.4 / maxDimension
    const center = min.add(max).scale(0.5)

    modelRoot.position.set(-center.x * baseScale, -min.y * baseScale + MODEL_FLOOR_OFFSET, -center.z * baseScale)
    modelRoot.scaling.setAll(baseScale)
    modelRoot.computeWorldMatrix(true)

    if (contactShadow) {
      const footprintX = Math.max(0.7, size.x * baseScale * 0.82)
      const footprintZ = Math.max(0.7, size.z * baseScale * 0.82)

      contactShadow.position.x = 0
      contactShadow.position.y = CONTACT_SHADOW_Y
      contactShadow.position.z = footprintZ * 0.05
      contactShadow.scaling.x = footprintX * 1.05
      contactShadow.scaling.y = 1
      contactShadow.scaling.z = footprintZ * 1.1
      contactShadow.isVisible = true

      if (castShadow) {
        const castOffsetX = footprintX * 0.32
        const castOffsetZ = footprintZ * 0.16

        castShadow.position.x = castOffsetX
        castShadow.position.y = CONTACT_SHADOW_Y - 0.0002
        castShadow.position.z = castOffsetZ
        castShadow.rotation.y = 0
        castShadow.scaling.x = Math.max(1.2, footprintX * 2.05)
        castShadow.scaling.y = 1
        castShadow.scaling.z = Math.max(1.0, footprintZ * 1.7)
        castShadow.isVisible = true
      }
    }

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
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      stencil: true,
    })
    const scene = new Scene(engine)
    const cappedDpr = Math.min(window.devicePixelRatio || 1, 1.25)
    const initialBackgroundPreset = getBackgroundPreset(
      selectedBackground,
      customBackgroundColor,
      customGradientStart,
      customGradientEnd
    )
    const hasGradientBackdrop =
      selectedBackground === "custom-gradient" && !!customGradientStart && !!customGradientEnd

    engine.setHardwareScalingLevel(1 / cappedDpr)
    scene.clearColor = backgroundImage || hasGradientBackdrop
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
    ambientLight.intensity = 0.78
    ambientLight.groundColor = new Color3(0.94, 0.95, 0.97)
    ambientLight.specular = new Color3(0.18, 0.18, 0.18)

    const frontFillLight = new HemisphericLight("front-fill-light", new Vector3(0.4, 0.85, 0.55), scene)
    frontFillLight.intensity = 0.24
    frontFillLight.groundColor = new Color3(0.96, 0.96, 0.98)
    frontFillLight.specular = new Color3(0.12, 0.12, 0.12)

    const keyLight = new DirectionalLight("key-light", new Vector3(-0.72, -1.2, 0.22), scene)
    keyLight.position = new Vector3(7, 8.5, -2.2)
    keyLight.intensity = 1.35
    keyLight.autoUpdateExtends = true
    keyLight.autoCalcShadowZBounds = true
    keyLight.shadowOrthoScale = 0.35

    const fillLight = new DirectionalLight("fill-light", new Vector3(0.75, -0.45, 0.3), scene)
    fillLight.position = new Vector3(-5, 3, -2)
    fillLight.intensity = 0.14

    const castShadowTexture = new DynamicTexture("mockup-cast-shadow-texture", { width: 768, height: 512 }, scene, false)
    const castShadowContext = castShadowTexture.getContext()
    const castGradient = castShadowContext.createRadialGradient(320, 256, 28, 320, 256, 238)
    castGradient.addColorStop(0, "rgba(0, 0, 0, 0.18)")
    castGradient.addColorStop(0.22, "rgba(0, 0, 0, 0.14)")
    castGradient.addColorStop(0.62, "rgba(0, 0, 0, 0.07)")
    castGradient.addColorStop(1, "rgba(0, 0, 0, 0)")
    castShadowContext.fillStyle = castGradient
    castShadowContext.fillRect(0, 0, 768, 512)
    castShadowTexture.hasAlpha = true
    castShadowTexture.update(false)

    const castShadowMaterial = new StandardMaterial("mockup-cast-shadow-material", scene)
    castShadowMaterial.diffuseColor = Color3.Black()
    castShadowMaterial.specularColor = Color3.Black()
    castShadowMaterial.emissiveColor = Color3.Black()
    castShadowMaterial.disableLighting = true
    castShadowMaterial.disableDepthWrite = true
    castShadowMaterial.backFaceCulling = false
    castShadowMaterial.useAlphaFromDiffuseTexture = true
    castShadowMaterial.diffuseTexture = castShadowTexture
    castShadowMaterial.alpha = 0.9

    const contactShadowTexture = new DynamicTexture("mockup-contact-shadow-texture", { width: 512, height: 512 }, scene, false)
    const contactShadowContext = contactShadowTexture.getContext()
    const gradient = contactShadowContext.createRadialGradient(256, 256, 18, 256, 256, 220)
    gradient.addColorStop(0, "rgba(0, 0, 0, 0.28)")
    gradient.addColorStop(0.32, "rgba(0, 0, 0, 0.18)")
    gradient.addColorStop(0.68, "rgba(0, 0, 0, 0.06)")
    gradient.addColorStop(1, "rgba(0, 0, 0, 0)")
    contactShadowContext.fillStyle = gradient
    contactShadowContext.fillRect(0, 0, 512, 512)
    contactShadowTexture.hasAlpha = true
    contactShadowTexture.update(false)

    const contactShadowMaterial = new StandardMaterial("mockup-contact-shadow-material", scene)
    contactShadowMaterial.diffuseColor = Color3.Black()
    contactShadowMaterial.specularColor = Color3.Black()
    contactShadowMaterial.emissiveColor = Color3.Black()
    contactShadowMaterial.disableLighting = true
    contactShadowMaterial.disableDepthWrite = true
    contactShadowMaterial.backFaceCulling = false
    contactShadowMaterial.useAlphaFromDiffuseTexture = true
    contactShadowMaterial.diffuseTexture = contactShadowTexture
    contactShadowMaterial.alpha = 1

    const rotationNode = new TransformNode("model-rotation-root", scene)
    const zoomNode = new TransformNode("model-zoom-root", scene)
    const fitNode = new TransformNode("model-fit-root", scene)

    zoomNode.parent = rotationNode
    fitNode.parent = zoomNode

    const castShadow = MeshBuilder.CreateGround("mockup-cast-shadow", { width: 1, height: 1 }, scene)
    castShadow.position.y = CONTACT_SHADOW_Y - 0.0001
    castShadow.material = castShadowMaterial
    castShadow.parent = fitNode
    castShadow.isPickable = false
    castShadow.renderingGroupId = 1
    castShadow.isVisible = false

    const contactShadow = MeshBuilder.CreateGround("mockup-contact-shadow", { width: 1, height: 1 }, scene)
    contactShadow.position.y = CONTACT_SHADOW_Y
    contactShadow.material = contactShadowMaterial
    contactShadow.parent = fitNode
    contactShadow.isPickable = false
    contactShadow.renderingGroupId = 1
    contactShadow.isVisible = false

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
    contactShadowRef.current = contactShadow
    castShadowRef.current = castShadow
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
      contactShadowRef.current = null
      castShadowRef.current = null
      rotationNodeRef.current = null
      zoomNodeRef.current = null
      fitNodeRef.current = null
    }
  }, [disposeCurrentModel, fitCameraToModel])

  useEffect(() => {
    const scene = sceneRef.current
    const fitNode = fitNodeRef.current
    if (!scene || !fitNode || !sceneReady) return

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
          mesh.receiveShadows = false
        })

        currentModelContainerRef.current = container
        modelRootRef.current = modelRoot
        fitCameraToModel()
        setLoadState("ready")
      })
      .catch((error) => {
        if (loadRequestIdRef.current !== requestId) return

        console.error("Unable to load Babylon model preview.", error)
        setLoadState("error")
      })
  }, [disposeCurrentModel, fitCameraToModel, modelPath, sceneReady])

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene || !sceneReady) return

    const preset = getBackgroundPreset(
      selectedBackground,
      customBackgroundColor,
      customGradientStart,
      customGradientEnd
    )
    const hasGradientBackdrop =
      selectedBackground === "custom-gradient" && !!customGradientStart && !!customGradientEnd

    scene.clearColor = backgroundImage
      ? toTransparentColor4(preset.color)
      : hasGradientBackdrop
      ? toTransparentColor4(preset.color)
      : toColor4(preset.color)
  }, [
    backgroundImage,
    customBackgroundColor,
    customGradientEnd,
    customGradientStart,
    sceneReady,
    selectedBackground,
  ])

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

  const gradientBackdrop =
    selectedBackground === "custom-gradient" && customGradientStart && customGradientEnd
      ? customGradientType === "radial"
        ? `radial-gradient(circle at center, ${customGradientStart} 0%, ${customGradientEnd} 100%)`
        : `linear-gradient(${customGradientAngle}deg, ${customGradientStart} 0%, ${customGradientEnd} 100%)`
      : null

  return (
    <div className="relative h-full w-full overflow-hidden bg-background">
      {backgroundImage ? (
        <div
          className="pointer-events-none absolute inset-0 z-0 bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage: `url(${backgroundImage})`,
            backgroundSize: backgroundImageFit,
          }}
        />
      ) : gradientBackdrop ? (
        <div
          className="pointer-events-none absolute inset-0 z-0"
          style={{ background: gradientBackdrop }}
        />
      ) : null}
      <canvas ref={canvasRef} className="relative z-10 h-full w-full touch-none bg-transparent" />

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
