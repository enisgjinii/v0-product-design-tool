"use client"

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { Canvas, invalidate, useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js"
import { OrbitControls as ThreeOrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js"
import {
  Box,
  Hand,
  Pause,
  Play,
  MousePointer2,
  Redo2,
  RotateCcw,
  RotateCw,
  Undo2,
  ZoomIn,
  ZoomOut,
  Maximize2,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  applyCapPrintTexture,
  applyPrintTexture,
  getPrintAreaFacingRotationDegrees,
  getPrintSurfaceInfo,
  isCapPrintSurfaceMesh,
  isMainPrintAreaMesh,
  type PrintSurfaceInfo,
  type PrintSurfaceDimensions,
} from "./print-surface"
import { applyMaterialOverrides } from "./material-effects"
import { createStudioEnvironment } from "./studio-environment"
import { MODEL_OPTIONS } from "./models-catalog"

export interface MockupExportHandle {
  captureScene(width: number, height: number, mimeType: string): Promise<string>
  getCanvas(): HTMLCanvasElement | null
  restoreExportSize(): void
  setExportSize(width: number, height: number): void
  startAnimation(type: string, options?: { recordHistory?: boolean }): void
  stopAnimation(options?: { recordHistory?: boolean }): void
  setOpaqueBackground(hexColor: string): void
  restoreBackground(): void
}

interface MockupCanvasProps {
  labelImage: string | null
  modelPath: string
  printTextureCanvas: HTMLCanvasElement | null
  printTextureVersion: string | null
  capPrintTextureCanvas?: HTMLCanvasElement | null
  capPrintTextureVersion?: string | null
  productColor: string | null
  selectedMaterial: string
  labelFinishes: string[]
  extraFinishes: string[]
  stickerMaterials: string[]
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
  onPrintSurfaceInfoChange?: (info: PrintSurfaceInfo) => void
  onAnimationChange?: (animationId: string | null) => void
  exportRef?: { current: MockupExportHandle | null }
  isMobile?: boolean
  isMobilePanelOpen?: boolean
}

type CameraDefaults = {
  position: THREE.Vector3
  target: THREE.Vector3
}

type CameraSnapshot = {
  position: THREE.Vector3
  target: THREE.Vector3
}

type ViewSnapshot = CameraSnapshot & {
  animationId: string | null
}

type CameraTransition = {
  durationMs: number
  fromPosition: THREE.Vector3
  fromTarget: THREE.Vector3
  onComplete?: () => void
  startTime: number
  toPosition: THREE.Vector3
  toTarget: THREE.Vector3
}

type ExportRenderState = {
  aspect: number
  pixelRatio: number
  size: THREE.Vector2
}

type ClearSpec = {
  alpha: number
  hex: string
}

type SceneLayout = {
  cameraMaxDistance: number
  cameraMinDistance: number
  cameraPosition: THREE.Vector3
  cameraTarget: THREE.Vector3
  lightFrustumSize: number
  lightPosition: THREE.Vector3
  modelPosition: THREE.Vector3
  modelScale: number
  receiverSize: number
}

type InteractionMode = "pan" | "rotate"

type CameraViewId = "front" | "front-left" | "front-right" | "saved" | "top-left" | "top-right"

const CAMERA_VIEW_OPTIONS: Array<{ id: Exclude<CameraViewId, "saved">; label: string }> = [
  { id: "front", label: "Front" },
  { id: "front-right", label: "Front Right" },
  { id: "front-left", label: "Front Left" },
  { id: "top-left", label: "Top Left" },
  { id: "top-right", label: "Top Right" },
]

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

const CAMERA_FOV = 42
const CAMERA_HISTORY_LIMIT = 50
const MODEL_FLOOR_OFFSET = 0.001
const SHADOW_Y = 0
const MOBILE_MAX_DPR = 2
const DESKTOP_MAX_DPR = 1.75
const LOW_MEMORY_MAX_DPR = 1.5

THREE.Cache.enabled = true

const dracoLoader = new DRACOLoader()
dracoLoader.setDecoderPath("/draco/")
dracoLoader.preload()

const sharedModelLoader = new GLTFLoader()
sharedModelLoader.setDRACOLoader(dracoLoader)
const modelSourcePromiseCache = new Map<string, Promise<THREE.Object3D>>()
const resolvedModelSourceCache = new Map<string, THREE.Object3D>()
let manifestModelPathsPromise: Promise<string[]> | null = null
const scheduledRelatedPreloads = new Set<string>()

function getDeviceMemoryGb() {
  if (typeof navigator === "undefined") return null

  const navigatorWithMemory = navigator as Navigator & {
    deviceMemory?: number
  }

  return typeof navigatorWithMemory.deviceMemory === "number" ? navigatorWithMemory.deviceMemory : null
}

function getRendererDpr(isMobile: boolean) {
  if (typeof window === "undefined") return 1

  const deviceMemoryGb = getDeviceMemoryGb()
  const maxDpr =
    deviceMemoryGb !== null && deviceMemoryGb <= 4
      ? LOW_MEMORY_MAX_DPR
      : isMobile
        ? MOBILE_MAX_DPR
        : DESKTOP_MAX_DPR

  return clamp(window.devicePixelRatio || 1, 1, maxDpr)
}

function configureRendererQuality(renderer: THREE.WebGLRenderer, isMobile: boolean) {
  renderer.setPixelRatio(getRendererDpr(isMobile))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
}

function normalizeModelAssetPath(path: string) {
  return encodeURI(path)
}

function getNormalizedFilenameTokens(path: string) {
  const decodedPath = (() => {
    try {
      return decodeURIComponent(path)
    } catch {
      return path
    }
  })()

  const fileName = decodedPath.split("/").at(-1) ?? decodedPath
  const withoutExtension = fileName.replace(/\.glb$/i, "")

  return withoutExtension
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((token) => token.length > 1)
}

function getPathSimilarityScore(sourcePath: string, candidatePath: string) {
  const sourceTokens = getNormalizedFilenameTokens(sourcePath)
  const candidateTokens = getNormalizedFilenameTokens(candidatePath)

  if (!sourceTokens.length || !candidateTokens.length) return 0

  const candidateSet = new Set(candidateTokens)
  let score = 0

  for (const token of sourceTokens) {
    if (candidateSet.has(token)) {
      score += token.length >= 5 ? 2 : 1
    }
  }

  const sourceJoined = sourceTokens.join(" ")
  const candidateJoined = candidateTokens.join(" ")
  if (sourceJoined === candidateJoined) {
    score += 50
  } else if (candidateJoined.includes(sourceJoined) || sourceJoined.includes(candidateJoined)) {
    score += 8
  }

  return score
}

function isNotFoundError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return message.includes("404") || message.toLowerCase().includes("not found")
}

async function getManifestModelPaths() {
  if (manifestModelPathsPromise) {
    return manifestModelPathsPromise
  }

  manifestModelPathsPromise = fetch("/models-manifest.json", { cache: "force-cache" })
    .then((response) => (response.ok ? response.json() : null))
    .then((payload: { models?: Array<{ path?: string }> } | null) => {
      if (!payload?.models?.length) return []
      return payload.models
        .map((model) => (typeof model.path === "string" ? model.path : null))
        .filter((path): path is string => Boolean(path))
    })
    .catch(() => [])

  return manifestModelPathsPromise
}

async function resolveFallbackModelPath(modelPath: string) {
  const manifestPaths = await getManifestModelPaths()
  if (!manifestPaths.length) return null

  const sourceNormalized = normalizeModelAssetPath(modelPath)
  let bestPath: string | null = null
  let bestScore = 0

  for (const candidatePath of manifestPaths) {
    if (normalizeModelAssetPath(candidatePath) === sourceNormalized) {
      return candidatePath
    }

    const score = getPathSimilarityScore(modelPath, candidatePath)
    if (score > bestScore) {
      bestScore = score
      bestPath = candidatePath
    }
  }

  const minimumScore = Math.max(4, Math.ceil(getNormalizedFilenameTokens(modelPath).length * 0.5))
  return bestScore >= minimumScore ? bestPath : null
}

async function getOrLoadModelSourceWithFallback(modelPath: string) {
  // Pre-warm manifest in parallel with primary model fetch so fallback resolution
  // doesn't have to wait for a cold manifest request if the primary 404s.
  const manifestWarm = getManifestModelPaths()

  try {
    const source = await getOrLoadModelSource(modelPath)
    return {
      resolvedPath: modelPath,
      source,
      usedFallback: false,
    }
  } catch (error) {
    if (!isNotFoundError(error)) {
      throw error
    }

    await manifestWarm.catch(() => undefined)
    const fallbackPath = await resolveFallbackModelPath(modelPath)
    if (!fallbackPath || normalizeModelAssetPath(fallbackPath) === normalizeModelAssetPath(modelPath)) {
      throw error
    }

    const source = await getOrLoadModelSource(fallbackPath)
    return {
      resolvedPath: fallbackPath,
      source,
      usedFallback: true,
    }
  }
}

function getOrLoadModelSource(modelPath: string) {
  const normalizedPath = normalizeModelAssetPath(modelPath)
  const resolvedSource = resolvedModelSourceCache.get(normalizedPath)
  if (resolvedSource) {
    return Promise.resolve(resolvedSource)
  }

  const inFlight = modelSourcePromiseCache.get(normalizedPath)
  if (inFlight) {
    return inFlight
  }

  const request = sharedModelLoader
    .loadAsync(normalizedPath)
    .then((gltf: { scene: THREE.Group; scenes: THREE.Group[] }) => {
      const source = gltf.scene || gltf.scenes[0]
      resolvedModelSourceCache.set(normalizedPath, source)
      return source
    })
    .catch((error: unknown) => {
      modelSourcePromiseCache.delete(normalizedPath)
      throw error
    })

  modelSourcePromiseCache.set(normalizedPath, request)
  return request
}

function preloadModelSource(modelPath: string) {
  void getOrLoadModelSource(modelPath).catch(() => undefined)
}

function getRelatedModelPaths(modelPath: string) {
  const activeOption = MODEL_OPTIONS.find((option) => option.path === modelPath)
  const relatedOptions = activeOption
    ? MODEL_OPTIONS.filter(
        (option) => option.path !== modelPath && option.category === activeOption.category
      )
    : MODEL_OPTIONS.filter((option) => option.path !== modelPath)

  return relatedOptions.slice(0, 3).map((option) => option.path)
}

function scheduleRelatedModelPreload(modelPath: string) {
  if (typeof window === "undefined" || scheduledRelatedPreloads.has(modelPath)) return
  scheduledRelatedPreloads.add(modelPath)

  const relatedPaths = getRelatedModelPaths(modelPath)
  if (!relatedPaths.length) return

  const startPreload = () => {
    for (const relatedPath of relatedPaths) {
      preloadModelSource(relatedPath)
    }
  }

  const idleWindow = window as Window & {
    requestIdleCallback?: (
      callback: () => void,
      options?: {
        timeout: number
      }
    ) => number
  }

  if (typeof idleWindow.requestIdleCallback === "function") {
    idleWindow.requestIdleCallback(startPreload, { timeout: 2500 })
    return
  }

  window.setTimeout(startPreload, 1200)
}

function disposeModelResources(root: THREE.Object3D) {
  root.traverse((child: THREE.Object3D) => {
    if (!(child instanceof THREE.Mesh)) return

    if (Array.isArray(child.material)) {
      child.material.forEach((material: THREE.Material) => material.dispose())
    } else {
      child.material?.dispose()
    }
  })
}

function toColor4(hex: string) {
  const color = new THREE.Color(hex)
  return {
    alpha: 1,
    hex: `#${color.getHexString()}`,
  }
}

function toTransparentColor4(hex: string) {
  const color = new THREE.Color(hex)
  return {
    alpha: 0,
    hex: `#${color.getHexString()}`,
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function parseAnimationPreset(type: string) {
  const legacyFamilyMap: Record<string, string> = {
    "barrel-roll": "multi-axis",
    bounce: "bounce",
    drift: "drift",
    drop: "drop",
    float: "float",
    heartbeat: "pulse",
    hero: "reveal",
    "hover-spin": "float",
    "multi-axis": "multi-axis",
    orbit: "orbit",
    pendulum: "wobble",
    "pulse-spin": "pulse",
    rise: "drift",
    rotation: "spin",
    "slow-reveal": "reveal",
    "snap-turn": "spin",
    spiral: "orbit",
    tilt: "reveal",
    wave: "wobble",
    wobble: "wobble",
    zoom: "pulse",
  }

  const [rawFamily, rawVariant] = type.split("__")
  const parsedVariant = Number.parseInt(rawVariant ?? "1", 10)
  const variantIndex = Number.isFinite(parsedVariant) ? clamp(parsedVariant - 1, 0, 9) : 0
  const family = rawVariant ? rawFamily : (legacyFamilyMap[type] ?? rawFamily)
  const normalized = variantIndex / 9

  return {
    family,
    variantIndex,
    speed: 0.8 + normalized * 0.9,
    tilt: 0.04 + normalized * 0.2,
    travel: 0.03 + normalized * 0.18,
    zoomAmount: 0.03 + normalized * 0.13,
  }
}

function mixHexColors(startHex: string, endHex: string, weight = 0.5) {
  const start = new THREE.Color(startHex)
  const end = new THREE.Color(endHex)
  const t = clamp(weight, 0, 1)

  const mixed = start.clone().lerp(end, t)
  return `#${mixed.getHexString().toUpperCase()}`
}

function isLightHexColor(hex: string) {
  const color = new THREE.Color(hex)
  const luminance = color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722

  return luminance >= 0.82
}

function getGridColors(backgroundHex: string) {
  if (isLightHexColor(backgroundHex)) {
    return {
      major: "#B2BAC5",
      minor: "#CBD2DB",
    }
  }

  return {
    major: mixHexColors(backgroundHex, "#FFFFFF", 0.34),
    minor: mixHexColors(backgroundHex, "#FFFFFF", 0.18),
  }
}

function cloneCameraSnapshot(snapshot: CameraSnapshot): CameraSnapshot {
  return {
    position: snapshot.position.clone(),
    target: snapshot.target.clone(),
  }
}

function cloneViewSnapshot(snapshot: ViewSnapshot): ViewSnapshot {
  return {
    position: snapshot.position.clone(),
    target: snapshot.target.clone(),
    animationId: snapshot.animationId,
  }
}

function cloneViewSnapshots(snapshots: ViewSnapshot[]) {
  return snapshots.map(cloneViewSnapshot)
}

function areCameraSnapshotsEqual(a: CameraSnapshot | null, b: CameraSnapshot | null) {
  if (!a || !b) return false
  return a.position.distanceToSquared(b.position) < 0.000001 && a.target.distanceToSquared(b.target) < 0.000001
}

function areViewSnapshotsEqual(a: ViewSnapshot | null, b: ViewSnapshot | null) {
  if (!a || !b) return false
  return areCameraSnapshotsEqual(a, b) && a.animationId === b.animationId
}

function buildCameraViewSnapshot(defaults: CameraDefaults, viewId: Exclude<CameraViewId, "saved">) {
  const distance = defaults.position.distanceTo(defaults.target)
  const direction = new THREE.Vector3(
    viewId === "front-left" || viewId === "top-left" ? -0.92 : viewId === "front-right" || viewId === "top-right" ? 0.92 : 0,
    viewId === "top-left" || viewId === "top-right" ? 0.95 : viewId === "front" ? 0.16 : 0.24,
    1
  ).normalize()

  return {
    position: defaults.target.clone().add(direction.multiplyScalar(distance)),
    target: defaults.target.clone(),
  } satisfies CameraSnapshot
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

function cloneMeshMaterials(root: THREE.Object3D) {
  root.traverse((child: THREE.Object3D) => {
    if (!(child instanceof THREE.Mesh)) return

    child.castShadow = true
    child.receiveShadow = false
    child.frustumCulled = true

    if (child.geometry) {
      if (!child.geometry.boundingBox) child.geometry.computeBoundingBox()
      if (!child.geometry.boundingSphere) child.geometry.computeBoundingSphere()
    }

    if (Array.isArray(child.material)) {
      child.material = child.material.map((material: THREE.Material) => material.clone())
      return
    }

    if (child.material) {
      child.material = child.material.clone()
    }
  })
}

type MeshBoundsCandidate = {
  box: THREE.Box3
  center: THREE.Vector3
  largestDimension: number
}

function buildMeshBoundsCandidate(mesh: THREE.Mesh) {
  const geometry = mesh.geometry
  if (!geometry) return null

  if (!geometry.boundingBox) {
    geometry.computeBoundingBox()
  }

  const geometryBox = geometry.boundingBox
  if (!geometryBox || geometryBox.isEmpty()) return null

  const worldBox = geometryBox.clone().applyMatrix4(mesh.matrixWorld)
  if (worldBox.isEmpty()) return null

  const size = worldBox.getSize(new THREE.Vector3())
  const largestDimension = Math.max(size.x, size.y, size.z)
  if (!Number.isFinite(largestDimension) || largestDimension <= 0.0001) return null

  return {
    box: worldBox,
    center: worldBox.getCenter(new THREE.Vector3()),
    largestDimension,
  } satisfies MeshBoundsCandidate
}

function collectSceneBounds(root: THREE.Object3D, includePrintSurfaces: boolean) {
  root.updateWorldMatrix(true, true)

  const candidates: MeshBoundsCandidate[] = []

  root.traverse((child: THREE.Object3D) => {
    if (!(child instanceof THREE.Mesh)) return
    if (!child.visible) return

    if (!includePrintSurfaces && (isMainPrintAreaMesh(child) || isCapPrintSurfaceMesh(child))) {
      return
    }

    const candidate = buildMeshBoundsCandidate(child)
    if (!candidate) return
    candidates.push(candidate)
  })

  if (candidates.length === 0) return null

  const sortedDimensions = candidates
    .map((candidate) => candidate.largestDimension)
    .sort((a, b) => a - b)
  const medianDimension = sortedDimensions[Math.floor(sortedDimensions.length / 2)] ?? sortedDimensions[0] ?? 1
  const maxAcceptedDimension = Math.max(medianDimension * 4.5, medianDimension + 0.25)

  const filteredCandidates = candidates.filter(
    (candidate) => candidate.largestDimension <= maxAcceptedDimension
  )
  const effectiveCandidates = filteredCandidates.length > 0 ? filteredCandidates : candidates

  return effectiveCandidates.reduce((box, candidate, index) => {
    if (index === 0) return candidate.box.clone()
    return box.union(candidate.box)
  }, new THREE.Box3())
}

function getFramingBounds(root: THREE.Object3D) {
  // Always include all visible meshes (including print surfaces) for framing —
  // many models have the cylinder body as the print surface mesh, so excluding
  // it produces a tiny box that badly under-estimates the model size.
  const bounds = collectSceneBounds(root, true)
  if (bounds && !bounds.isEmpty()) {
    return bounds
  }
  return new THREE.Box3().setFromObject(root)
}

function computeSceneLayout(object: THREE.Object3D, aspectRatio: number, isMobile = false) {
  object.updateWorldMatrix(true, true)

  const box = getFramingBounds(object)
  const size = box.getSize(new THREE.Vector3())
  const min = box.min.clone()
  const max = box.max.clone()
  const maxDimension = Math.max(size.x, size.y, size.z) || 1
  const modelScale = 2.4 / maxDimension
  const center = min.add(max).multiplyScalar(0.5)

  const modelPosition = new THREE.Vector3(
    -center.x * modelScale,
    -box.min.y * modelScale + MODEL_FLOOR_OFFSET,
    -center.z * modelScale
  )

  const footprintX = Math.max(0.85, size.x * modelScale)
  const footprintZ = Math.max(0.85, size.z * modelScale)
  const receiverSize = Math.max(7.5, Math.max(footprintX, footprintZ) * 4.8)

  const lightHeight = Math.max(4.6, size.y * modelScale * 3.2)
  const lightDistance = Math.max(4.2, Math.max(size.x, size.z) * modelScale * 2.4)
  const lightPosition = new THREE.Vector3(lightDistance, lightHeight, lightDistance)
  const lightFrustumSize = Math.max(6, Math.max(size.x, size.y, size.z) * modelScale * 4.8)

  const modelHeight = Math.max(0.4, size.y * modelScale)
  const maxHorizontal = Math.max(size.x, size.z) * modelScale

  // Camera target: true vertical center of the model so it is always centered on screen
  const targetY = modelHeight * 0.5

  // Half-extents from the model center used to drive the fit distance
  const halfHeight = modelHeight * 0.5
  const halfHorizontal = Math.max(0.2, maxHorizontal * 0.5)

  // Proper perspective-FOV fitting: how far back must the camera be to see the full model?
  //   visible half-height at distance d  = d * tan(fov/2)
  //   visible half-width  at distance d  = d * tan(fov/2) * aspectRatio
  // Solving for d: d = halfExtent / tan(fov/2)
  const tangentHalfFov = Math.tan((CAMERA_FOV * Math.PI) / 360)
  const heightFitDist = halfHeight / tangentHalfFov
  const widthFitDist = halfHorizontal / (tangentHalfFov * Math.max(aspectRatio, 0.1))
  const fitDistance = Math.max(heightFitDist, widthFitDist)

  // Generous padding so model always has clear breathing room
  const distance = fitDistance * (isMobile ? 2.6 : 2.4)

  // Slight elevation above model center for a natural 3D perspective angle,
  // but not so much that the model drifts off-center in the viewport.
  const azimuth = (28 * Math.PI) / 180
  const cameraPosition = new THREE.Vector3(
    Math.sin(azimuth) * distance,
    targetY + distance * 0.12,
    Math.cos(azimuth) * distance
  )

  const framingRadius = Math.max(halfHeight, halfHorizontal)

  return {
    cameraMaxDistance: framingRadius * 8,
    cameraMinDistance: Math.max(0.3, framingRadius * 0.8),
    cameraPosition,
    cameraTarget: new THREE.Vector3(0, targetY, 0),
    lightFrustumSize,
    lightPosition,
    modelPosition,
    modelScale,
    receiverSize,
  } satisfies SceneLayout
}

function applyRendererClearColor(renderer: THREE.WebGLRenderer, spec: ClearSpec) {
  renderer.setClearColor(spec.hex, spec.alpha)
}

function SceneContents({
  animationActiveRef,
  autoRotate,
  cameraTransitionRef,
  controlsRef,
  gridColors,
  interactionMode,
  isMobile,
  layout,
  lightRef,
  model,
  onControlsInteractionEnd,
  onControlsInteractionStart,
  autoPrintRotationAnimatedRef,
  autoPrintRotationRef,
  rotationRef,
  shadowReceiverRef,
  zoomRef,
}: {
  animationActiveRef: React.RefObject<{ type: string; startTime: number } | null>
  autoRotate: boolean
  cameraTransitionRef: React.RefObject<CameraTransition | null>
  controlsRef: React.RefObject<ThreeOrbitControls | null>
  gridColors: { major: string; minor: string }
  interactionMode: InteractionMode
  isMobile: boolean
  layout: SceneLayout | null
  lightRef: React.RefObject<THREE.DirectionalLight | null>
  model: THREE.Object3D | null
  onControlsInteractionEnd: () => void
  onControlsInteractionStart: () => void
  autoPrintRotationAnimatedRef: React.RefObject<number>
  autoPrintRotationRef: React.RefObject<number>
  rotationRef: React.RefObject<number>
  shadowReceiverRef: React.RefObject<THREE.Mesh | null>
  zoomRef: React.RefObject<number>
}) {
  const gridRef = useRef<THREE.GridHelper | null>(null)
  const rotationGroupRef = useRef<THREE.Group | null>(null)
  const zoomGroupRef = useRef<THREE.Group | null>(null)
  const lightTargetRef = useRef(new THREE.Object3D())
  const cachedAnimTypeRef = useRef<string | null>(null)
  const cachedAnimPresetRef = useRef<ReturnType<typeof parseAnimationPreset> | null>(null)
  const { camera, gl, invalidate } = useThree()

  useFrame(() => {
    const rotationGroup = rotationGroupRef.current
    const zoomGroup = zoomGroupRef.current
    const controls = controlsRef.current
    const keyLight = lightRef.current
    const shadowReceiver = shadowReceiverRef.current

    if (!rotationGroup || !zoomGroup || !layout) {
      controls?.update()
      invalidate()
      return
    }

    const anim = animationActiveRef.current
    const isCameraTransitioning = Boolean(cameraTransitionRef.current)
    const needsContinuousRender = Boolean(anim) || autoRotate || isCameraTransitioning
    const autoFacingDelta = autoPrintRotationRef.current - autoPrintRotationAnimatedRef.current
    autoPrintRotationAnimatedRef.current += autoFacingDelta * 0.1
    const baseRotY = ((rotationRef.current + autoPrintRotationAnimatedRef.current) * Math.PI) / 180
    const baseZoom = zoomRef.current

    if (anim) {
      const t = (performance.now() - anim.startTime) / 1000
      if (anim.type !== cachedAnimTypeRef.current) {
        cachedAnimPresetRef.current = parseAnimationPreset(anim.type)
        cachedAnimTypeRef.current = anim.type
      }
      const preset = cachedAnimPresetRef.current!

      switch (preset.family) {
        case "spin":
          rotationGroup.rotation.y = baseRotY + t * preset.speed * 0.72
          rotationGroup.rotation.x = 0
          rotationGroup.rotation.z = 0
          rotationGroup.position.x = 0
          rotationGroup.position.y = 0
          zoomGroup.scale.setScalar(baseZoom * (1 + Math.sin(t * preset.speed * 0.6) * preset.zoomAmount * 0.15))
          break
        case "multi-axis":
          rotationGroup.rotation.y = baseRotY + t * preset.speed * 0.56
          rotationGroup.rotation.x = Math.sin(t * preset.speed * 1.3) * preset.tilt
          rotationGroup.rotation.z = Math.cos(t * preset.speed) * preset.tilt * 0.55
          rotationGroup.position.x = 0
          rotationGroup.position.y = 0
          zoomGroup.scale.setScalar(baseZoom)
          break
        case "float":
          rotationGroup.rotation.y = baseRotY + t * preset.speed * 0.18
          rotationGroup.rotation.x = Math.sin(t * preset.speed * 0.8) * preset.tilt * 0.35
          rotationGroup.rotation.z = 0
          rotationGroup.position.x = 0
          rotationGroup.position.y = Math.sin(t * preset.speed * 0.85) * preset.travel * 0.7
          zoomGroup.scale.setScalar(baseZoom)
          break
        case "pulse": {
          const pulse = (Math.sin(t * preset.speed * 2.1) + 1) / 2
          rotationGroup.rotation.y = baseRotY + t * preset.speed * 0.28
          rotationGroup.rotation.x = 0
          rotationGroup.rotation.z = 0
          rotationGroup.position.x = 0
          rotationGroup.position.y = 0
          zoomGroup.scale.setScalar(baseZoom * (1 + pulse * preset.zoomAmount))
          break
        }
        case "drop": {
          const dropDuration = Math.max(0.45, 1.2 - preset.variantIndex * 0.05)
          const ease = Math.min(t / dropDuration, 1)
          const landing = 1 - Math.pow(1 - ease, 3)
          const bounceT = t - dropDuration
          const bounce = bounceT > 0 ? Math.sin(bounceT * (8 + preset.variantIndex * 0.4)) * Math.exp(-bounceT * 4.8) * preset.travel : 0
          rotationGroup.rotation.y = baseRotY + Math.sin(t * preset.speed * 0.7) * preset.tilt * 0.4
          rotationGroup.rotation.x = 0
          rotationGroup.rotation.z = 0
          rotationGroup.position.x = 0
          rotationGroup.position.y = -2.2 * (1 - landing) + bounce
          zoomGroup.scale.setScalar(baseZoom)
          break
        }
        case "orbit":
          rotationGroup.rotation.y = baseRotY + t * preset.speed * 0.48
          rotationGroup.rotation.x = Math.sin(t * preset.speed * 0.9) * preset.tilt * 0.4
          rotationGroup.rotation.z = 0
          rotationGroup.position.x = Math.sin(t * preset.speed * 0.7) * preset.travel
          rotationGroup.position.y = Math.cos(t * preset.speed * 0.7) * preset.travel * 0.55
          zoomGroup.scale.setScalar(baseZoom)
          break
        case "wobble":
          rotationGroup.rotation.y = baseRotY + Math.sin(t * preset.speed * 0.85) * preset.tilt * 1.8
          rotationGroup.rotation.x = Math.sin(t * preset.speed * 1.6) * preset.tilt
          rotationGroup.rotation.z = Math.cos(t * preset.speed * 1.4) * preset.tilt * 0.75
          rotationGroup.position.x = Math.sin(t * preset.speed * 1.1) * preset.travel * 0.35
          rotationGroup.position.y = Math.cos(t * preset.speed) * preset.travel * 0.18
          zoomGroup.scale.setScalar(baseZoom)
          break
        case "reveal": {
          const progress = Math.min(t / (2.2 + preset.variantIndex * 0.12), 1)
          const ease = 1 - Math.pow(1 - progress, 3)
          rotationGroup.rotation.y = baseRotY - (1 - ease) * (0.4 + preset.tilt)
          rotationGroup.rotation.x = (1 - ease) * preset.tilt
          rotationGroup.rotation.z = 0
          rotationGroup.position.x = 0
          rotationGroup.position.y = (1 - ease) * -(0.15 + preset.travel * 0.7)
          zoomGroup.scale.setScalar(baseZoom * (0.86 + ease * (0.14 + preset.zoomAmount * 0.2)))
          break
        }
        case "bounce": {
          const bounce = Math.abs(Math.sin(t * preset.speed * 2.5)) * (0.12 + preset.travel * 0.85)
          rotationGroup.rotation.y = baseRotY + Math.sin(t * preset.speed) * preset.tilt * 0.8
          rotationGroup.rotation.x = 0
          rotationGroup.rotation.z = 0
          rotationGroup.position.x = 0
          rotationGroup.position.y = bounce
          zoomGroup.scale.setScalar(baseZoom * (1 + bounce * 0.28))
          break
        }
        case "drift":
          rotationGroup.rotation.y = baseRotY + Math.sin(t * preset.speed * 0.75) * preset.tilt * 1.3
          rotationGroup.rotation.x = 0
          rotationGroup.rotation.z = Math.cos(t * preset.speed * 0.9) * preset.tilt * 0.28
          rotationGroup.position.x = Math.sin(t * preset.speed * 0.65) * preset.travel * 1.05
          rotationGroup.position.y = Math.cos(t * preset.speed * 0.8) * preset.travel * 0.25
          zoomGroup.scale.setScalar(baseZoom * (1 + Math.sin(t * preset.speed * 0.45) * preset.zoomAmount * 0.18))
          break
        default:
          rotationGroup.rotation.y = baseRotY
          rotationGroup.rotation.x = 0
          rotationGroup.rotation.z = 0
          rotationGroup.position.x = 0
          rotationGroup.position.y = 0
          zoomGroup.scale.setScalar(baseZoom)
          break
      }
    } else {
      rotationGroup.rotation.y = baseRotY
      rotationGroup.rotation.x = 0
      rotationGroup.rotation.z = 0
      rotationGroup.position.x = 0
      rotationGroup.position.y = 0
      zoomGroup.scale.setScalar(baseZoom)
    }

    if (keyLight) {
      keyLight.position.copy(layout.lightPosition)
      const shadowCamera = keyLight.shadow.camera as THREE.OrthographicCamera
      shadowCamera.left = -layout.lightFrustumSize
      shadowCamera.right = layout.lightFrustumSize
      shadowCamera.top = layout.lightFrustumSize
      shadowCamera.bottom = -layout.lightFrustumSize
      shadowCamera.near = 0.1
      shadowCamera.far = Math.max(14, layout.lightPosition.y * 3.6)
      shadowCamera.updateProjectionMatrix()
      lightTargetRef.current.position.set(0, 0, 0)
      lightTargetRef.current.updateMatrixWorld()
    }

    if (shadowReceiver) {
      shadowReceiver.position.set(0, SHADOW_Y, 0)
      shadowReceiver.scale.set(layout.receiverSize, layout.receiverSize, 1)
      shadowReceiver.visible = true
    }

    const cameraTransition = cameraTransitionRef.current
    if (cameraTransition && controls) {
      const progress = clamp((performance.now() - cameraTransition.startTime) / cameraTransition.durationMs, 0, 1)
      const easedProgress = 1 - Math.pow(1 - progress, 3)

      camera.position.lerpVectors(cameraTransition.fromPosition, cameraTransition.toPosition, easedProgress)
      controls.target.lerpVectors(cameraTransition.fromTarget, cameraTransition.toTarget, easedProgress)
      camera.updateProjectionMatrix()

      if (progress >= 1) {
        camera.position.copy(cameraTransition.toPosition)
        controls.target.copy(cameraTransition.toTarget)
        cameraTransitionRef.current = null
        controls.enabled = true
        cameraTransition.onComplete?.()
      }
    }

    controls?.update()

    if (needsContinuousRender) {
      invalidate()
    }
  })

  useEffect(() => {
    const controls = new ThreeOrbitControls(camera, gl.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.minPolarAngle = 0.35
    controls.maxPolarAngle = 1.45
    // Native OrbitControls zoom: magnitude-aware dolly, cursor anchoring, and touch pinch.
    // Wheel / trackpad / Ctrl·Cmd+wheel / pinch all zoom toward the pointer.
    controls.enableZoom = true
    controls.zoomToCursor = true
    controls.zoomSpeed = 0.9
    const invalidateOnControlsChange = () => invalidate()
    controls.addEventListener("start", onControlsInteractionStart)
    controls.addEventListener("end", onControlsInteractionEnd)
    controls.addEventListener("change", invalidateOnControlsChange)
    controlsRef.current = controls

    // Escape hatch for embeds: Shift+wheel scrolls the host page instead of zooming.
    const handleWheel = (event: WheelEvent) => {
      const wantsPageScroll = event.shiftKey && !event.ctrlKey && !event.metaKey
      if (!wantsPageScroll) return

      event.preventDefault()
      event.stopImmediatePropagation()

      if (typeof window !== "undefined" && window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            type: "packthc:wheelScroll",
            deltaX: event.deltaX,
            deltaY: event.deltaY,
          },
          "*"
        )
        return
      }

      window.scrollBy({ left: event.deltaX, top: event.deltaY })
    }

    gl.domElement.addEventListener("wheel", handleWheel, { passive: false, capture: true })

    return () => {
      gl.domElement.removeEventListener("wheel", handleWheel, { capture: true })
      controls.removeEventListener("start", onControlsInteractionStart)
      controls.removeEventListener("end", onControlsInteractionEnd)
      controls.removeEventListener("change", invalidateOnControlsChange)
      controls.dispose()
      controlsRef.current = null
    }
  }, [camera, controlsRef, gl.domElement, invalidate, onControlsInteractionEnd, onControlsInteractionStart])

  useEffect(() => {
    const controls = controlsRef.current
    if (!controls) return

    if (isMobile) {
      controls.enableRotate = true
      controls.enablePan = true
      controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE
      controls.mouseButtons.RIGHT = THREE.MOUSE.PAN
      controls.touches.ONE = THREE.TOUCH.ROTATE
      controls.touches.TWO = THREE.TOUCH.DOLLY_PAN
      controls.update()
      return
    }

    const isRotateMode = interactionMode === "rotate"

    controls.enableRotate = isRotateMode
    controls.enablePan = !isRotateMode
    controls.mouseButtons.LEFT = isRotateMode ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN
    controls.mouseButtons.RIGHT = isRotateMode ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE
    controls.touches.ONE = isRotateMode ? THREE.TOUCH.ROTATE : THREE.TOUCH.PAN
    controls.touches.TWO = isRotateMode ? THREE.TOUCH.DOLLY_PAN : THREE.TOUCH.DOLLY_ROTATE
    controls.update()
  }, [interactionMode, isMobile])

  useEffect(() => {
    const controls = controlsRef.current
    if (!controls) return

    controls.autoRotate = autoRotate
    controls.autoRotateSpeed = 1.1
    controls.update()
    invalidate()
  }, [autoRotate, controlsRef, invalidate])

  useEffect(() => {
    const controls = controlsRef.current
    if (!layout || !controls) return

    controls.target.copy(layout.cameraTarget)
    controls.minDistance = layout.cameraMinDistance
    controls.maxDistance = layout.cameraMaxDistance
    controls.update()
  }, [controlsRef, layout])

  useEffect(() => {
    const grid = gridRef.current
    if (!grid) return

    const materials = Array.isArray(grid.material) ? grid.material : [grid.material]
    materials.forEach((material) => {
      material.transparent = true
      material.opacity = 0.72
      material.needsUpdate = true
    })
  }, [])

  return (
    <>
      <primitive object={lightTargetRef.current} />
      <hemisphereLight args={["#ffffff", "#f0f2f7", 1.02]} />
      <hemisphereLight args={["#ffffff", "#f7f7fa", 0.16]} position={[0.35, 0.95, 0.45]} />
      <directionalLight
        castShadow
        intensity={1.95}
        position={layout ? layout.lightPosition.toArray() : [4, 6, 4]}
        ref={lightRef}
        shadow-bias={-0.0002}
        shadow-mapSize-height={isMobile ? 768 : 1024}
        shadow-mapSize-width={isMobile ? 768 : 1024}
        target={lightTargetRef.current}
      />
      <directionalLight intensity={0.42} position={[-3, 2, -2]} />
      <gridHelper
        args={[24, 24, gridColors.major, gridColors.minor]}
        position={[0, -0.002, 0]}
        ref={gridRef}
      />
      <group ref={zoomGroupRef}>
        <mesh
          receiveShadow
          ref={shadowReceiverRef}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <planeGeometry args={[1, 1]} />
          <shadowMaterial opacity={0.18} transparent />
        </mesh>
        <group ref={rotationGroupRef}>
          {model && layout ? (
            <primitive
              object={model}
              position={layout.modelPosition.toArray()}
              scale={layout.modelScale}
            />
          ) : null}
        </group>
      </group>
    </>
  )
}

function DemandRenderInvalidator({ dependencies }: { dependencies: readonly unknown[] }) {
  const { invalidate } = useThree()

  useEffect(() => {
    invalidate()
    // The dependency list is intentionally passed by the caller so scene-level
    // invalidation stays explicit as editor controls evolve.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invalidate, ...dependencies])

  return null
}

export function MockupCanvas({
  labelImage,
  modelPath,
  printTextureCanvas,
  printTextureVersion,
  capPrintTextureCanvas,
  capPrintTextureVersion,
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
  rotation,
  zoom,
  onRotationChange,
  onZoomChange,
  onResetView,
  onPrintSurfaceInfoChange,
  onAnimationChange,
  exportRef,
  isMobile = false,
  isMobilePanelOpen = false,
}: MockupCanvasProps) {
  void isMobilePanelOpen

  const containerRef = useRef<HTMLDivElement>(null)
  const glRef = useRef<THREE.WebGLRenderer | null>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const controlsRef = useRef<ThreeOrbitControls | null>(null)
  const lightRef = useRef<THREE.DirectionalLight | null>(null)
  const shadowReceiverRef = useRef<THREE.Mesh | null>(null)
  const environmentRef = useRef<{ dispose: () => void; texture: THREE.Texture } | null>(null)
  const defaultCameraStateRef = useRef<CameraDefaults>({
    position: new THREE.Vector3(0, 1.25, 4.5),
    target: new THREE.Vector3(0, 0.5, 0),
  })
  const animationActiveRef = useRef<{ type: string; startTime: number } | null>(null)
  const onAnimationChangeRef = useRef(onAnimationChange)
  const cameraTransitionRef = useRef<CameraTransition | null>(null)
  const viewHistoryRef = useRef<ViewSnapshot[]>([])
  const viewRedoRef = useRef<ViewSnapshot[]>([])
  const cameraInteractionStartRef = useRef<ViewSnapshot | null>(null)
  const lastLayoutModelKeyRef = useRef<string | null>(null)
  const currentClearSpecRef = useRef<ClearSpec>(toColor4(BACKGROUND_PRESETS.studio.color))
  const exportRenderStateRef = useRef<ExportRenderState | null>(null)
  const overriddenClearSpecRef = useRef<ClearSpec | null>(null)
  const savedViewRef = useRef<CameraSnapshot | null>(null)
  const savedClearSpecRef = useRef<ClearSpec | null>(null)
  const zoomRef = useRef(zoom)
  const rotationRef = useRef(rotation)
  const autoPrintRotationRef = useRef(0)
  const autoPrintRotationAnimatedRef = useRef(0)
  const [autoRotate, setAutoRotate] = useState(false)
  const [canRedoView, setCanRedoView] = useState(false)
  const [canUndoView, setCanUndoView] = useState(false)
  const [hasSavedView, setHasSavedView] = useState(false)
  const [interactionMode, setInteractionMode] = useState<InteractionMode>("rotate")
  const [isCameraTransitioning, setIsCameraTransitioning] = useState(false)
  const [isViewsPanelOpen, setIsViewsPanelOpen] = useState(false)
  const [viewportSize, setViewportSize] = useState<{ height: number; width: number } | null>(null)
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading")
  const [sceneReady, setSceneReady] = useState(false)
  const [modelInstance, setModelInstance] = useState<THREE.Object3D | null>(null)
  const [activeModelPath, setActiveModelPath] = useState(modelPath)
  const modelInstanceRef = useRef<THREE.Object3D | null>(null)
  const lastViewportSizeRef = useRef<{ width: number; height: number }>({ width: 0, height: 0 })
  const stableViewportSizeRef = useRef<{ width: number; height: number } | null>(null)
  const viewportStabilizeTimeoutRef = useRef<number | null>(null)
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const [webglStatus, setWebglStatus] = useState<"ready" | "lost" | "restoring">("ready")

  const backgroundPreset = useMemo(
    () =>
      getBackgroundPreset(
        selectedBackground,
        customBackgroundColor,
        customGradientStart,
        customGradientEnd
      ),
    [customBackgroundColor, customGradientEnd, customGradientStart, selectedBackground]
  )
  const gridColors = useMemo(
    () => getGridColors(backgroundPreset.color),
    [backgroundPreset.color]
  )
  const hasMeasuredViewport =
    (viewportSize?.width ?? 0) >= 32 && (viewportSize?.height ?? 0) >= 32

  const clearSpec = useMemo(() => {
    const hasGradientBackdrop =
      selectedBackground === "custom-gradient" && !!customGradientStart && !!customGradientEnd

    return backgroundImage || hasGradientBackdrop
      ? toTransparentColor4(backgroundPreset.color)
      : toColor4(backgroundPreset.color)
  }, [
    backgroundImage,
    backgroundPreset.color,
    customGradientEnd,
    customGradientStart,
    selectedBackground,
  ])

  const layout = useMemo(() => {
    if (!modelInstance || !viewportSize || !hasMeasuredViewport) return null
    const aspectRatio = viewportSize.width / Math.max(viewportSize.height, 1)
    return computeSceneLayout(modelInstance, aspectRatio || 1, isMobile)
  }, [hasMeasuredViewport, isMobile, modelInstance, viewportSize])

  const syncViewHistoryState = useCallback(() => {
    setCanUndoView(viewHistoryRef.current.length > 1)
    setCanRedoView(viewRedoRef.current.length > 0)
  }, [])

  useEffect(() => {
    onAnimationChangeRef.current = onAnimationChange
  }, [onAnimationChange])

  const replaceViewHistory = useCallback(
    (history: ViewSnapshot[], redo: ViewSnapshot[]) => {
      viewHistoryRef.current = cloneViewSnapshots(history)
      viewRedoRef.current = cloneViewSnapshots(redo)
      syncViewHistoryState()
    },
    [syncViewHistoryState]
  )

  const readCurrentCameraSnapshot = useCallback(() => {
    const camera = cameraRef.current
    const controls = controlsRef.current
    if (!camera || !controls) return null

    return {
      position: camera.position.clone(),
      target: controls.target.clone(),
    } satisfies CameraSnapshot
  }, [])

  const readCurrentViewSnapshot = useCallback(() => {
    const cameraSnapshot = readCurrentCameraSnapshot()
    if (!cameraSnapshot) return null

    return {
      ...cameraSnapshot,
      animationId: animationActiveRef.current?.type ?? null,
    } satisfies ViewSnapshot
  }, [readCurrentCameraSnapshot])

  const notifyAnimationChange = useCallback((animationId: string | null) => {
    onAnimationChangeRef.current?.(animationId)
  }, [])

  const applyAnimationState = useCallback(
    (animationId: string | null) => {
      const currentId = animationActiveRef.current?.type ?? null
      if (currentId === animationId) {
        if (animationId) {
          animationActiveRef.current = { type: animationId, startTime: performance.now() }
          invalidate()
        }
        return
      }

      if (animationId) {
        animationActiveRef.current = { type: animationId, startTime: performance.now() }
      } else {
        animationActiveRef.current = null
      }

      notifyAnimationChange(animationId)
      invalidate()
    },
    [notifyAnimationChange]
  )

  const applyCameraSnapshotInstant = useCallback((snapshot: CameraSnapshot) => {
    const camera = cameraRef.current
    const controls = controlsRef.current
    if (!camera || !controls) return

    camera.position.copy(snapshot.position)
    controls.target.copy(snapshot.target)
    camera.updateProjectionMatrix()
    controls.update()
  }, [])

  const initializeViewHistory = useCallback(
    (snapshot: ViewSnapshot) => {
      replaceViewHistory([snapshot], [])
    },
    [replaceViewHistory]
  )

  const pushViewHistory = useCallback(
    (snapshot: ViewSnapshot) => {
      const lastSnapshot = viewHistoryRef.current.at(-1) ?? null
      if (areViewSnapshotsEqual(lastSnapshot, snapshot)) return

      const nextHistory = [...viewHistoryRef.current, cloneViewSnapshot(snapshot)].slice(-CAMERA_HISTORY_LIMIT)
      replaceViewHistory(nextHistory, [])
    },
    [replaceViewHistory]
  )

  const animateToCameraSnapshot = useCallback(
    (snapshot: CameraSnapshot, recordHistory = true) => {
      const controls = controlsRef.current
      const currentSnapshot = readCurrentCameraSnapshot()

      if (
        !controls ||
        !currentSnapshot ||
        cameraTransitionRef.current ||
        areCameraSnapshotsEqual(currentSnapshot, snapshot)
      ) {
        return
      }

      controls.enabled = false
      setAutoRotate(false)
      setIsCameraTransitioning(true)
      cameraTransitionRef.current = {
        durationMs: 520,
        fromPosition: currentSnapshot.position.clone(),
        fromTarget: currentSnapshot.target.clone(),
        onComplete: () => {
          setIsCameraTransitioning(false)
          if (recordHistory) {
            pushViewHistory({
              position: snapshot.position.clone(),
              target: snapshot.target.clone(),
              animationId: animationActiveRef.current?.type ?? null,
            })
          }
        },
        startTime: performance.now(),
        toPosition: snapshot.position.clone(),
        toTarget: snapshot.target.clone(),
      }
      invalidate()
    },
    [pushViewHistory, readCurrentCameraSnapshot]
  )

  const applyViewSnapshot = useCallback(
    (snapshot: ViewSnapshot) => {
      const currentCamera = readCurrentCameraSnapshot()
      applyAnimationState(snapshot.animationId)

      if (!currentCamera || areCameraSnapshotsEqual(currentCamera, snapshot)) {
        applyCameraSnapshotInstant(snapshot)
        invalidate()
        return
      }

      animateToCameraSnapshot(snapshot, false)
    },
    [animateToCameraSnapshot, applyAnimationState, applyCameraSnapshotInstant, readCurrentCameraSnapshot]
  )

  const applyClearSpec = useCallback((spec: ClearSpec) => {
    currentClearSpecRef.current = spec
    if (glRef.current) {
      applyRendererClearColor(glRef.current, spec)
    }
  }, [])

  const setExportSize = useCallback((width: number, height: number) => {
    const renderer = glRef.current
    const camera = cameraRef.current
    if (!renderer || !camera) return

    if (!exportRenderStateRef.current) {
      exportRenderStateRef.current = {
        aspect: camera.aspect,
        pixelRatio: renderer.getPixelRatio(),
        size: renderer.getSize(new THREE.Vector2()),
      }
    }

    renderer.setPixelRatio(1)
    renderer.setSize(width, height, false)
    camera.aspect = width / Math.max(height, 1)
    camera.updateProjectionMatrix()
    controlsRef.current?.update()
    renderer.render(sceneRef.current!, camera)
  }, [])

  const restoreExportSize = useCallback(() => {
    const renderer = glRef.current
    const camera = cameraRef.current
    const exportState = exportRenderStateRef.current
    if (!renderer || !camera || !exportState) return

    renderer.setPixelRatio(exportState.pixelRatio)
    renderer.setSize(exportState.size.x, exportState.size.y, false)
    camera.aspect = exportState.aspect
    camera.updateProjectionMatrix()
    controlsRef.current?.update()
    renderer.render(sceneRef.current!, camera)
    exportRenderStateRef.current = null
  }, [])

  useEffect(() => {
    modelInstanceRef.current = modelInstance
  }, [modelInstance])

  useLayoutEffect(() => {
    const element = containerRef.current
    if (!element) return

    const updateSize = () => {
      const rect = element.getBoundingClientRect()
      const nextWidth = Math.round(rect.width)
      const nextHeight = Math.round(rect.height)

      if (nextWidth < 32 || nextHeight < 32) {
        return
      }

      const newSize = {
        height: nextHeight,
        width: nextWidth,
      }

      // Only update if size actually changed
      if (
        newSize.width === lastViewportSizeRef.current.width &&
        newSize.height === lastViewportSizeRef.current.height
      ) {
        return
      }

      lastViewportSizeRef.current = newSize

      // Update renderer and camera when size changes
      if (glRef.current && cameraRef.current && sceneRef.current) {
        try {
          glRef.current.setPixelRatio(getRendererDpr(isMobile))
          glRef.current.setSize(newSize.width, newSize.height, false)
          cameraRef.current.aspect = newSize.width / Math.max(newSize.height, 1)
          cameraRef.current.updateProjectionMatrix()
          // Force a render after size update
          glRef.current.render(sceneRef.current, cameraRef.current)
        } catch (error) {
          console.warn("Error updating canvas size:", error)
        }
      }

      if (!stableViewportSizeRef.current) {
        stableViewportSizeRef.current = newSize
        setViewportSize(newSize)
        return
      }

      if (viewportStabilizeTimeoutRef.current !== null) {
        window.clearTimeout(viewportStabilizeTimeoutRef.current)
      }

      viewportStabilizeTimeoutRef.current = window.setTimeout(() => {
        stableViewportSizeRef.current = newSize
        setViewportSize((current) => {
          if (current && current.width === newSize.width && current.height === newSize.height) {
            return current
          }
          return newSize
        })
        viewportStabilizeTimeoutRef.current = null
      }, 60)
    }

    updateSize()

    // Use ResizeObserver for container changes
    const observer = new ResizeObserver(updateSize)
    observer.observe(element)

    // Add window resize listener for dev tools and viewport changes
    let resizeTimeout: NodeJS.Timeout | null = null
    const handleWindowResize = () => {
      if (resizeTimeout) clearTimeout(resizeTimeout)
      resizeTimeout = setTimeout(() => {
        updateSize()
      }, 100)
    }
    window.addEventListener("resize", handleWindowResize)

    return () => {
      observer.disconnect()
      window.removeEventListener("resize", handleWindowResize)
      if (resizeTimeout) clearTimeout(resizeTimeout)
      if (viewportStabilizeTimeoutRef.current !== null) {
        window.clearTimeout(viewportStabilizeTimeoutRef.current)
        viewportStabilizeTimeoutRef.current = null
      }
    }
  }, [isMobile])

  useEffect(() => {
    applyClearSpec(overriddenClearSpecRef.current ?? clearSpec)
  }, [applyClearSpec, clearSpec])

  // Trigger camera update when layout changes due to viewport resize
  useEffect(() => {
    if (!cameraRef.current || !layout) return
    cameraRef.current.updateProjectionMatrix()
  }, [layout])

  useEffect(() => {
    return () => {
      environmentRef.current?.dispose()
      environmentRef.current = null
    }
  }, [])

  useEffect(() => {
    preloadModelSource(modelPath)
    scheduleRelatedModelPreload(modelPath)
  }, [modelPath])

  useEffect(() => {
    let cancelled = false
    const normalizedPath = normalizeModelAssetPath(modelPath)
    const hasWarmCache = resolvedModelSourceCache.has(normalizedPath)

    // Only show the full loading spinner for cold-cache fetches.
    // When the GLB source is already in memory switching is near-instant, so
    // keeping the current model visible until the swap is ready avoids the
    // jarring "Loading 3D preview..." flash on every variant switch.
    if (!hasWarmCache) {
      setLoadState("loading")
    }

    void getOrLoadModelSourceWithFallback(modelPath)
      .then(async ({ source, resolvedPath, usedFallback }) => {
        if (cancelled) return

        if (usedFallback) {
          console.warn(`Resolved missing model path "${modelPath}" to "${resolvedPath}".`)
        }

        const instance = cloneSkeleton(source)
        cloneMeshMaterials(instance)
        onPrintSurfaceInfoChange?.(getPrintSurfaceInfo(instance, resolvedPath))
        autoPrintRotationAnimatedRef.current = 0
        autoPrintRotationRef.current = getPrintAreaFacingRotationDegrees(instance, resolvedPath)
        applyMaterialOverrides(
          instance,
          resolvedPath,
          productColor,
          selectedMaterial,
          labelFinishes,
          extraFinishes,
          stickerMaterials,
          Boolean(printTextureCanvas),
          Boolean(capPrintTextureCanvas)
        )
        applyPrintTexture(instance, printTextureCanvas, resolvedPath)
        applyCapPrintTexture(instance, capPrintTextureCanvas ?? null)
        applyMaterialOverrides(
          instance,
          resolvedPath,
          productColor,
          selectedMaterial,
          labelFinishes,
          extraFinishes,
          stickerMaterials,
          Boolean(printTextureCanvas),
          Boolean(capPrintTextureCanvas)
        )
        if (glRef.current && sceneRef.current && cameraRef.current) {
          await glRef.current.compileAsync(instance, cameraRef.current, sceneRef.current).catch(() => undefined)
        }
        if (cancelled) {
          disposeModelResources(instance)
          return
        }
        setModelInstance((previous) => {
          if (previous) {
            disposeModelResources(previous)
          }
          return instance
        })
        setActiveModelPath(resolvedPath)
        setLoadState("ready")
      })
      .catch((error: unknown) => {
        if (cancelled) return
        console.error("Unable to load Three.js model preview.", error)
        autoPrintRotationAnimatedRef.current = 0
        autoPrintRotationRef.current = 0
        setLoadState("error")
      })

    return () => {
      cancelled = true
    }
  }, [
    modelPath,
    onPrintSurfaceInfoChange,
  ])

  useEffect(() => {
    if (!modelInstance) return
    applyPrintTexture(modelInstance, printTextureCanvas, activeModelPath)
    applyCapPrintTexture(modelInstance, capPrintTextureCanvas ?? null)
    applyMaterialOverrides(
      modelInstance,
      activeModelPath,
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
    activeModelPath,
    modelInstance,
    printTextureCanvas,
    printTextureVersion,
    productColor,
    selectedMaterial,
    stickerMaterials,
  ])

  useLayoutEffect(() => {
    if (!layout || !cameraRef.current || !viewportSize) return

    const camera = cameraRef.current
    const controls = controlsRef.current
    const layoutModelKey = `${activeModelPath}:${isMobile ? "mobile" : "desktop"}`
    const shouldResetForModelChange = lastLayoutModelKeyRef.current !== layoutModelKey
    const shouldResetToDefaultView = shouldResetForModelChange || viewHistoryRef.current.length <= 1

    if (shouldResetToDefaultView) {
      camera.position.copy(layout.cameraPosition)
      if (controls) {
        controls.target.copy(layout.cameraTarget)
      }
    } else if (controls) {
      const currentOffset = camera.position.clone().sub(controls.target)
      const currentSpherical = new THREE.Spherical().setFromVector3(currentOffset)
      const previousDefaultDistance = defaultCameraStateRef.current.position.distanceTo(
        defaultCameraStateRef.current.target
      )
      const desiredDistance = layout.cameraPosition.distanceTo(layout.cameraTarget)
      const relativeZoom = previousDefaultDistance > 0 ? currentSpherical.radius / previousDefaultDistance : 1

      currentSpherical.radius = clamp(
        desiredDistance * clamp(relativeZoom, 0.6, 2.4),
        layout.cameraMinDistance,
        layout.cameraMaxDistance
      )

      controls.target.copy(layout.cameraTarget)
      const nextOffset = new THREE.Vector3().setFromSpherical(currentSpherical)
      camera.position.copy(layout.cameraTarget.clone().add(nextOffset))
    }

    camera.near = Math.max(0.01, layout.cameraPosition.length() / 100)
    camera.far = layout.cameraPosition.length() * 100
    camera.fov = CAMERA_FOV
    camera.aspect = viewportSize.width / Math.max(viewportSize.height, 1)
    camera.updateProjectionMatrix()

    defaultCameraStateRef.current = {
      position: layout.cameraPosition.clone(),
      target: layout.cameraTarget.clone(),
    }

    if (controls) {
      controls.minDistance = layout.cameraMinDistance
      controls.maxDistance = layout.cameraMaxDistance
      controls.update()
    }

    if (shouldResetForModelChange) {
      animationActiveRef.current = null
      notifyAnimationChange(null)
      initializeViewHistory({
        position: defaultCameraStateRef.current.position.clone(),
        target: defaultCameraStateRef.current.target.clone(),
        animationId: null,
      })
      cameraInteractionStartRef.current = null
      savedViewRef.current = null
      setHasSavedView(false)
      setAutoRotate(false)
      setIsViewsPanelOpen(false)
    }

    lastLayoutModelKeyRef.current = layoutModelKey
  }, [activeModelPath, initializeViewHistory, isMobile, layout, notifyAnimationChange, viewportSize])

  const handleControlsInteractionStart = useCallback(() => {
    if (cameraTransitionRef.current) return
    cameraInteractionStartRef.current = readCurrentViewSnapshot()
  }, [readCurrentViewSnapshot])

  const handleControlsInteractionEnd = useCallback(() => {
    const startSnapshot = cameraInteractionStartRef.current
    const endSnapshot = readCurrentViewSnapshot()
    cameraInteractionStartRef.current = null

    if (!startSnapshot || !endSnapshot || cameraTransitionRef.current) return
    if (areViewSnapshotsEqual(startSnapshot, endSnapshot)) return

    pushViewHistory(endSnapshot)
  }, [pushViewHistory, readCurrentViewSnapshot])

  const restoreWebGlResources = useCallback(() => {
    const renderer = glRef.current
    const scene = sceneRef.current
    const currentModel = modelInstanceRef.current
    if (!renderer || !scene) return

    configureRendererQuality(renderer, isMobile)

    environmentRef.current?.dispose()
    environmentRef.current = createStudioEnvironment(renderer)
    scene.environment = environmentRef.current.texture
    applyRendererClearColor(renderer, currentClearSpecRef.current)

    if (currentModel) {
      applyPrintTexture(currentModel, printTextureCanvas, activeModelPath)
      applyCapPrintTexture(currentModel, capPrintTextureCanvas ?? null)
      applyMaterialOverrides(
        currentModel,
        activeModelPath,
        productColor,
        selectedMaterial,
        labelFinishes,
        extraFinishes,
        stickerMaterials,
        Boolean(printTextureCanvas),
        Boolean(capPrintTextureCanvas)
      )
    }

    setSceneReady(true)
    setLoadState(currentModel ? "ready" : "loading")
  }, [
    activeModelPath,
    capPrintTextureCanvas,
    extraFinishes,
    isMobile,
    labelFinishes,
    printTextureCanvas,
    productColor,
    selectedMaterial,
    stickerMaterials,
  ])

  useEffect(() => {
    const canvas = webglCanvasRef.current
    if (!canvas) return

    const handleContextLost = (event: Event) => {
      event.preventDefault()
      console.warn("WebGL context lost, attempting recovery...")
      setWebglStatus("lost")
      setSceneReady(false)
      setLoadState("loading")
    }

    const handleContextRestored = () => {
      console.info("WebGL context restored")
      setWebglStatus("restoring")
      window.setTimeout(() => {
        restoreWebGlResources()
        setWebglStatus("ready")
      }, 120)
    }

    canvas.addEventListener("webglcontextlost", handleContextLost, false)
    canvas.addEventListener("webglcontextrestored", handleContextRestored, false)

    return () => {
      canvas.removeEventListener("webglcontextlost", handleContextLost, false)
      canvas.removeEventListener("webglcontextrestored", handleContextRestored, false)
    }
  }, [restoreWebGlResources])

  useEffect(() => {
    zoomRef.current = zoom
  }, [zoom])

  useEffect(() => {
    rotationRef.current = rotation
  }, [rotation])

  const renderInvalidationDependencies = [
    activeModelPath,
    backgroundImage,
    backgroundImageFit,
    capPrintTextureVersion,
    customBackgroundColor,
    customGradientAngle,
    customGradientEnd,
    customGradientStart,
    customGradientType,
    extraFinishes.join("|"),
    gridColors.major,
    gridColors.minor,
    hasMeasuredViewport,
    interactionMode,
    labelFinishes.join("|"),
    layout,
    loadState,
    modelInstance,
    printTextureVersion,
    productColor,
    rotation,
    selectedBackground,
    selectedMaterial,
    stickerMaterials.join("|"),
    webglStatus,
    zoom,
  ] as const

  useEffect(() => {
    if (!exportRef) return

    exportRef.current = {
      captureScene: async (width, height, mimeType) => {
        const renderer = glRef.current
        const scene = sceneRef.current
        const camera = cameraRef.current
        if (!renderer || !scene || !camera) throw new Error("Not ready")
        setExportSize(width, height)

        const quality = mimeType === "image/jpeg" || mimeType === "image/webp" ? 1 : undefined
        const data = renderer.domElement.toDataURL(mimeType, quality)
        restoreExportSize()

        return data
      },
      getCanvas: () => glRef.current?.domElement ?? null,
      restoreExportSize,
      setExportSize,
      restoreBackground: () => {
        const saved = savedClearSpecRef.current
        overriddenClearSpecRef.current = null
        savedClearSpecRef.current = null
        applyClearSpec(saved ?? clearSpec)
      },
      setOpaqueBackground: (hexColor) => {
        if (!savedClearSpecRef.current) {
          savedClearSpecRef.current = currentClearSpecRef.current
        }
        const nextSpec = toColor4(hexColor)
        overriddenClearSpecRef.current = nextSpec
        applyClearSpec(nextSpec)
      },
      startAnimation: (type, options) => {
        const recordHistory = options?.recordHistory !== false
        const previousId = animationActiveRef.current?.type ?? null

        if (previousId === type) {
          animationActiveRef.current = { type, startTime: performance.now() }
          invalidate()
          return
        }

        const camera = readCurrentCameraSnapshot()

        if (recordHistory && camera) {
          const last = viewHistoryRef.current.at(-1) ?? null
          const baseline: ViewSnapshot = {
            position: camera.position.clone(),
            target: camera.target.clone(),
            animationId: previousId,
          }

          if (!last) {
            replaceViewHistory([baseline], [])
          } else if (!areViewSnapshotsEqual(last, baseline)) {
            pushViewHistory(baseline)
          }
        }

        animationActiveRef.current = { type, startTime: performance.now() }
        notifyAnimationChange(type)

        if (recordHistory && camera) {
          pushViewHistory({
            position: camera.position.clone(),
            target: camera.target.clone(),
            animationId: type,
          })
        }

        // Demand frameloop won't run useFrame until something invalidates —
        // kick the loop so preview/record starts without a canvas click.
        invalidate()
      },
      stopAnimation: (options) => {
        const recordHistory = options?.recordHistory !== false
        if (!animationActiveRef.current) {
          notifyAnimationChange(null)
          return
        }

        const camera = readCurrentCameraSnapshot()
        animationActiveRef.current = null
        notifyAnimationChange(null)

        if (recordHistory && camera) {
          pushViewHistory({
            position: camera.position.clone(),
            target: camera.target.clone(),
            animationId: null,
          })
        }

        invalidate()
      },
    }

    return () => {
      exportRef.current = null
    }
  }, [
    applyClearSpec,
    clearSpec,
    exportRef,
    notifyAnimationChange,
    pushViewHistory,
    readCurrentCameraSnapshot,
    replaceViewHistory,
    restoreExportSize,
    setExportSize,
  ])

  useEffect(
    () => () => {
      const current = modelInstanceRef.current
      if (current) {
        disposeModelResources(current)
        modelInstanceRef.current = null
      }
    },
    []
  )

  const handleResetCamera = useCallback(() => {
    const defaults = defaultCameraStateRef.current
    animateToCameraSnapshot(defaults, true)
  }, [animateToCameraSnapshot])

  const handleUndoView = useCallback(() => {
    if (cameraTransitionRef.current || viewHistoryRef.current.length < 2) return

    const currentSnapshot = viewHistoryRef.current[viewHistoryRef.current.length - 1]
    const previousSnapshot = viewHistoryRef.current[viewHistoryRef.current.length - 2]
    if (!currentSnapshot || !previousSnapshot) return

    replaceViewHistory(viewHistoryRef.current.slice(0, -1), [
      ...viewRedoRef.current,
      cloneViewSnapshot(currentSnapshot),
    ])
    applyViewSnapshot(previousSnapshot)
  }, [applyViewSnapshot, replaceViewHistory])

  const handleRedoView = useCallback(() => {
    if (cameraTransitionRef.current) return

    const nextSnapshot = viewRedoRef.current[viewRedoRef.current.length - 1]
    if (!nextSnapshot) return

    replaceViewHistory(
      [...viewHistoryRef.current, cloneViewSnapshot(nextSnapshot)].slice(-CAMERA_HISTORY_LIMIT),
      viewRedoRef.current.slice(0, -1)
    )
    applyViewSnapshot(nextSnapshot)
  }, [applyViewSnapshot, replaceViewHistory])

  const handleApplyCameraView = useCallback(
    (viewId: CameraViewId) => {
      const snapshot =
        viewId === "saved"
          ? savedViewRef.current
          : buildCameraViewSnapshot(defaultCameraStateRef.current, viewId)

      if (!snapshot) return
      animateToCameraSnapshot(snapshot, true)
    },
    [animateToCameraSnapshot]
  )

  const handleSaveCurrentView = useCallback(() => {
    const snapshot = readCurrentCameraSnapshot()
    if (!snapshot) return

    savedViewRef.current = cloneCameraSnapshot(snapshot)
    setHasSavedView(true)
  }, [readCurrentCameraSnapshot])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const isModifierPressed = event.metaKey || event.ctrlKey
      if (!isModifierPressed) return

      if (event.key.toLowerCase() === "z" && event.shiftKey) {
        event.preventDefault()
        handleRedoView()
        return
      }

      if (event.key.toLowerCase() === "y") {
        event.preventDefault()
        handleRedoView()
        return
      }

      if (event.key.toLowerCase() === "z") {
        event.preventDefault()
        handleUndoView()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [handleRedoView, handleUndoView])

  const gradientBackdrop =
    selectedBackground === "custom-gradient" && customGradientStart && customGradientEnd
      ? customGradientType === "radial"
        ? `radial-gradient(circle at center, ${customGradientStart} 0%, ${customGradientEnd} 100%)`
        : `linear-gradient(${customGradientAngle}deg, ${customGradientStart} 0%, ${customGradientEnd} 100%)`
      : null

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-background transition-transform duration-300 ease-out"
      ref={containerRef}
    >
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

      <Canvas
        camera={{ fov: CAMERA_FOV, near: 0.01, far: 500, position: [0, 1.25, 4.5] }}
        className={cn(
          "relative z-10 h-full w-full bg-transparent",
          isMobile ? "touch-pan-y" : "touch-none"
        )}
        dpr={getRendererDpr(isMobile)}
        gl={{
          alpha: true,
          antialias: !isMobile,
          powerPreference: "high-performance",
          preserveDrawingBuffer: false,
        }}
        frameloop="demand"
        onCreated={({ camera, gl, scene }) => {
          cameraRef.current = camera as THREE.PerspectiveCamera
          glRef.current = gl
          sceneRef.current = scene
          webglCanvasRef.current = gl.domElement
          configureRendererQuality(gl, isMobile)

          environmentRef.current?.dispose()
          environmentRef.current = createStudioEnvironment(gl)
          scene.environment = environmentRef.current.texture
          applyRendererClearColor(gl, currentClearSpecRef.current)
          setSceneReady(true)
        }}
        shadows="basic"
      >
        <DemandRenderInvalidator dependencies={renderInvalidationDependencies} />
        <SceneContents
          animationActiveRef={animationActiveRef}
          autoRotate={autoRotate}
          autoPrintRotationAnimatedRef={autoPrintRotationAnimatedRef}
          autoPrintRotationRef={autoPrintRotationRef}
          cameraTransitionRef={cameraTransitionRef}
          controlsRef={controlsRef}
          gridColors={gridColors}
          interactionMode={interactionMode}
          isMobile={isMobile}
          layout={layout}
          lightRef={lightRef}
          model={modelInstance}
          onControlsInteractionEnd={handleControlsInteractionEnd}
          onControlsInteractionStart={handleControlsInteractionStart}
          rotationRef={rotationRef}
          shadowReceiverRef={shadowReceiverRef}
          zoomRef={zoomRef}
        />
      </Canvas>

      {(loadState !== "ready" || !hasMeasuredViewport || !layout) && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-background/60 backdrop-blur-sm">
          {loadState === "error" ? (
            <div className="rounded-lg bg-card px-4 py-3 text-sm text-muted-foreground shadow-lg">
              Unable to load the 3D preview.
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4">
              {/* Silhouette skeleton */}
              <svg
                aria-hidden="true"
                className="text-muted-foreground/20"
                fill="currentColor"
                height="140"
                viewBox="0 0 60 140"
                width="60"
                xmlns="http://www.w3.org/2000/svg"
              >
                <defs>
                  <linearGradient id="shimmer" x1="0%" x2="100%" y1="0%" y2="0%">
                    <stop offset="0%" stopColor="currentColor" stopOpacity="1">
                      <animate
                        attributeName="offset"
                        dur="1.4s"
                        repeatCount="indefinite"
                        values="-1; 2"
                      />
                    </stop>
                    <stop offset="50%" stopColor="currentColor" stopOpacity="0.4">
                      <animate
                        attributeName="offset"
                        dur="1.4s"
                        repeatCount="indefinite"
                        values="-0.5; 2.5"
                      />
                    </stop>
                    <stop offset="100%" stopColor="currentColor" stopOpacity="1">
                      <animate
                        attributeName="offset"
                        dur="1.4s"
                        repeatCount="indefinite"
                        values="0; 3"
                      />
                    </stop>
                  </linearGradient>
                </defs>
                {/* Cap */}
                <rect fill="url(#shimmer)" height="12" rx="4" width="28" x="16" y="0" />
                {/* Neck */}
                <rect fill="url(#shimmer)" height="16" rx="3" width="18" x="21" y="14" />
                {/* Body */}
                <rect fill="url(#shimmer)" height="90" rx="8" width="46" x="7" y="32" />
                {/* Base */}
                <rect fill="url(#shimmer)" height="8" rx="4" width="50" x="5" y="124" />
              </svg>
              <p className="text-xs text-muted-foreground/60 tracking-wide">Loading 3D preview…</p>
            </div>
          )}
        </div>
      )}

      {webglStatus !== "ready" ? (
        <div className="pointer-events-none absolute inset-x-0 top-4 z-20 flex justify-center">
          <div className="rounded-full border border-sky-200 bg-white/95 px-4 py-2 text-sm font-medium text-sky-900 shadow-[0_10px_30px_rgba(15,23,42,0.12)] backdrop-blur">
            {webglStatus === "lost"
              ? "WebGL context was lost. Restoring your 3D preview…"
              : "3D preview restored. Rehydrating your design…"}
          </div>
        </div>
      ) : null}

      {!isMobile ? (
      <div
        className={[
          "absolute left-1/2 z-20 w-[calc(100vw-2rem)] max-w-[16rem] -translate-x-1/2 rounded-[1.25rem] border border-slate-200 bg-white/96 p-2.5 shadow-[0_14px_36px_rgba(15,23,42,0.1)] backdrop-blur transition-all duration-200 sm:bottom-auto sm:left-auto sm:right-[4.75rem] sm:top-1/2 sm:w-56 sm:-translate-x-0 sm:-translate-y-1/2",
          isViewsPanelOpen
            ? "pointer-events-auto translate-y-0 opacity-100"
            : "pointer-events-none translate-y-2 opacity-0",
        ].join(" ")}
      >
        <div
          className={[
            "space-y-3 transition-all duration-200",
            isViewsPanelOpen ? "translate-y-0 opacity-100" : "-translate-y-1 opacity-0",
          ].join(" ")}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-950">Camera Views</p>
            </div>
            <Button
              className="h-8 rounded-lg border border-slate-200 px-2 text-xs text-slate-600 shadow-none hover:bg-slate-100 hover:text-slate-950"
              onClick={() => setIsViewsPanelOpen(false)}
              variant="ghost"
            >
              Close
            </Button>
          </div>

          {hasSavedView ? (
            <button
              type="button"
              onClick={() => handleApplyCameraView("saved")}
              className="flex w-full items-center justify-center rounded-xl border border-slate-950 bg-slate-950 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-900"
            >
              Saved View
            </button>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            {CAMERA_VIEW_OPTIONS.map((view) => (
              <button
                key={view.id}
                type="button"
                onClick={() => handleApplyCameraView(view.id)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-sm font-medium text-slate-700 transition hover:bg-white hover:text-slate-950"
              >
                {view.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSaveCurrentView}
            className="flex w-full items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
          >
            Save Current View
          </button>
        </div>
      </div>
      ) : null}

      {!isMobile ? (
        <div className="absolute left-1/2 z-20 flex w-[calc(100vw-2rem)] max-w-max -translate-x-1/2 flex-row gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-[0_18px_48px_rgba(15,23,42,0.12)] sm:bottom-auto sm:left-auto sm:right-6 sm:top-1/2 sm:w-auto sm:-translate-x-0 sm:-translate-y-1/2 sm:flex-col sm:gap-1 sm:rounded-[1.35rem]">
            <Button
              className={
                interactionMode === "rotate"
                  ? "rounded-xl border border-slate-950 bg-slate-950 text-white shadow-none hover:bg-slate-900"
                  : "rounded-xl border border-transparent text-slate-600 shadow-none hover:border-slate-200 hover:bg-slate-100 hover:text-slate-950"
              }
              onClick={() => setInteractionMode("rotate")}
              size="icon"
              title="Rotate"
              variant="ghost"
            >
              <MousePointer2 className="h-4 w-4" />
            </Button>
            <Button
              className={
                interactionMode === "pan"
                  ? "rounded-xl border border-slate-950 bg-slate-950 text-white shadow-none hover:bg-slate-900"
                  : "rounded-xl border border-transparent text-slate-600 shadow-none hover:border-slate-200 hover:bg-slate-100 hover:text-slate-950"
              }
              onClick={() => setInteractionMode("pan")}
              size="icon"
              title="Pan"
              variant="ghost"
            >
              <Hand className="h-4 w-4" />
            </Button>
            <div className="mx-0.5 hidden w-px self-stretch bg-slate-200 sm:block sm:mx-0 sm:h-px sm:w-auto" />
            <Button
              className="rounded-xl border border-transparent text-slate-600 shadow-none hover:border-slate-200 hover:bg-slate-100 hover:text-slate-950 disabled:opacity-40"
              disabled={!canUndoView || isCameraTransitioning}
              onClick={handleUndoView}
              size="icon"
              title="Undo view / animation"
              variant="ghost"
            >
              <Undo2 className="h-4 w-4" />
            </Button>
            <Button
              className="rounded-xl border border-transparent text-slate-600 shadow-none hover:border-slate-200 hover:bg-slate-100 hover:text-slate-950 disabled:opacity-40"
              disabled={!canRedoView || isCameraTransitioning}
              onClick={handleRedoView}
              size="icon"
              title="Redo view / animation"
              variant="ghost"
            >
              <Redo2 className="h-4 w-4" />
            </Button>
            <div className="mx-0.5 hidden w-px self-stretch bg-slate-200 sm:block sm:mx-0 sm:h-px sm:w-auto" />
            <Button
              className={
                autoRotate
                  ? "rounded-xl border border-slate-950 bg-slate-950 text-white shadow-none hover:bg-slate-900"
                  : "rounded-xl border border-transparent text-slate-600 shadow-none hover:border-slate-200 hover:bg-slate-100 hover:text-slate-950"
              }
              onClick={() => setAutoRotate((current) => !current)}
              size="icon"
              title="Auto rotate"
              variant="ghost"
            >
              {autoRotate ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </Button>
            <Button
              className={
                isViewsPanelOpen
                  ? "rounded-xl border border-slate-950 bg-slate-950 text-white shadow-none hover:bg-slate-900"
                  : "rounded-xl border border-transparent text-slate-600 shadow-none hover:border-slate-200 hover:bg-slate-100 hover:text-slate-950"
              }
              onClick={() => setIsViewsPanelOpen((current) => !current)}
              size="icon"
              title="Open camera views"
              variant="ghost"
            >
              <Box className="h-4 w-4" />
            </Button>
        </div>
      ) : null}
    </div>
  )
}
