"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  ArcRotateCamera,
  BackgroundMaterial,
  Color3,
  Color4,
  DirectionalLight,
  HemisphericLight,
  Engine,
  Mesh,
  MeshBuilder,
  Scene,
  SceneLoader,
  ShadowGenerator,
  Tools,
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

export interface MockupExportHandle {
  captureScene(width: number, height: number, mimeType: string): Promise<string>
  getCanvas(): HTMLCanvasElement | null
  startAnimation(type: string): void
  stopAnimation(): void
  setOpaqueBackground(hexColor: string): void
  restoreBackground(): void
}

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
  exportRef?: { current: MockupExportHandle | null }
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

const MODEL_FLOOR_OFFSET = 0.001
const SHADOW_Y = 0

function createShadowReceiver(scene: Scene, keyLight: DirectionalLight) {
  const shadowReceiverMaterial = new BackgroundMaterial("mockup-shadow-receiver-material", scene)
  shadowReceiverMaterial.shadowOnly = true
  shadowReceiverMaterial.shadowLevel = 0.78
  shadowReceiverMaterial.shadowLights = [keyLight]

  const shadowReceiver = MeshBuilder.CreateGround("mockup-shadow-receiver", { width: 1, height: 1 }, scene)
  shadowReceiver.position.y = SHADOW_Y
  shadowReceiver.material = shadowReceiverMaterial
  shadowReceiver.isPickable = false
  shadowReceiver.receiveShadows = true
  shadowReceiver.isVisible = false
  shadowReceiver.alphaIndex = 0

  return shadowReceiver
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
  exportRef,
}: MockupCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<Engine | null>(null)
  const sceneRef = useRef<Scene | null>(null)
  const cameraRef = useRef<ArcRotateCamera | null>(null)
  const keyLightRef = useRef<DirectionalLight | null>(null)
  const shadowGeneratorRef = useRef<ShadowGenerator | null>(null)
  const shadowReceiverRef = useRef<Mesh | null>(null)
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

  // Animation & export refs
  const animationActiveRef = useRef<{ type: string; startTime: number } | null>(null)
  const savedClearColorRef = useRef<Color4 | null>(null)
  const zoomRef = useRef(zoom)
  const rotationRef = useRef(rotation)

  const [sceneReady, setSceneReady] = useState(false)
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading")

  const disposeCurrentModel = useCallback(() => {
    currentModelContainerRef.current?.dispose()
    currentModelContainerRef.current = null
    shadowGeneratorRef.current?.getShadowMap()?.renderList?.splice(0)
    if (shadowReceiverRef.current) {
      shadowReceiverRef.current.isVisible = false
    }

    modelRootRef.current?.dispose()
    modelRootRef.current = null
  }, [])

  const fitCameraToModel = useCallback(() => {
    const engine = engineRef.current
    const camera = cameraRef.current
    const keyLight = keyLightRef.current
    const modelRoot = modelRootRef.current
    const shadowReceiver = shadowReceiverRef.current
    if (!engine || !camera || !modelRoot || !keyLight) return

    modelRoot.computeWorldMatrix(true)

    const { min, max } = modelRoot.getHierarchyBoundingVectors(true)
    const size = max.subtract(min)
    const maxDimension = Math.max(size.x, size.y, size.z) || 1
    const baseScale = 2.4 / maxDimension
    const center = min.add(max).scale(0.5)

    modelRoot.position.set(-center.x * baseScale, -min.y * baseScale + MODEL_FLOOR_OFFSET, -center.z * baseScale)
    modelRoot.scaling.setAll(baseScale)
    modelRoot.computeWorldMatrix(true)

    if (shadowReceiver) {
      const footprintX = Math.max(0.85, size.x * baseScale)
      const footprintZ = Math.max(0.85, size.z * baseScale)
      const receiverExtent = Math.max(7.5, Math.max(footprintX, footprintZ) * 4.8)

      shadowReceiver.position.set(0, SHADOW_Y, 0)
      shadowReceiver.scaling.set(receiverExtent, 1, receiverExtent)
      shadowReceiver.isVisible = true
    }

    const lightHeight = Math.max(4.6, size.y * baseScale * 3.2)
    const lightDistance = Math.max(4.2, Math.max(size.x, size.z) * baseScale * 2.4)
    keyLight.position = new Vector3(lightDistance, lightHeight, lightDistance)
    keyLight.direction = keyLight.position.scale(-1).normalize()
    keyLight.shadowFrustumSize = Math.max(6, Math.max(size.x, size.z, size.y) * baseScale * 4.8)
    keyLight.autoUpdateExtends = false
    keyLight.shadowMinZ = 0.1
    keyLight.shadowMaxZ = Math.max(14, lightHeight * 3.6)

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

  const handleAnimationFrame = useCallback(() => {
    const anim = animationActiveRef.current
    if (!anim) return

    const rotNode = rotationNodeRef.current
    const zoomNode = zoomNodeRef.current
    if (!rotNode || !zoomNode) return

    const t = (performance.now() - anim.startTime) / 1000
    const baseRotY = rotationRef.current * Math.PI / 180
    const baseZoom = zoomRef.current

    switch (anim.type) {
      case "rotation":
        rotNode.rotation.y = baseRotY + (t / 8) * Math.PI * 2
        rotNode.rotation.x = 0
        rotNode.position.y = 0
        zoomNode.scaling.setAll(baseZoom)
        break
      case "multi-axis":
        rotNode.rotation.y = baseRotY + (t / 10) * Math.PI * 2
        rotNode.rotation.x = Math.sin(t * 1.1) * 0.22
        rotNode.position.y = 0
        zoomNode.scaling.setAll(baseZoom)
        break
      case "float":
        rotNode.rotation.y = baseRotY + (t / 28) * Math.PI * 2
        rotNode.rotation.x = 0
        rotNode.position.y = Math.sin(t * 0.9) * 0.08
        zoomNode.scaling.setAll(baseZoom)
        break
      case "heartbeat": {
        const beat = Math.max(0, Math.sin(t * Math.PI * 1.4))
        rotNode.rotation.y = baseRotY
        rotNode.rotation.x = 0
        rotNode.position.y = 0
        zoomNode.scaling.setAll(baseZoom * (1 + beat * beat * 0.08))
        break
      }
      case "zoom": {
        const cycle = (t % 7) / 7
        rotNode.rotation.y = baseRotY
        rotNode.rotation.x = 0
        rotNode.position.y = 0
        zoomNode.scaling.setAll(baseZoom * (1 + Math.sin(cycle * Math.PI * 2) * 0.16))
        break
      }
      case "drop": {
        const d = 0.55
        const ease = Math.min(t / d, 1)
        const drop = 1 - Math.pow(1 - ease, 3)
        const bounceT = t - d
        const bounce = bounceT > 0 ? Math.sin(bounceT * 9) * Math.exp(-bounceT * 5) * 0.12 : 0
        rotNode.position.y = -2.5 * (1 - drop) + bounce
        rotNode.rotation.y = baseRotY
        rotNode.rotation.x = 0
        zoomNode.scaling.setAll(baseZoom)
        break
      }
      default:
        break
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
    ambientLight.intensity = 1.02
    ambientLight.groundColor = new Color3(0.94, 0.95, 0.97)
    ambientLight.specular = new Color3(0.18, 0.18, 0.18)

    const frontFillLight = new HemisphericLight("front-fill-light", new Vector3(0.35, 0.95, 0.45), scene)
    frontFillLight.intensity = 0.16
    frontFillLight.groundColor = new Color3(0.97, 0.97, 0.98)
    frontFillLight.specular = new Color3(0.08, 0.08, 0.08)

    const keyLight = new DirectionalLight("key-light", new Vector3(-1, -1.5, -1), scene)
    keyLight.position = new Vector3(4, 6, 4)
    keyLight.intensity = 1.95
    keyLight.shadowOrthoScale = 0
    keyLight.autoCalcShadowZBounds = false

    const fillLight = new DirectionalLight("fill-light", new Vector3(0.75, -0.6, 0.5), scene)
    fillLight.position = new Vector3(-3, 2, -2)
    fillLight.intensity = 0.42

    const shadowGenerator = new ShadowGenerator(2048, keyLight)
    shadowGenerator.useBlurExponentialShadowMap = true
    shadowGenerator.useKernelBlur = true
    shadowGenerator.blurKernel = 88
    shadowGenerator.bias = 0.0002
    shadowGenerator.normalBias = 0.02
    shadowGenerator.darkness = 0.18
    shadowGenerator.transparencyShadow = true
    shadowGenerator.transparencyShadow = true

    const rotationNode = new TransformNode("model-rotation-root", scene)
    const zoomNode = new TransformNode("model-zoom-root", scene)
    const fitNode = new TransformNode("model-fit-root", scene)

    rotationNode.parent = zoomNode
    fitNode.parent = rotationNode

    const shadowReceiver = createShadowReceiver(scene, keyLight)
    shadowReceiver.parent = zoomNode

    scene.registerBeforeRender(handleAnimationFrame)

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
    keyLightRef.current = keyLight
    shadowGeneratorRef.current = shadowGenerator
    shadowReceiverRef.current = shadowReceiver
    rotationNodeRef.current = rotationNode
    zoomNodeRef.current = zoomNode
    fitNodeRef.current = fitNode

    if (exportRef) {
      exportRef.current = {
        captureScene: (width, height, mimeType) =>
          new Promise((resolve, reject) => {
            const eng = engineRef.current
            const cam = cameraRef.current
            if (!eng || !cam) { reject(new Error("Not ready")); return }
            Tools.CreateScreenshotUsingRenderTarget(
              eng,
              cam,
              { width, height },
              (data) => {
                if (data) resolve(data)
                else reject(new Error("Capture failed"))
              },
              mimeType
            )
          }),
        getCanvas: () => canvasRef.current,
        startAnimation: (type) => {
          animationActiveRef.current = { type, startTime: performance.now() }
        },
        stopAnimation: () => {
          animationActiveRef.current = null
          const rotNode = rotationNodeRef.current
          const zoomNode = zoomNodeRef.current
          if (rotNode) {
            rotNode.rotation.y = rotationRef.current * Math.PI / 180
            rotNode.rotation.x = 0
            rotNode.position.y = 0
          }
          if (zoomNode) zoomNode.scaling.setAll(zoomRef.current)
        },
        setOpaqueBackground: (hexColor) => {
          const s = sceneRef.current
          if (!s) return
          savedClearColorRef.current = s.clearColor.clone()
          s.clearColor = toColor4(hexColor)
        },
        restoreBackground: () => {
          const s = sceneRef.current
          if (!s || !savedClearColorRef.current) return
          s.clearColor = savedClearColorRef.current.clone()
          savedClearColorRef.current = null
        },
      }
    }

    setSceneReady(true)

    return () => {
      window.removeEventListener("resize", handleResize)
      setSceneReady(false)
      disposeCurrentModel()
      camera.detachControl()
      scene.unregisterBeforeRender(handleAnimationFrame)
      scene.dispose()
      engine.dispose()
      if (exportRef) exportRef.current = null
      engineRef.current = null
      sceneRef.current = null
      cameraRef.current = null
      keyLightRef.current = null
      shadowGeneratorRef.current = null
      shadowReceiverRef.current = null
      rotationNodeRef.current = null
      zoomNodeRef.current = null
      fitNodeRef.current = null
    }
  }, [disposeCurrentModel, fitCameraToModel, handleAnimationFrame])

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
          shadowGeneratorRef.current?.addShadowCaster(mesh, true)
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

  // Mirror props to refs for animation frame callback
  useEffect(() => { zoomRef.current = zoom }, [zoom])
  useEffect(() => { rotationRef.current = rotation }, [rotation])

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
