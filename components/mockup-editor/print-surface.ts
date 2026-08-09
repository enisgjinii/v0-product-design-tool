"use client"

import * as THREE from "three"
import { getFinishOverlayFlags, getPrimarySelectedValue } from "@/lib/label-finish"
import { type Layer } from "./editor-session"

export const MAIN_PRINT_AREA_NAMES = [
  "mesh001",
  "mesh.001",
  "mesh 001",
  "mesh",
  "cgab1-10mlv3002",
  "cgab1-10mlv3.002",
  "plane002",
  "plane",
  "plane001",
  "cylinder002",
  "cylinder003",
  "cylinder",
  "cube002",
  "cylinder001",
  "cylinder004",
] as const

export const MYLAR_BAG_PRINT_AREA_NAMES = [
  "plane001",
  "plane002",
] as const

export const DOME_JAR_PRINT_AREA_NAMES = [
  "plane",
  "plane001",
  "plane002",
] as const

const DOME_JAR_FALLBACK_CANDIDATE_NAMES = [
  "plane",
  "plane001",
  "plane002",
  "cylinder",
  "cylinder001",
] as const

const DOME_JAR_EXCLUDED_PRINT_AREA_NAMES = [
  "cylinder",
  "cylinder001",
] as const

export const CAP_PRINT_SURFACE_NAMES = [
  "circle001",
  "circle.001",
  "circle 001",
  "circle",
] as const

export type PrintSurfaceDimensions = {
  aspectRatio: number
  heightMm: number
  textureHeight: number
  textureWidth: number
  widthMm: number
}

export type UvSegment = {
  x1: number
  x2: number
  y1: number
  y2: number
}

type UvTriangle = {
  area: number
  points: Array<{ x: number; y: number }>
}

export type PrintSurfaceInfo = {
  capSurface: {
    dimensions: PrintSurfaceDimensions
    segments: UvSegment[]
  } | null
  dimensions: PrintSurfaceDimensions
  segments: UvSegment[]
}

const MAIN_PRINT_AREA_NAME_SET = new Set(MAIN_PRINT_AREA_NAMES.map((name) => normalizeMeshName(name)))
const MYLAR_BAG_PRINT_AREA_NAME_SET = new Set(MYLAR_BAG_PRINT_AREA_NAMES.map((name) => normalizeMeshName(name)))
const DOME_JAR_PRINT_AREA_NAME_SET = new Set(DOME_JAR_PRINT_AREA_NAMES.map((name) => normalizeMeshName(name)))
const DOME_JAR_FALLBACK_CANDIDATE_NAME_SET = new Set(
  DOME_JAR_FALLBACK_CANDIDATE_NAMES.map((name) => normalizeMeshName(name))
)
const DOME_JAR_EXCLUDED_PRINT_AREA_NAME_SET = new Set(
  DOME_JAR_EXCLUDED_PRINT_AREA_NAMES.map((name) => normalizeMeshName(name))
)
const CAP_PRINT_SURFACE_NAME_SET = new Set(CAP_PRINT_SURFACE_NAMES.map((name) => normalizeMeshName(name)))
const DEFAULT_PRINT_WIDTH_MM = 204
const DEFAULT_PRINT_HEIGHT_MM = 84
const DEFAULT_TEXTURE_WIDTH = 4096
const PLACEHOLDER_LOGO_DARK_SRC = "/PackTHC%20Logo%20-%20DARK.png"
const PLACEHOLDER_LOGO_LIGHT_SRC = "/PackTHC%20Logo%20-%20WHITE.png"
const imageElementCache = new Map<string, Promise<HTMLImageElement>>()
const placeholderPatternTileCache = new Map<string, HTMLCanvasElement>()

function normalizeMeshName(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
}

function isPetJarModelPath(modelPath?: string) {
  return modelPath?.toLowerCase().includes("/models/pet-jars/") ?? false
}

function isPreRollPetJarModelPath(modelPath?: string) {
  if (!modelPath) return false

  const lower = (() => {
    try {
      return decodeURIComponent(modelPath).toLowerCase()
    } catch {
      return modelPath.toLowerCase()
    }
  })()

  return lower.includes("/models/pre-roll pet jar/") || lower.includes("/public/models/pre-roll pet jar/")
}

function getPreRollPetJarAssignedPrintMeshName(modelPath?: string) {
  if (!isPreRollPetJarModelPath(modelPath)) return null

  const safeModelPath = modelPath ?? ""

  const lower = (() => {
    try {
      return decodeURIComponent(safeModelPath).toLowerCase()
    } catch {
      return safeModelPath.toLowerCase()
    }
  })()

  // Prefer node names used by the current GLB exports (Cylinder.003 / Cylinder.004).
  // Fallbacks cover older mesh-definition naming if loaders expose those instead.
  if (
    lower.includes("pre-roll pet jar-75 mm black with black lid.glb") ||
    lower.includes("pre-roll pet jar-75 mm clear with black lid.glb") ||
    lower.includes("pre-roll pet jar-75 mm clear with white lid.glb")
  ) {
    return "cylinder004"
  }

  if (
    lower.includes("pre-roll pet jar-90 mm black with black lid.glb") ||
    lower.includes("pre-roll pet jar-90 mm clear with black lid.glb") ||
    lower.includes("pre-roll pet jar-90 mm clear with white lid.glb")
  ) {
    return "cylinder003"
  }

  if (
    lower.includes("pre-roll pet jar-120 mm black with black lid.glb") ||
    lower.includes("pre-roll pet jar-120 mm clear with black lid.glb") ||
    lower.includes("pre-roll pet jar-120 mm clear with whitelid.glb")
  ) {
    return "cylinder003"
  }

  return null
}

function isCylindricalPrintMesh(mesh: THREE.Mesh) {
  const normalized = normalizeMeshName(mesh.name)
  return normalized.includes("cylinder")
}

function findMeshByNormalizedNames(meshes: THREE.Mesh[], preferredNames: string[]) {
  for (const preferredName of preferredNames) {
    const match = meshes.find((mesh) => normalizeMeshName(mesh.name) === preferredName)
    if (match) return match
  }
  return null
}

function findLargestUvMesh(meshes: THREE.Mesh[], predicate?: (mesh: THREE.Mesh) => boolean) {
  let bestMesh: THREE.Mesh | null = null
  let bestArea = Number.NEGATIVE_INFINITY

  meshes.forEach((mesh) => {
    if (predicate && !predicate(mesh)) return
    const area = getPrimaryUvAreaForMesh(mesh)
    if (area <= bestArea) return
    bestArea = area
    bestMesh = mesh
  })

  return bestMesh
}

function findPreferredPetJarPrintMesh(meshes: THREE.Mesh[], modelPath?: string) {
  const preRollAssignedMeshName = getPreRollPetJarAssignedPrintMeshName(modelPath)
  if (preRollAssignedMeshName) {
    const assignedMesh = findMeshByNormalizedNames(meshes, [
      preRollAssignedMeshName,
      // Common fallbacks when assigned node name is missing on a variant export.
      "cylinder003",
      "cylinder004",
      "cylinder002",
      "cylinder001",
      "mesh001",
      "mesh",
    ])
    if (assignedMesh) return [assignedMesh]

    const largestCylinder = findLargestUvMesh(meshes, isCylindricalPrintMesh)
    if (largestCylinder) return [largestCylinder]

    const largestAny = findLargestUvMesh(meshes)
    return largestAny ? [largestAny] : null
  }

  if (!modelPath?.toLowerCase().includes("/models/pet-jars/")) return null

  const preferred = findMeshByNormalizedNames(meshes, [
    "cylinder003",
    "cylinder002",
    "cylinder001",
    "mesh001",
    "mesh",
  ])
  if (preferred) return [preferred]

  const largestCylinder = findLargestUvMesh(meshes, isCylindricalPrintMesh)
  if (largestCylinder) return [largestCylinder]

  const largestAny = findLargestUvMesh(meshes)
  return largestAny ? [largestAny] : null
}

function isDomeJarModelPath(modelPath?: string) {
  return modelPath?.toLowerCase().includes("/models/dome-jars/") ?? false
}

function isMylarBagModelPath(modelPath?: string) {
  if (!modelPath) return false

  const lower = (() => {
    try {
      return decodeURIComponent(modelPath).toLowerCase()
    } catch {
      return modelPath.toLowerCase()
    }
  })()

  return lower.includes("mylar")
}

function isTopTube98mmModelPath(modelPath?: string) {
  if (!modelPath) return false

  const lower = (() => {
    try {
      return decodeURIComponent(modelPath).toLowerCase()
    } catch {
      return modelPath.toLowerCase()
    }
  })()

  return (
    lower.includes("/models/pop-top tubes/top tube 98mm-clear.glb") ||
    lower.includes("/models/pop-top tubes/top tube 98mm-white.glb") ||
    lower.includes("/public/models/pop-top tubes/top tube 98mm-clear.glb") ||
    lower.includes("/public/models/pop-top tubes/top tube 98mm-white.glb")
  )
}

function isUnicornBottleReducerModelPath(modelPath?: string) {
  if (!modelPath) return false

  const lower = (() => {
    try {
      return decodeURIComponent(modelPath).toLowerCase()
    } catch {
      return modelPath.toLowerCase()
    }
  })()

  return (
    lower.includes("/models/unicorn bottle reducer/") ||
    lower.includes("/public/models/unicorn bottle reducer/")
  )
}

function isUnicornBottleModelPath(modelPath?: string) {
  if (!modelPath) return false

  const lower = (() => {
    try {
      return decodeURIComponent(modelPath).toLowerCase()
    } catch {
      return modelPath.toLowerCase()
    }
  })()

  return (
    lower.includes("/models/unicorn bottles/") ||
    lower.includes("/public/models/unicorn bottles/")
  )
}

function dedupeKey(x1: number, y1: number, x2: number, y2: number) {
  const a = `${x1.toFixed(4)}:${y1.toFixed(4)}`
  const b = `${x2.toFixed(4)}:${y2.toFixed(4)}`
  return a < b ? `${a}|${b}` : `${b}|${a}`
}

function quantizePoint(x: number, y: number) {
  return `${x.toFixed(4)}:${y.toFixed(4)}`
}

function loadImageElement(src: string) {
  const cached = imageElementCache.get(src)
  if (cached) return cached

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.decoding = "async"
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Unable to load design image: ${src.slice(0, 48)}`))
    image.src = src
  })

  imageElementCache.set(src, promise)
  return promise
}

function computeTriangleArea(
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number }
) {
  return Math.abs((a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y)) / 2)
}

function extractUvTriangles(meshes: THREE.Mesh[]) {
  const triangles: UvTriangle[] = []

  meshes.forEach((mesh) => {
    const uv = mesh.geometry.getAttribute("uv")
    if (!uv) return

    const index = mesh.geometry.getIndex()
    const triangleCount = index ? index.count / 3 : uv.count / 3

    for (let triangleIndex = 0; triangleIndex < triangleCount; triangleIndex += 1) {
      const aIndex = index ? index.getX(triangleIndex * 3) : triangleIndex * 3
      const bIndex = index ? index.getX(triangleIndex * 3 + 1) : triangleIndex * 3 + 1
      const cIndex = index ? index.getX(triangleIndex * 3 + 2) : triangleIndex * 3 + 2

      const points = [
        { x: uv.getX(aIndex), y: 1 - uv.getY(aIndex) },
        { x: uv.getX(bIndex), y: 1 - uv.getY(bIndex) },
        { x: uv.getX(cIndex), y: 1 - uv.getY(cIndex) },
      ]

      triangles.push({
        area: computeTriangleArea(points[0], points[1], points[2]),
        points,
      })
    }
  })

  return triangles
}

function getTriangleBounds(triangles: UvTriangle[]) {
  let minU = Number.POSITIVE_INFINITY
  let maxU = Number.NEGATIVE_INFINITY
  let minV = Number.POSITIVE_INFINITY
  let maxV = Number.NEGATIVE_INFINITY

  triangles.forEach((triangle) => {
    triangle.points.forEach((point) => {
      minU = Math.min(minU, point.x)
      maxU = Math.max(maxU, point.x)
      minV = Math.min(minV, point.y)
      maxV = Math.max(maxV, point.y)
    })
  })

  if (!Number.isFinite(minU) || !Number.isFinite(maxU) || !Number.isFinite(minV) || !Number.isFinite(maxV)) {
    return {
      maxU: 1,
      maxV: 1,
      minU: 0,
      minV: 0,
    }
  }

  return { maxU, maxV, minU, minV }
}

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value))
}

function selectPrimaryUvIsland(triangles: UvTriangle[]) {
  if (triangles.length === 0) return triangles

  const pointToTriangles = new Map<string, number[]>()
  const visited = new Set<number>()

  triangles.forEach((triangle, triangleIndex) => {
    triangle.points.forEach((point) => {
      const key = quantizePoint(point.x, point.y)
      const linked = pointToTriangles.get(key)
      if (linked) {
        linked.push(triangleIndex)
      } else {
        pointToTriangles.set(key, [triangleIndex])
      }
    })
  })

  const groups: UvTriangle[][] = []

  triangles.forEach((triangle, triangleIndex) => {
    if (visited.has(triangleIndex)) return

    const stack = [triangleIndex]
    const group: UvTriangle[] = []
    visited.add(triangleIndex)

    while (stack.length > 0) {
      const currentIndex = stack.pop()!
      const currentTriangle = triangles[currentIndex]
      group.push(currentTriangle)

      currentTriangle.points.forEach((point) => {
        const key = quantizePoint(point.x, point.y)
        const neighbours = pointToTriangles.get(key) ?? []
        neighbours.forEach((neighbourIndex) => {
          if (visited.has(neighbourIndex)) return
          visited.add(neighbourIndex)
          stack.push(neighbourIndex)
        })
      })
    }

    groups.push(group)
  })

  return groups.sort((a, b) => {
    const areaA = a.reduce((total, triangle) => total + triangle.area, 0)
    const areaB = b.reduce((total, triangle) => total + triangle.area, 0)
    return areaB - areaA
  })[0] ?? triangles
}

function computeUvAspectRatio(triangles: UvTriangle[]) {
  const bounds = getTriangleBounds(triangles)
  const uvWidth = Math.max(bounds.maxU - bounds.minU, 0.01)
  const uvHeight = Math.max(bounds.maxV - bounds.minV, 0.01)

  return uvWidth / uvHeight
}

function computeUvSegments(triangles: UvTriangle[]) {
  const seen = new Set<string>()
  const segments: UvSegment[] = []

  const bounds = getTriangleBounds(triangles)
  const width = Math.max(bounds.maxU - bounds.minU, 0.01)
  const height = Math.max(bounds.maxV - bounds.minV, 0.01)

  triangles.forEach((triangle) => {
    ;[
      [triangle.points[0], triangle.points[1]],
      [triangle.points[1], triangle.points[2]],
      [triangle.points[2], triangle.points[0]],
    ].forEach(([start, end]) => {
      const key = dedupeKey(start.x, start.y, end.x, end.y)
      if (seen.has(key)) return
      seen.add(key)
      segments.push({
        x1: (start.x - bounds.minU) / width,
        x2: (end.x - bounds.minU) / width,
        y1: (start.y - bounds.minV) / height,
        y2: (end.y - bounds.minV) / height,
      })
    })
  })

  return segments.slice(0, 1800)
}

function getLayerFrame(layer: Layer, textureWidth: number, textureHeight: number, index: number) {
  const defaultWidth = layer.type === "image" ? 0.72 : 0.62
  const defaultHeight = layer.type === "image" ? 0.72 : 0.12
  const width = (layer.width ?? defaultWidth) * textureWidth
  const height = (layer.height ?? defaultHeight) * textureHeight
  const x = (layer.x ?? (1 - (layer.width ?? defaultWidth)) / 2) * textureWidth
  const y = (layer.y ?? (1 - (layer.height ?? defaultHeight)) / 2) * textureHeight

  return { height, width, x, y }
}

function isLightPlaceholderBase(baseColor?: string | null) {
  if (!baseColor) return true

  try {
    const color = new THREE.Color(baseColor)
    const luminance = color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722
    return luminance >= 0.5
  } catch {
    return true
  }
}

function getPlaceholderPalette(baseColor?: string | null) {
  const isLightBase = isLightPlaceholderBase(baseColor)

  return isLightBase
    ? {
        detail: "#64748B",
        panelFill: "rgba(255,255,255,0.92)",
        panelStroke: "rgba(148,163,184,0.22)",
        title: "#0F172A",
      }
    : {
        detail: "rgba(255,255,255,0.72)",
        panelFill: "rgba(15,23,42,0.62)",
        panelStroke: "rgba(226,232,240,0.18)",
        title: "#FFFFFF",
      }
}

function drawPlaceholderPattern(
  context: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  logo: HTMLImageElement,
  isLightBase: boolean,
  isOverlay: boolean = false,
  strongWatermark: boolean = false,
  mirrorX: boolean = false
) {
  if (typeof document === "undefined") return

  const cacheKey = `${logo.src}:${isLightBase ? "light" : "dark"}:${isOverlay ? "overlay" : "base"}:${strongWatermark ? "strong" : "normal"}:v3`
  let tileCanvas = placeholderPatternTileCache.get(cacheKey)

  if (!tileCanvas) {
    const tileSize = strongWatermark ? 320 : 420
    const logoAspect = logo.width / Math.max(logo.height, 1)
    const logoWidth = tileSize * (strongWatermark ? 0.52 : 0.38)
    const logoHeight = logoWidth / Math.max(logoAspect, 0.01)
    tileCanvas = document.createElement("canvas")
    tileCanvas.width = tileSize
    tileCanvas.height = tileSize

    const tileContext = tileCanvas.getContext("2d")
    if (!tileContext) return

    const baseOpacity = strongWatermark ? 0.38 : 0.20
    tileContext.globalAlpha = isOverlay ? (strongWatermark ? 0.30 : 0.15) : baseOpacity
    tileContext.imageSmoothingEnabled = true
    tileContext.imageSmoothingQuality = "high"
    tileContext.drawImage(logo, strongWatermark ? 16 : 30, strongWatermark ? 20 : 50, logoWidth, logoHeight)
    tileContext.drawImage(logo, strongWatermark ? 150 : 220, strongWatermark ? 158 : 250, logoWidth, logoHeight)
    if (strongWatermark) {
      tileContext.drawImage(logo, 10, 236, logoWidth, logoHeight)
    }
    placeholderPatternTileCache.set(cacheKey, tileCanvas)
  }

  const pattern = context.createPattern(tileCanvas, "repeat")
  if (!pattern) return

  context.save()
  if (mirrorX) {
    context.translate(canvasWidth, 0)
    context.scale(-1, 1)
  }
  context.translate(canvasWidth / 2, canvasHeight / 2)
  context.rotate((-18 * Math.PI) / 180)
  context.translate(-canvasWidth / 2, -canvasHeight / 2)
  context.fillStyle = pattern
  context.fillRect(-canvasWidth * 0.2, -canvasHeight * 0.2, canvasWidth * 1.4, canvasHeight * 1.4)
  context.restore()
}

async function drawPersistentWatermark(
  context: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  baseColor?: string | null,
  isOverlay: boolean = false,
  strongWatermark: boolean = false,
  mirrorX: boolean = false
) {
  const isLightBase = isLightPlaceholderBase(baseColor)

  try {
    const logo = await loadImageElement(isLightBase ? PLACEHOLDER_LOGO_DARK_SRC : PLACEHOLDER_LOGO_LIGHT_SRC)
    drawPlaceholderPattern(context, canvasWidth, canvasHeight, logo, isLightBase, isOverlay, strongWatermark, mirrorX)
  } catch {
    // Keep rendering even if logo asset is temporarily unavailable.
  }
}

async function drawPlaceholderState(
  context: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  dimensions: PrintSurfaceDimensions,
  baseColor?: string | null,
  strongWatermark: boolean = false,
  mirrorX: boolean = false
) {
  const panelWidth = canvasWidth * 0.52
  const panelHeight = canvasHeight * 0.36
  const panelX = (canvasWidth - panelWidth) / 2
  const panelY = (canvasHeight - panelHeight) / 2
  const radius = Math.min(canvasWidth, canvasHeight) * 0.035
  const titleY = panelY + panelHeight * 0.47
  const detailY = panelY + panelHeight * 0.67
  const palette = getPlaceholderPalette(baseColor)
  const widthMmLabel = Math.round(dimensions.widthMm * 10) / 10
  const heightMmLabel = Math.round(dimensions.heightMm * 10) / 10

  try {
    const logo = await loadImageElement(isLightPlaceholderBase(baseColor) ? PLACEHOLDER_LOGO_DARK_SRC : PLACEHOLDER_LOGO_LIGHT_SRC)
    drawPlaceholderPattern(
      context,
      canvasWidth,
      canvasHeight,
      logo,
      isLightPlaceholderBase(baseColor),
      false,
      strongWatermark,
      mirrorX
    )
  } catch {
    // Keep placeholder rendering usable if the watermark image cannot load.
  }

  context.save()
  if (mirrorX) {
    context.translate(canvasWidth, 0)
    context.scale(-1, 1)
  }
  context.globalAlpha = 1.0
  context.fillStyle = palette.panelFill
  context.strokeStyle = palette.panelStroke
  context.lineWidth = Math.max(2, canvasWidth * 0.0018)
  context.beginPath()
  context.roundRect(panelX, panelY, panelWidth, panelHeight, radius)
  context.fill()
  context.stroke()

  context.fillStyle = palette.title
  context.textAlign = "center"
  context.textBaseline = "middle"
  context.font = `600 ${Math.max(34, Math.round(canvasHeight * 0.055))}px Inter, Arial, sans-serif`
  context.fillText("Upload your images", canvasWidth / 2, titleY, panelWidth * 0.82)

  context.fillStyle = palette.detail
  context.font = `500 ${Math.max(24, Math.round(canvasHeight * 0.034))}px Inter, Arial, sans-serif`
  context.fillText(
    `${widthMmLabel} × ${heightMmLabel} mm`,
    canvasWidth / 2,
    detailY
  )
  context.restore()
}

export function hasRenderableDesign(layers: Layer[]) {
  return layers.some((layer) => {
    if (layer.type === "image") return Boolean(layer.preview)
    if (layer.type === "text") return typeof layer.text === "string" && layer.text.trim().length > 0
    return false
  })
}

export function isMainPrintAreaMesh(mesh: THREE.Object3D) {
  return MAIN_PRINT_AREA_NAME_SET.has(normalizeMeshName(mesh.name))
}

export function isMylarBagPrintAreaMesh(mesh: THREE.Object3D) {
  return MYLAR_BAG_PRINT_AREA_NAME_SET.has(normalizeMeshName(mesh.name))
}

export function isDomeJarPrintAreaMesh(mesh: THREE.Object3D) {
  const normalized = normalizeMeshName(mesh.name)
  if (DOME_JAR_EXCLUDED_PRINT_AREA_NAME_SET.has(normalized)) return false
  return DOME_JAR_PRINT_AREA_NAME_SET.has(normalized)
}

function isDomeJarFallbackCandidateMesh(mesh: THREE.Object3D) {
  return DOME_JAR_FALLBACK_CANDIDATE_NAME_SET.has(normalizeMeshName(mesh.name))
}

export function isApprovedMainPrintAreaMesh(mesh: THREE.Object3D, modelPath?: string) {
  if (isMylarBagModelPath(modelPath)) return isMylarBagPrintAreaMesh(mesh)
  if (isDomeJarModelPath(modelPath)) return isDomeJarPrintAreaMesh(mesh)
  return isMainPrintAreaMesh(mesh)
}

export function isCapPrintSurfaceMesh(mesh: THREE.Object3D) {
  return CAP_PRINT_SURFACE_NAME_SET.has(normalizeMeshName(mesh.name))
}

export function findMainPrintAreaMeshes(root: THREE.Object3D, modelPath?: string) {
  const meshes: THREE.Mesh[] = []

  root.traverse((child: THREE.Object3D) => {
    if (!(child instanceof THREE.Mesh)) return
    if (!isApprovedMainPrintAreaMesh(child, modelPath)) return
    meshes.push(child)
  })

  return meshes
}

export function findCapPrintSurfaceMeshes(root: THREE.Object3D) {
  const meshes: THREE.Mesh[] = []

  root.traverse((child: THREE.Object3D) => {
    if (!(child instanceof THREE.Mesh)) return
    if (!isCapPrintSurfaceMesh(child)) return
    meshes.push(child)
  })

  return meshes
}

function getPrimaryUvAreaForMesh(mesh: THREE.Mesh) {
  const triangles = selectPrimaryUvIsland(extractUvTriangles([mesh]))
  return triangles.reduce((total, triangle) => total + triangle.area, 0)
}

function findPreferred13DramPrintMesh(meshes: THREE.Mesh[], modelPath?: string) {
  if (!modelPath?.toLowerCase().includes("/models/13-dram/")) return null

  const plane002 = meshes.find((mesh) => normalizeMeshName(mesh.name) === "plane002")
  const hasCylinder001 = meshes.some((mesh) => normalizeMeshName(mesh.name) === "cylinder001")

  return plane002 && hasCylinder001 ? [plane002] : null
}

function findPreferred30DramPrintMesh(meshes: THREE.Mesh[], modelPath?: string) {
  if (!modelPath?.toLowerCase().includes("/models/30-dram/")) return null

  const plane001 = meshes.find((mesh) => normalizeMeshName(mesh.name) === "plane001")
  const hasCylinder003 = meshes.some((mesh) => normalizeMeshName(mesh.name) === "cylinder003")

  return plane001 && hasCylinder003 ? [plane001] : null
}

function findPreferred90DramPrintMesh(meshes: THREE.Mesh[], modelPath?: string) {
  if (!modelPath?.toLowerCase().includes("/models/90-dram/")) return null

  const plane = meshes.find((mesh) => normalizeMeshName(mesh.name) === "plane")
  const hasCylinder001 = meshes.some((mesh) => normalizeMeshName(mesh.name) === "cylinder001")

  return plane && hasCylinder001 ? [plane] : null
}

function findPreferredGrinderPrintMesh(meshes: THREE.Mesh[], modelPath?: string) {
  if (!modelPath?.toLowerCase().includes("/models/grinders/")) return null

  const cylinder003 = meshes.find((mesh) => normalizeMeshName(mesh.name) === "cylinder003")
  const hasCylinder001 = meshes.some((mesh) => normalizeMeshName(mesh.name) === "cylinder001")

  return cylinder003 && hasCylinder001 ? [cylinder003] : null
}

function findPreferredCorkedGlassTubePrintMesh(meshes: THREE.Mesh[], modelPath?: string) {
  if (modelPath !== "/Users/enisgjini/Desktop/v0-product-design-tool/public/models/preroll-tubes/CORKED GLASS PRE-ROLL TUBE - CLEAR.glb" &&
      modelPath !== "/models/preroll-tubes/CORKED GLASS PRE-ROLL TUBE - CLEAR.glb") {
    return null
  }

  const cylinder003 = meshes.find((mesh) => normalizeMeshName(mesh.name) === "cylinder003")
  return cylinder003 ? [cylinder003] : null
}

function findPreferredTopTube98mmPrintMesh(meshes: THREE.Mesh[], modelPath?: string) {
  if (!isTopTube98mmModelPath(modelPath)) return null

  const cylinder001 = meshes.find((mesh) => normalizeMeshName(mesh.name) === "cylinder001")
  const cylinder = meshes.find((mesh) => normalizeMeshName(mesh.name) === "cylinder")
  const cylinder003 = meshes.find((mesh) => normalizeMeshName(mesh.name) === "cylinder003")
  const cylinder002 = meshes.find((mesh) => normalizeMeshName(mesh.name) === "cylinder002")

  // Prefer meshes that are typically the full visible body on this export.
  if (cylinder001) return [cylinder001]
  if (cylinder) return [cylinder]
  if (cylinder003) return [cylinder003]
  if (cylinder002) return [cylinder002]
  return null
}

function findTopTube98mmContinuousBodyMesh(root: THREE.Object3D, modelPath?: string) {
  if (!isTopTube98mmModelPath(modelPath)) return null

  const candidates: Array<{ mesh: THREE.Mesh; score: number }> = []

  root.traverse((child: THREE.Object3D) => {
    if (!(child instanceof THREE.Mesh)) return

    const normalizedName = normalizeMeshName(child.name)
    if (!(normalizedName.includes("cylinder") || normalizedName.includes("body"))) return
    if (normalizedName.includes("cap") || normalizedName.includes("lid") || normalizedName.includes("circle")) return

    const position = child.geometry.getAttribute("position") as THREE.BufferAttribute | undefined
    if (!position || position.count < 12) return

    const box = new THREE.Box3().setFromBufferAttribute(position)
    const size = box.getSize(new THREE.Vector3())
    const height = size.y
    const radius = Math.max((size.x + size.z) * 0.25, 1e-4)
    const slenderness = height / radius

    // Skip short rings/discs and tiny geometry fragments.
    if (height < 0.2 || slenderness < 2.2) return

    const lateralAreaEstimate = 2 * Math.PI * radius * height
    const score = lateralAreaEstimate * Math.max(1, slenderness)
    candidates.push({ mesh: child, score })
  })

  if (candidates.length === 0) return null
  candidates.sort((a, b) => b.score - a.score)
  return candidates[0]?.mesh ?? null
}

function findUnicornBottleReducerPrintMesh(root: THREE.Object3D, modelPath?: string) {
  if (!isUnicornBottleReducerModelPath(modelPath)) return null

  let reducerPrintMesh: THREE.Mesh | null = null

  root.traverse((child: THREE.Object3D) => {
    if (!(child instanceof THREE.Mesh)) return
    if (reducerPrintMesh) return

    const normalizedName = normalizeMeshName(child.name)
    if (normalizedName !== "cgab110mlv3002") return

    reducerPrintMesh = child
  })

  return reducerPrintMesh
}

function findUnicornBottlePrintMesh(root: THREE.Object3D, modelPath?: string) {
  if (!isUnicornBottleModelPath(modelPath)) return null

  let unicornPrintMesh: THREE.Mesh | null = null

  root.traverse((child: THREE.Object3D) => {
    if (!(child instanceof THREE.Mesh)) return
    if (unicornPrintMesh) return

    const normalizedName = normalizeMeshName(child.name)
    if (normalizedName !== "cgab110mlv3002") return

    unicornPrintMesh = child
  })

  return unicornPrintMesh
}

function clearUnicornBottleReducerPrintSleeves(root: THREE.Object3D, modelPath?: string) {
  if (!isUnicornBottleReducerModelPath(modelPath)) return

  const staleSleeves: THREE.Mesh[] = []
  root.traverse((child: THREE.Object3D) => {
    if (!(child instanceof THREE.Mesh)) return
    if (child.userData.mockupUnicornBottleReducerPrintSleeve !== true) return
    staleSleeves.push(child)
  })

  staleSleeves.forEach((sleeve) => {
    const parent = sleeve.parent
    if (parent) {
      parent.remove(sleeve)
    }

    sleeve.geometry?.dispose()

    const materials = Array.isArray(sleeve.material) ? sleeve.material : [sleeve.material]
    materials.forEach((material) => {
      if (
        material instanceof THREE.MeshBasicMaterial ||
        material instanceof THREE.MeshStandardMaterial ||
        material instanceof THREE.MeshPhysicalMaterial
      ) {
        material.map?.dispose()
      }
      material.dispose()
    })
  })
}

export function findPrimaryPrintAreaMeshes(root: THREE.Object3D, modelPath?: string) {
  if (isTopTube98mmModelPath(modelPath)) {
    const autoDetectedBody = findTopTube98mmContinuousBodyMesh(root, modelPath)
    if (autoDetectedBody) return [autoDetectedBody]
  }

  const unicornBottleBody = findUnicornBottlePrintMesh(root, modelPath)
  if (unicornBottleBody) return [unicornBottleBody]

  const unicornBottleReducerBody = findUnicornBottleReducerPrintMesh(root, modelPath)
  if (unicornBottleReducerBody) return [unicornBottleReducerBody]

  const meshes = findMainPrintAreaMeshes(root, modelPath)
  if (isMylarBagModelPath(modelPath)) {
    return ["plane001", "plane002"]
      .map((meshName) => meshes.find((mesh) => normalizeMeshName(mesh.name) === meshName))
      .filter((mesh): mesh is THREE.Mesh => Boolean(mesh))
  }

  if (isDomeJarModelPath(modelPath)) {
    const normalizedModelPath = modelPath?.toLowerCase() ?? ""
    const allDomeCandidates: THREE.Mesh[] = []
    root.traverse((child: THREE.Object3D) => {
      if (!(child instanceof THREE.Mesh)) return
      if (!isDomeJarFallbackCandidateMesh(child)) return
      allDomeCandidates.push(child)
    })

    if (normalizedModelPath.includes("4oz dome jars - white with white cap")) {
      const hardcodedBodyMesh = allDomeCandidates.find(
        (mesh) => normalizeMeshName(mesh.name) === "cylinder001"
      )
      if (hardcodedBodyMesh) return [hardcodedBodyMesh]
    }

    const preferredOrder = ["plane", "plane001", "plane002"] as const
    const ordered = preferredOrder
      .map((meshName) => allDomeCandidates.find((mesh) => normalizeMeshName(mesh.name) === meshName))
      .filter((mesh): mesh is THREE.Mesh => Boolean(mesh))

    if (ordered.length > 0) {
      const bestPlaneArea = Math.max(...ordered.map((mesh) => getPrimaryUvAreaForMesh(mesh)))
      const bestAnyArea = Math.max(...allDomeCandidates.map((mesh) => getPrimaryUvAreaForMesh(mesh)))
      const planeCoverageRatio = bestAnyArea > 0 ? bestPlaneArea / bestAnyArea : 1

      if (planeCoverageRatio >= 0.45) {
        return ordered
      }
    }

    const fallback = allDomeCandidates.filter(
      (mesh) => !DOME_JAR_PRINT_AREA_NAME_SET.has(normalizeMeshName(mesh.name))
    )

    if (fallback.length > 0) {
      let bestFallback: THREE.Mesh | null = null
      let bestArea = Number.NEGATIVE_INFINITY
      fallback.forEach((mesh) => {
        const area = getPrimaryUvAreaForMesh(mesh)
        if (area <= bestArea) return
        bestArea = area
        bestFallback = mesh
      })
      if (bestFallback) return [bestFallback]
    }

    return ordered.length > 0 ? ordered : meshes
  }

  // PET / pre-roll jars: resolve preferred wrap mesh before generic largest-UV fallback.
  const preferredPetJarMeshes = findPreferredPetJarPrintMesh(
    meshes.length > 0
      ? meshes
      : (() => {
          const allMeshes: THREE.Mesh[] = []
          root.traverse((child: THREE.Object3D) => {
            if (child instanceof THREE.Mesh) allMeshes.push(child)
          })
          return allMeshes
        })(),
    modelPath
  )
  if (preferredPetJarMeshes?.length) return preferredPetJarMeshes

  if (meshes.length <= 1) return meshes

  const preferredCorkedGlassTubeMeshes = findPreferredCorkedGlassTubePrintMesh(meshes, modelPath)
  if (preferredCorkedGlassTubeMeshes) return preferredCorkedGlassTubeMeshes

  const preferredTopTube98mmMeshes = findPreferredTopTube98mmPrintMesh(meshes, modelPath)
  if (preferredTopTube98mmMeshes) return preferredTopTube98mmMeshes

  const preferredMeshes = findPreferred13DramPrintMesh(meshes, modelPath)
  if (preferredMeshes) return preferredMeshes

  const preferred30DramMeshes = findPreferred30DramPrintMesh(meshes, modelPath)
  if (preferred30DramMeshes) return preferred30DramMeshes

  const preferred90DramMeshes = findPreferred90DramPrintMesh(meshes, modelPath)
  if (preferred90DramMeshes) return preferred90DramMeshes

  const preferredGrinderMeshes = findPreferredGrinderPrintMesh(meshes, modelPath)
  if (preferredGrinderMeshes) return preferredGrinderMeshes

  let bestMesh: THREE.Mesh | null = null
  let bestArea = Number.NEGATIVE_INFINITY

  meshes.forEach((mesh) => {
    const area = getPrimaryUvAreaForMesh(mesh)
    if (area <= bestArea) return
    bestArea = area
    bestMesh = mesh
  })

  return bestMesh ? [bestMesh] : meshes.slice(0, 1)
}

export function findPrimaryCapPrintSurfaceMeshes(root: THREE.Object3D) {
  const meshes = findCapPrintSurfaceMeshes(root)
  if (meshes.length <= 1) return meshes

  let bestMesh: THREE.Mesh | null = null
  let bestArea = Number.NEGATIVE_INFINITY

  meshes.forEach((mesh) => {
    const area = getPrimaryUvAreaForMesh(mesh)
    if (area <= bestArea) return
    bestArea = area
    bestMesh = mesh
  })

  return bestMesh ? [bestMesh] : meshes.slice(0, 1)
}

function ensureMeshHasUsableUv(mesh: THREE.Mesh, forceRemap = false) {
  const geometry = mesh.geometry
  const position = geometry.getAttribute("position") as THREE.BufferAttribute | undefined
  if (!position || position.count === 0) return

  const existingUv = geometry.getAttribute("uv") as THREE.BufferAttribute | undefined
  let minU = Number.POSITIVE_INFINITY
  let maxU = Number.NEGATIVE_INFINITY
  let minV = Number.POSITIVE_INFINITY
  let maxV = Number.NEGATIVE_INFINITY

  if (!forceRemap && existingUv && existingUv.count === position.count) {
    for (let index = 0; index < existingUv.count; index += 1) {
      const u = existingUv.getX(index)
      const v = existingUv.getY(index)
      minU = Math.min(minU, u)
      maxU = Math.max(maxU, u)
      minV = Math.min(minV, v)
      maxV = Math.max(maxV, v)
    }

    const uvWidth = maxU - minU
    const uvHeight = maxV - minV
    if (uvWidth > 0.02 && uvHeight > 0.02) return
  }

  const box = new THREE.Box3().setFromBufferAttribute(position)
  const size = box.getSize(new THREE.Vector3())

  const generatedUv = new Float32Array(position.count * 2)

  const radialSpread = Math.max(size.x, size.z)
  const verticalSpread = size.y
  const canUseCylindricalProjection = forceRemap && radialSpread > 0.005 && verticalSpread > 0.01

  if (canUseCylindricalProjection) {
    const minY = box.min.y
    const spanY = Math.max(box.max.y - box.min.y, 1e-5)

    for (let index = 0; index < position.count; index += 1) {
      const x = position.getX(index)
      const y = position.getY(index)
      const z = position.getZ(index)
      const angle = Math.atan2(z, x)
      const normalizedAngle = (angle + Math.PI) / (Math.PI * 2)
      const u = (normalizedAngle + 0.75) % 1
      const v = (y - minY) / spanY

      generatedUv[index * 2] = u
      generatedUv[index * 2 + 1] = v
    }
  } else {
    const axisSizes = [
      { axis: "x" as const, size: size.x },
      { axis: "y" as const, size: size.y },
      { axis: "z" as const, size: size.z },
    ].sort((a, b) => b.size - a.size)

    const axisA = axisSizes[0]?.axis ?? "x"
    const axisB = axisSizes[1]?.axis ?? "y"
    const minA = axisA === "x" ? box.min.x : axisA === "y" ? box.min.y : box.min.z
    const maxA = axisA === "x" ? box.max.x : axisA === "y" ? box.max.y : box.max.z
    const minB = axisB === "x" ? box.min.x : axisB === "y" ? box.min.y : box.min.z
    const maxB = axisB === "x" ? box.max.x : axisB === "y" ? box.max.y : box.max.z
    const spanA = Math.max(maxA - minA, 1e-5)
    const spanB = Math.max(maxB - minB, 1e-5)

    for (let index = 0; index < position.count; index += 1) {
      const x = position.getX(index)
      const y = position.getY(index)
      const z = position.getZ(index)
      const valueA = axisA === "x" ? x : axisA === "y" ? y : z
      const valueB = axisB === "x" ? x : axisB === "y" ? y : z

      generatedUv[index * 2] = (valueA - minA) / spanA
      generatedUv[index * 2 + 1] = (valueB - minB) / spanB
    }
  }

  geometry.setAttribute("uv", new THREE.BufferAttribute(generatedUv, 2))
  geometry.attributes.uv.needsUpdate = true
}

function ensureMeshHasFrontPlanarUv(mesh: THREE.Mesh) {
  const geometry = mesh.geometry
  const position = geometry.getAttribute("position") as THREE.BufferAttribute | undefined
  if (!position || position.count === 0) return

  const box = new THREE.Box3().setFromBufferAttribute(position)
  const spanX = Math.max(box.max.x - box.min.x, 1e-5)
  const spanY = Math.max(box.max.y - box.min.y, 1e-5)
  const generatedUv = new Float32Array(position.count * 2)

  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index)
    const y = position.getY(index)

    generatedUv[index * 2] = (x - box.min.x) / spanX
    generatedUv[index * 2 + 1] = (y - box.min.y) / spanY
  }

  geometry.setAttribute("uv", new THREE.BufferAttribute(generatedUv, 2))
  geometry.attributes.uv.needsUpdate = true
}

function applyCanvasTextureToMeshes(
  meshes: THREE.Mesh[],
  canvas: HTMLCanvasElement | null,
  options?: {
    forceNewTexture?: boolean
    isApprovedMesh?: (mesh: THREE.Mesh) => boolean
    ensureUsableUv?: boolean
    ensureFrontPlanarUv?: boolean
    applyDomeWrapShift?: boolean
    disableMipmaps?: boolean
  }
) {
  meshes.forEach((mesh) => {
    if (options?.isApprovedMesh && !options.isApprovedMesh(mesh)) return
    if (options?.ensureUsableUv) {
      ensureMeshHasUsableUv(mesh, true)
    }
    if (options?.ensureFrontPlanarUv) {
      ensureMeshHasFrontPlanarUv(mesh)
    }

    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]

    materials.forEach((material: THREE.Material) => {
      if (!("map" in material)) return

      const typedMaterial = material as THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial
      if (!("mockupOriginalMap" in typedMaterial.userData)) {
        typedMaterial.userData.mockupOriginalMap = typedMaterial.map ?? null
      }
      if (
        !("mockupOriginalColor" in typedMaterial.userData) &&
        "color" in typedMaterial &&
        typedMaterial.color instanceof THREE.Color
      ) {
        typedMaterial.userData.mockupOriginalColor = `#${typedMaterial.color.getHexString()}`
      }

      const currentTexture = typedMaterial.userData.mockupPrintTexture as THREE.CanvasTexture | undefined

      if (!canvas) {
        if (currentTexture) {
          currentTexture.dispose()
          delete typedMaterial.userData.mockupPrintTexture
        }

        typedMaterial.map = typedMaterial.userData.mockupOriginalMap ?? null
        if (
          "color" in typedMaterial &&
          typedMaterial.color instanceof THREE.Color &&
          typeof typedMaterial.userData.mockupOriginalColor === "string"
        ) {
          typedMaterial.color.set(typedMaterial.userData.mockupOriginalColor)
        }
        typedMaterial.needsUpdate = true
        return
      }

      const texture =
        !options?.forceNewTexture && currentTexture && currentTexture.image === canvas
          ? currentTexture
          : new THREE.CanvasTexture(canvas)

      if (currentTexture && currentTexture !== texture) {
        currentTexture.dispose()
      }

      texture.colorSpace = THREE.SRGBColorSpace
      texture.flipY = false
      texture.wrapS = THREE.RepeatWrapping
      texture.wrapT = THREE.ClampToEdgeWrapping
      texture.generateMipmaps = !options?.disableMipmaps
      texture.minFilter = options?.disableMipmaps ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter
      texture.magFilter = THREE.LinearFilter
      texture.anisotropy = options?.disableMipmaps ? 1 : 16
      texture.repeat.x = 1
      texture.repeat.y = 1
      texture.offset.x = options?.applyDomeWrapShift ? 0.5 : 0
      texture.offset.y = 0
      texture.center.set(0.5, 0.5)
      texture.rotation = 0
      texture.needsUpdate = true

      typedMaterial.map = texture
      typedMaterial.userData.mockupPrintTexture = texture
      typedMaterial.transparent = false
      typedMaterial.opacity = 1
      typedMaterial.depthWrite = true
      typedMaterial.side = THREE.DoubleSide

      if ("color" in typedMaterial && typedMaterial.color instanceof THREE.Color) {
        typedMaterial.color.set("#FFFFFF")
      }

      typedMaterial.needsUpdate = true
    })
  })
}

function applyDomeJarPrintVisibility(meshes: THREE.Mesh[], modelPath?: string) {
  if (!isDomeJarModelPath(modelPath)) return

  meshes.forEach((mesh) => {
    mesh.renderOrder = Math.max(mesh.renderOrder, 20)

    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    const printTexture = materials
      .map((material) => ("map" in material ? (material as THREE.MeshStandardMaterial).map : null))
      .find((texture): texture is THREE.Texture => Boolean(texture))

    if (printTexture) {
      const existingTextureMaterial = materials.find(
        (material): material is THREE.MeshBasicMaterial =>
          material instanceof THREE.MeshBasicMaterial && material.userData.mockupDomeJarPrintMaterial === true
      )

      const labelMaterial =
        existingTextureMaterial ??
        new THREE.MeshBasicMaterial({
          color: "#FFFFFF",
          map: printTexture,
          side: THREE.DoubleSide,
          transparent: false,
        })

      labelMaterial.map = printTexture
      printTexture.needsUpdate = true
      labelMaterial.color.set("#FFFFFF")
      // Planar dome labels need DoubleSide; cylinders can stay FrontSide.
      labelMaterial.side = isCylindricalPrintMesh(mesh) ? THREE.FrontSide : THREE.DoubleSide
      labelMaterial.transparent = true
      labelMaterial.opacity = 1
      labelMaterial.alphaTest = isCylindricalPrintMesh(mesh) ? 0.05 : 0.01
      labelMaterial.depthTest = true
      labelMaterial.depthWrite = true
      labelMaterial.polygonOffset = true
      labelMaterial.polygonOffsetFactor = -2
      labelMaterial.polygonOffsetUnits = -2
      labelMaterial.toneMapped = false
      labelMaterial.userData.mockupDomeJarPrintMaterial = true
      labelMaterial.userData.mockupPrintTexture = printTexture
      labelMaterial.needsUpdate = true
      mesh.material = labelMaterial
      return
    }

    materials.forEach((material: THREE.Material) => {
      if (!("map" in material)) return

      material.side = isCylindricalPrintMesh(mesh) ? THREE.FrontSide : THREE.DoubleSide
      material.transparent = true
      material.alphaTest = isCylindricalPrintMesh(mesh) ? 0.05 : 0.01
      material.depthTest = true
      material.depthWrite = true
      material.polygonOffset = true
      material.polygonOffsetFactor = -2
      material.polygonOffsetUnits = -2
      material.needsUpdate = true
    })
  })
}

function applyTopTube98mmPrintVisibility(meshes: THREE.Mesh[], modelPath?: string) {
  if (!isTopTube98mmModelPath(modelPath)) return

  meshes.forEach((mesh) => {
    mesh.renderOrder = Math.max(mesh.renderOrder, 30)

    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    const printTexture = materials
      .map((material) => ("map" in material ? (material as THREE.MeshStandardMaterial).map : null))
      .find((texture): texture is THREE.Texture => Boolean(texture))

    if (!printTexture) return

    const existingTextureMaterial = materials.find(
      (material): material is THREE.MeshBasicMaterial =>
        material instanceof THREE.MeshBasicMaterial && material.userData.mockupTopTubePrintMaterial === true
    )

    const labelMaterial =
      existingTextureMaterial ??
      new THREE.MeshBasicMaterial({
        color: "#FFFFFF",
        map: printTexture,
        side: THREE.DoubleSide,
        transparent: false,
      })

    labelMaterial.map = printTexture
    printTexture.needsUpdate = true
    labelMaterial.color.set("#FFFFFF")
    labelMaterial.side = THREE.FrontSide
    labelMaterial.transparent = true
    labelMaterial.alphaTest = 0.05
    labelMaterial.opacity = 1
    labelMaterial.depthTest = true
    labelMaterial.depthWrite = true
    labelMaterial.polygonOffset = true
    labelMaterial.polygonOffsetFactor = -2
    labelMaterial.polygonOffsetUnits = -2
    labelMaterial.toneMapped = false
    labelMaterial.userData.mockupTopTubePrintMaterial = true
    labelMaterial.userData.mockupPrintTexture = printTexture
    labelMaterial.needsUpdate = true

    mesh.material = labelMaterial
  })
}

function clearTopTube98mmNonPrimaryPrintMeshes(
  root: THREE.Object3D,
  selectedMeshes: Set<THREE.Mesh>,
  modelPath?: string
) {
  if (!isTopTube98mmModelPath(modelPath)) return

  root.traverse((child: THREE.Object3D) => {
    if (!(child instanceof THREE.Mesh) || selectedMeshes.has(child)) return
    const normalizedName = normalizeMeshName(child.name)
    if (!["cylinder", "cylinder001", "cylinder002", "cylinder003"].includes(normalizedName)) return

    const materials = Array.isArray(child.material) ? child.material : [child.material]
    materials.forEach((material: THREE.Material) => {
      if (!("map" in material)) return

      const typedMaterial = material as THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial
      const currentTexture = typedMaterial.userData.mockupPrintTexture as THREE.CanvasTexture | undefined
      if (currentTexture) {
        currentTexture.dispose()
        delete typedMaterial.userData.mockupPrintTexture
      }

      typedMaterial.map = typedMaterial.userData.mockupOriginalMap ?? null
      if (
        "color" in typedMaterial &&
        typedMaterial.color instanceof THREE.Color &&
        typeof typedMaterial.userData.mockupOriginalColor === "string"
      ) {
        typedMaterial.color.set(typedMaterial.userData.mockupOriginalColor)
      }

      typedMaterial.needsUpdate = true
    })
  })
}

function clearPreRollPetJarNonPrimaryPrintMeshes(
  root: THREE.Object3D,
  selectedMeshes: Set<THREE.Mesh>,
  modelPath?: string
) {
  if (!isPreRollPetJarModelPath(modelPath)) return

  root.traverse((child: THREE.Object3D) => {
    if (!(child instanceof THREE.Mesh) || selectedMeshes.has(child)) return

    const normalizedName = normalizeMeshName(child.name)
    if (!["cylinder", "cylinder001", "cylinder002", "cylinder003", "cylinder004"].includes(normalizedName)) return

    const materials = Array.isArray(child.material) ? child.material : [child.material]
    materials.forEach((material: THREE.Material) => {
      if (!("map" in material)) return

      const typedMaterial = material as THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial
      const currentTexture = typedMaterial.userData.mockupPrintTexture as THREE.CanvasTexture | undefined
      if (currentTexture) {
        currentTexture.dispose()
        delete typedMaterial.userData.mockupPrintTexture
      }

      typedMaterial.map = typedMaterial.userData.mockupOriginalMap ?? null
      if (
        "color" in typedMaterial &&
        typedMaterial.color instanceof THREE.Color &&
        typeof typedMaterial.userData.mockupOriginalColor === "string"
      ) {
        typedMaterial.color.set(typedMaterial.userData.mockupOriginalColor)
      }

      typedMaterial.needsUpdate = true
    })
  })
}

export function getFallbackPrintSurfaceDimensions(modelPath: string) {
  if (isUnicornBottleModelPath(modelPath)) {
    return {
      aspectRatio: 0.44,
      heightMm: 78,
      textureHeight: DEFAULT_TEXTURE_WIDTH,
      textureWidth: Math.max(512, Math.round(DEFAULT_TEXTURE_WIDTH * 0.44)),
      widthMm: 34,
    } satisfies PrintSurfaceDimensions
  }

  if (isUnicornBottleReducerModelPath(modelPath)) {
    return {
      aspectRatio: 0.45,
      heightMm: 66,
      textureHeight: DEFAULT_TEXTURE_WIDTH,
      textureWidth: Math.max(512, Math.round(DEFAULT_TEXTURE_WIDTH * 0.45)),
      widthMm: 30,
    } satisfies PrintSurfaceDimensions
  }

  const lower = modelPath.toLowerCase()
  const aspectRatio =
    lower.includes("mylar") ? 0.78 : lower.includes("tube") ? 1.45 : DEFAULT_PRINT_WIDTH_MM / DEFAULT_PRINT_HEIGHT_MM

  const widthMm = DEFAULT_PRINT_WIDTH_MM
  const heightMm =
    lower.includes("mylar")
      ? 260
      : lower.includes("tube")
        ? 140
        : Math.max(48, Math.round((widthMm / aspectRatio) * 10) / 10)

  return {
    aspectRatio: widthMm / heightMm,
    heightMm,
    textureHeight: Math.max(512, Math.round(DEFAULT_TEXTURE_WIDTH / Math.max(widthMm / heightMm, 0.1))),
    textureWidth: DEFAULT_TEXTURE_WIDTH,
    widthMm,
  } satisfies PrintSurfaceDimensions
}

export function getPrintSurfaceInfo(root: THREE.Object3D, modelPath: string) {
  if (isUnicornBottleModelPath(modelPath)) {
    return {
      capSurface: null,
      dimensions: getFallbackPrintSurfaceDimensions(modelPath),
      segments: [],
    } satisfies PrintSurfaceInfo
  }

  const meshes = findPrimaryPrintAreaMeshes(root, modelPath)
  const capMeshes = findPrimaryCapPrintSurfaceMeshes(root)

  const buildSurfaceInfo = (targetMeshes: THREE.Mesh[], fallbackDimensions: PrintSurfaceDimensions) => {
    if (targetMeshes.length === 0) return null

    const allTriangles = extractUvTriangles(targetMeshes)
    const primaryTriangles = selectPrimaryUvIsland(allTriangles)
    const aspectRatio = computeUvAspectRatio(primaryTriangles)
    const widthMm = fallbackDimensions.widthMm
    const heightMm = Math.max(
      24,
      Math.round((widthMm / Math.max(aspectRatio, 0.1)) * 10) / 10
    )

    return {
      dimensions: {
        aspectRatio,
        heightMm,
        textureHeight: Math.max(512, Math.round(DEFAULT_TEXTURE_WIDTH / Math.max(aspectRatio, 0.1))),
        textureWidth: DEFAULT_TEXTURE_WIDTH,
        widthMm,
      },
      segments: computeUvSegments(primaryTriangles),
    } satisfies { dimensions: PrintSurfaceDimensions; segments: UvSegment[] }
  }

  if (meshes.length === 0) {
    return {
      capSurface: buildSurfaceInfo(capMeshes, {
        aspectRatio: 1,
        heightMm: DEFAULT_PRINT_HEIGHT_MM,
        textureHeight: DEFAULT_TEXTURE_WIDTH,
        textureWidth: DEFAULT_TEXTURE_WIDTH,
        widthMm: DEFAULT_PRINT_HEIGHT_MM,
      }),
      dimensions: getFallbackPrintSurfaceDimensions(modelPath),
      segments: [],
    } satisfies PrintSurfaceInfo
  }

  const fallback = getFallbackPrintSurfaceDimensions(modelPath)
  const mainSurface = buildSurfaceInfo(meshes, fallback)
  const capSurface = buildSurfaceInfo(capMeshes, {
    aspectRatio: 1,
    heightMm: Math.min(fallback.heightMm, fallback.widthMm),
    textureHeight: DEFAULT_TEXTURE_WIDTH,
    textureWidth: DEFAULT_TEXTURE_WIDTH,
    widthMm: Math.min(fallback.heightMm, fallback.widthMm),
  })

  return {
    capSurface,
    dimensions: mainSurface?.dimensions ?? fallback,
    segments: mainSurface?.segments ?? [],
  } satisfies PrintSurfaceInfo
}

export function getPrintAreaFacingRotationDegrees(root: THREE.Object3D, modelPath?: string) {
  const mesh = findPrimaryPrintAreaMeshes(root, modelPath)[0]
  if (!mesh) return 0

  const position = mesh.geometry.getAttribute("position")
  const uv = mesh.geometry.getAttribute("uv")
  if (!position || !uv) return 0

  root.updateWorldMatrix(true, true)
  const modelCenter = new THREE.Box3().setFromObject(root).getCenter(new THREE.Vector3())
  const candidate = new THREE.Vector3()
  const direction = new THREE.Vector3()
  let totalWeight = 0

  for (let index = 0; index < Math.min(position.count, uv.count); index += 1) {
    const uWeight = 1 - Math.abs(uv.getX(index) - 0.5) / 0.16
    const vWeight = 1 - Math.abs(uv.getY(index) - 0.5) / 0.42
    const weight = clamp01(uWeight) * clamp01(vWeight)
    if (weight <= 0) continue

    candidate
      .set(position.getX(index), position.getY(index), position.getZ(index))
      .applyMatrix4(mesh.matrixWorld)
      .sub(modelCenter)

    candidate.y = 0
    if (candidate.lengthSq() < 0.0000001) continue
    direction.addScaledVector(candidate.normalize(), weight)
    totalWeight += weight
  }

  if (totalWeight <= 0 || direction.lengthSq() < 0.0000001) {
    const meshCenter = new THREE.Box3().setFromObject(mesh).getCenter(new THREE.Vector3()).sub(modelCenter)
    meshCenter.y = 0
    if (meshCenter.lengthSq() < 0.0000001) return 0
    let fallbackRotation = THREE.MathUtils.radToDeg(-Math.atan2(meshCenter.x, meshCenter.z))
    if (modelPath?.toLowerCase().includes("4oz dome jars - white with white cap")) {
      fallbackRotation += 180
    }
    return fallbackRotation
  }

  direction.normalize()
  let rotation = THREE.MathUtils.radToDeg(-Math.atan2(direction.x, direction.z))
  if (modelPath?.toLowerCase().includes("4oz dome jars - white with white cap")) {
    rotation += 180
  }
  return rotation
}

function drawFinishOverlays(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  options?: {
    extraFinishes?: string[]
    labelFinishes?: string[]
    stickerMaterials?: string[]
  }
) {
  const overlayFlags = getFinishOverlayFlags({
    extraFinishes: options?.extraFinishes ?? [],
    finishes: options?.labelFinishes ?? [],
    stickerMaterial: getPrimarySelectedValue(options?.stickerMaterials ?? []),
  })
  const selectedLabelFinish = getPrimarySelectedValue(options?.labelFinishes ?? [])
  const selectedExtraFinish = getPrimarySelectedValue(options?.extraFinishes ?? [])
  const selectedStickerMaterial = getPrimarySelectedValue(options?.stickerMaterials ?? [])

  if (
    !overlayFlags.hasGloss &&
    !overlayFlags.hasSpotGloss &&
    !overlayFlags.hasMatte &&
    !overlayFlags.hasSoftTouch &&
    !overlayFlags.hasDrip &&
    !overlayFlags.hasSatin &&
    !overlayFlags.isHolographic &&
    !overlayFlags.hasSpotFoil &&
    !overlayFlags.isSilver &&
    !overlayFlags.isPaper
  ) {
    return
  }

  context.save()

  const diagonalGloss = context.createLinearGradient(-width * 0.1, 0, width * 1.1, height)
  diagonalGloss.addColorStop(0, "rgba(255,255,255,0)")
  diagonalGloss.addColorStop(0.22, "rgba(255,255,255,0.08)")
  diagonalGloss.addColorStop(0.35, "rgba(255,255,255,0.28)")
  diagonalGloss.addColorStop(0.48, "rgba(255,255,255,0.05)")
  diagonalGloss.addColorStop(0.65, "rgba(255,255,255,0.18)")
  diagonalGloss.addColorStop(1, "rgba(255,255,255,0)")

  if (selectedLabelFinish === "Gloss UV") {
    context.globalCompositeOperation = "screen"
    context.fillStyle = diagonalGloss
    context.fillRect(0, 0, width, height)

    const uvStripe = context.createLinearGradient(0, height * 0.18, width, height * 0.6)
    uvStripe.addColorStop(0, "rgba(255,255,255,0)")
    uvStripe.addColorStop(0.34, "rgba(255,255,255,0.06)")
    uvStripe.addColorStop(0.5, "rgba(255,255,255,0.34)")
    uvStripe.addColorStop(0.68, "rgba(255,255,255,0.08)")
    uvStripe.addColorStop(1, "rgba(255,255,255,0)")
    context.fillStyle = uvStripe
    context.fillRect(0, 0, width, height)
  } else if (selectedLabelFinish === "Gloss Laminated") {
    const laminateBand = context.createLinearGradient(0, 0, width, 0)
    laminateBand.addColorStop(0, "rgba(255,255,255,0.04)")
    laminateBand.addColorStop(0.24, "rgba(255,255,255,0.12)")
    laminateBand.addColorStop(0.52, "rgba(255,255,255,0.2)")
    laminateBand.addColorStop(0.75, "rgba(255,255,255,0.08)")
    laminateBand.addColorStop(1, "rgba(255,255,255,0.03)")
    context.globalCompositeOperation = "screen"
    context.fillStyle = laminateBand
    context.fillRect(0, 0, width, height)
  } else if (selectedLabelFinish === "Spot Gloss") {
    context.globalCompositeOperation = "screen"
    context.fillStyle = diagonalGloss
    context.fillRect(0, 0, width, height)

    const glossySpotA = context.createRadialGradient(
      width * 0.34,
      height * 0.32,
      0,
      width * 0.34,
      height * 0.32,
      width * 0.18
    )
    glossySpotA.addColorStop(0, "rgba(255,255,255,0.3)")
    glossySpotA.addColorStop(0.46, "rgba(255,255,255,0.12)")
    glossySpotA.addColorStop(1, "rgba(255,255,255,0)")
    context.fillStyle = glossySpotA
    context.fillRect(0, 0, width, height)

    const glossySpotB = context.createRadialGradient(
      width * 0.7,
      height * 0.58,
      0,
      width * 0.7,
      height * 0.58,
      width * 0.15
    )
    glossySpotB.addColorStop(0, "rgba(255,255,255,0.26)")
    glossySpotB.addColorStop(0.42, "rgba(255,255,255,0.08)")
    glossySpotB.addColorStop(1, "rgba(255,255,255,0)")
    context.fillStyle = glossySpotB
    context.fillRect(0, 0, width, height)
  } else if (selectedLabelFinish === "Gloss") {
    const glossGradient = context.createLinearGradient(0, 0, width, height)
    glossGradient.addColorStop(0, "rgba(255,255,255,0.12)")
    glossGradient.addColorStop(0.32, "rgba(255,255,255,0.03)")
    glossGradient.addColorStop(0.55, "rgba(255,255,255,0.16)")
    glossGradient.addColorStop(1, "rgba(255,255,255,0)")
    context.globalCompositeOperation = "screen"
    context.fillStyle = glossGradient
    context.fillRect(0, 0, width, height)
  } else if (selectedLabelFinish === "Satin") {
    const satinSweep = context.createLinearGradient(0, height * 0.2, width, height * 0.2)
    satinSweep.addColorStop(0, "rgba(255,255,255,0)")
    satinSweep.addColorStop(0.4, "rgba(255,255,255,0.12)")
    satinSweep.addColorStop(0.5, "rgba(255,255,255,0.18)")
    satinSweep.addColorStop(0.62, "rgba(255,255,255,0.08)")
    satinSweep.addColorStop(1, "rgba(255,255,255,0)")
    context.globalCompositeOperation = "screen"
    context.fillStyle = satinSweep
    context.fillRect(0, 0, width, height)
  } else if (overlayFlags.hasGloss || overlayFlags.hasSpotGloss || overlayFlags.hasSatin) {
    context.globalCompositeOperation = "screen"
    context.fillStyle = diagonalGloss
    context.fillRect(0, 0, width, height)

    const rimLight = context.createRadialGradient(
      width * 0.28,
      height * 0.18,
      0,
      width * 0.28,
      height * 0.18,
      width * 0.54
    )
    rimLight.addColorStop(0, "rgba(255,255,255,0.22)")
    rimLight.addColorStop(0.42, "rgba(255,255,255,0.1)")
    rimLight.addColorStop(1, "rgba(255,255,255,0)")
    context.fillStyle = rimLight
    context.fillRect(0, 0, width, height)
  }

  if (selectedLabelFinish === "Softouch Lamination") {
    context.globalCompositeOperation = "multiply"
    context.fillStyle = "rgba(226,226,226,0.18)"
    context.fillRect(0, 0, width, height)

    context.globalCompositeOperation = "soft-light"
    for (let index = 0; index < 80; index += 1) {
      const x = ((index * 29) % 100) / 100 * width
      const y = ((index * 61) % 100) / 100 * height
      context.fillStyle = index % 2 === 0 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.03)"
      context.fillRect(x, y, 2, 2)
    }
  } else if (selectedLabelFinish === "Matte Lamination") {
    context.globalCompositeOperation = "multiply"
    context.fillStyle = "rgba(212,212,212,0.14)"
    context.fillRect(0, 0, width, height)

    context.globalCompositeOperation = "overlay"
    for (let index = 0; index < 54; index += 1) {
      const x = ((index * 37) % 100) / 100 * width
      const y = ((index * 53) % 100) / 100 * height
      context.fillStyle = index % 2 === 0 ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.022)"
      context.fillRect(x, y, 1.5, 1.5)
    }
  } else if (overlayFlags.hasMatte || overlayFlags.hasSoftTouch || overlayFlags.isPaper) {
    context.globalCompositeOperation = "multiply"
    context.fillStyle = overlayFlags.hasSoftTouch ? "rgba(235,235,235,0.18)" : "rgba(210,210,210,0.12)"
    context.fillRect(0, 0, width, height)

    context.globalCompositeOperation = "overlay"
    for (let index = 0; index < 56; index += 1) {
      const x = ((index * 37) % 100) / 100 * width
      const y = ((index * 53) % 100) / 100 * height
      const size = 1 + (index % 3)
      context.fillStyle = index % 2 === 0 ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.025)"
      context.fillRect(x, y, size, size)
    }
  }

  if (selectedLabelFinish === "Drip Off" || overlayFlags.hasDrip) {
    context.globalCompositeOperation = "overlay"
    for (let index = 0; index < 7; index += 1) {
      const x = (width / 7) * index
      const stripe = context.createLinearGradient(x, 0, x + width * 0.14, 0)
      stripe.addColorStop(0, "rgba(255,255,255,0)")
      stripe.addColorStop(0.45, "rgba(255,255,255,0.16)")
      stripe.addColorStop(1, "rgba(255,255,255,0)")
      context.fillStyle = stripe
      context.fillRect(x, 0, width * 0.14, height)
    }

    const wetEdge = context.createLinearGradient(0, 0, 0, height)
    wetEdge.addColorStop(0, "rgba(255,255,255,0.18)")
    wetEdge.addColorStop(0.5, "rgba(255,255,255,0.03)")
    wetEdge.addColorStop(1, "rgba(255,255,255,0)")
    context.fillStyle = wetEdge
    context.fillRect(0, 0, width, height * 0.26)
  }

  if (selectedStickerMaterial === "Holographic" || overlayFlags.isHolographic) {
    const holoGradient = context.createLinearGradient(0, height * 0.15, width, height * 0.85)
    holoGradient.addColorStop(0, "rgba(255,0,153,0.16)")
    holoGradient.addColorStop(0.2, "rgba(0,204,255,0.14)")
    holoGradient.addColorStop(0.4, "rgba(102,255,102,0.12)")
    holoGradient.addColorStop(0.65, "rgba(255,255,0,0.12)")
    holoGradient.addColorStop(1, "rgba(255,128,0,0.14)")
    context.globalCompositeOperation = "screen"
    context.fillStyle = holoGradient
    context.fillRect(0, 0, width, height)

    for (let index = 0; index < 9; index += 1) {
      const band = context.createLinearGradient(
        (width / 9) * index,
        0,
        (width / 9) * index + width * 0.16,
        height
      )
      band.addColorStop(0, "rgba(255,255,255,0)")
      band.addColorStop(0.5, "rgba(255,255,255,0.18)")
      band.addColorStop(1, "rgba(255,255,255,0)")
      context.fillStyle = band
      context.fillRect((width / 9) * index, 0, width * 0.16, height)
    }
  }

  if (selectedStickerMaterial === "Silver") {
    const silverGradient = context.createLinearGradient(0, 0, width, 0)
    silverGradient.addColorStop(0, "rgba(255,255,255,0.06)")
    silverGradient.addColorStop(0.25, "rgba(220,228,255,0.16)")
    silverGradient.addColorStop(0.48, "rgba(255,255,255,0.28)")
    silverGradient.addColorStop(0.7, "rgba(221,225,235,0.14)")
    silverGradient.addColorStop(1, "rgba(255,255,255,0.05)")
    context.globalCompositeOperation = "screen"
    context.fillStyle = silverGradient
    context.fillRect(0, 0, width, height)
  } else if (selectedExtraFinish === "Spot Foil" || overlayFlags.hasSpotFoil) {
    const foilGradient = context.createLinearGradient(0, 0, width, 0)
    foilGradient.addColorStop(0, "rgba(255,241,194,0.05)")
    foilGradient.addColorStop(0.3, "rgba(255,223,145,0.18)")
    foilGradient.addColorStop(0.5, "rgba(255,248,217,0.3)")
    foilGradient.addColorStop(0.72, "rgba(255,210,116,0.16)")
    foilGradient.addColorStop(1, "rgba(255,241,194,0.04)")
    context.globalCompositeOperation = "screen"
    context.fillStyle = foilGradient
    context.fillRect(0, 0, width, height)

    const foilHotspot = context.createRadialGradient(
      width * 0.72,
      height * 0.34,
      0,
      width * 0.72,
      height * 0.34,
      width * 0.3
    )
    foilHotspot.addColorStop(0, "rgba(255,246,214,0.28)")
    foilHotspot.addColorStop(0.38, "rgba(255,219,140,0.12)")
    foilHotspot.addColorStop(1, "rgba(255,255,255,0)")
    context.fillStyle = foilHotspot
    context.fillRect(0, 0, width, height)
  } else if (overlayFlags.isSilver) {
    const foilGradient = context.createLinearGradient(0, 0, width, 0)
    foilGradient.addColorStop(0, "rgba(255,255,255,0.05)")
    foilGradient.addColorStop(0.35, "rgba(255,255,255,0.24)")
    foilGradient.addColorStop(0.5, "rgba(230,230,230,0.08)")
    foilGradient.addColorStop(0.7, "rgba(255,255,255,0.22)")
    foilGradient.addColorStop(1, "rgba(255,255,255,0.04)")
    context.globalCompositeOperation = "screen"
    context.fillStyle = foilGradient
    context.fillRect(0, 0, width, height)
  }

  if (selectedStickerMaterial === "Clear") {
    const clearEdge = context.createLinearGradient(0, 0, width, height)
    clearEdge.addColorStop(0, "rgba(255,255,255,0.12)")
    clearEdge.addColorStop(0.3, "rgba(255,255,255,0.03)")
    clearEdge.addColorStop(0.7, "rgba(255,255,255,0.09)")
    clearEdge.addColorStop(1, "rgba(255,255,255,0)")
    context.globalCompositeOperation = "screen"
    context.fillStyle = clearEdge
    context.fillRect(0, 0, width, height)
  }

  if (selectedStickerMaterial === "Paper") {
    context.globalCompositeOperation = "multiply"
    for (let index = 0; index < 75; index += 1) {
      const x = ((index * 47) % 100) / 100 * width
      const y = ((index * 31) % 100) / 100 * height
      context.fillStyle = index % 3 === 0 ? "rgba(96,88,74,0.03)" : "rgba(255,255,255,0.03)"
      context.fillRect(x, y, 1, 3)
    }
  }

  if (selectedExtraFinish === "3D Raised UV") {
    context.globalCompositeOperation = "screen"
    for (let index = 0; index < 6; index += 1) {
      const startX = (width / 6) * index
      const raisedBand = context.createLinearGradient(startX, 0, startX + width * 0.18, 0)
      raisedBand.addColorStop(0, "rgba(255,255,255,0)")
      raisedBand.addColorStop(0.42, "rgba(255,255,255,0.12)")
      raisedBand.addColorStop(0.54, "rgba(255,255,255,0.22)")
      raisedBand.addColorStop(0.72, "rgba(0,0,0,0.05)")
      raisedBand.addColorStop(1, "rgba(255,255,255,0)")
      context.fillStyle = raisedBand
      context.fillRect(startX, 0, width * 0.18, height)
    }
  }

  context.restore()
}

function drawDebugCenterDot(context: CanvasRenderingContext2D, width: number, height: number) {
  const radius = Math.max(12, Math.round(Math.min(width, height) * 0.012))
  const centerX = width / 2
  const centerY = height / 2

  context.save()
  context.beginPath()
  context.arc(centerX, centerY, radius, 0, Math.PI * 2)
  context.fillStyle = "#FF2D2D"
  context.fill()
  context.lineWidth = Math.max(2, Math.round(radius * 0.18))
  context.strokeStyle = "rgba(255,255,255,0.9)"
  context.stroke()
  context.restore()
}

export async function drawPrintDesignToCanvas(
  canvas: HTMLCanvasElement,
  layers: Layer[],
  dimensions: PrintSurfaceDimensions,
  options?: {
    baseColor?: string | null
    extraFinishes?: string[]
    labelFinishes?: string[]
    stickerMaterials?: string[]
    transparentBackground?: boolean
    debugCenterDot?: boolean
    repeatAcrossWrap?: boolean
    mirrorDesignX?: boolean
    strongWatermark?: boolean
    mirrorPlaceholderX?: boolean
  }
) {
  canvas.width = dimensions.textureWidth
  canvas.height = dimensions.textureHeight

  const context = canvas.getContext("2d")
  if (!context) return

  context.clearRect(0, 0, canvas.width, canvas.height)
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = "high"
  const transparentBackground = options?.transparentBackground === true
  const mirrorDesignX = options?.mirrorDesignX === true
  const strongWatermark = options?.strongWatermark === true
  const mirrorPlaceholderX = options?.mirrorPlaceholderX === true

  if (!transparentBackground) {
    context.fillStyle = options?.baseColor ?? "#ffffff"
    context.fillRect(0, 0, canvas.width, canvas.height)
    await drawPersistentWatermark(
      context,
      canvas.width,
      canvas.height,
      options?.baseColor,
      false,
      strongWatermark,
      mirrorPlaceholderX
    )
  }

  if (!hasRenderableDesign(layers)) {
    if (!transparentBackground) {
      await drawPersistentWatermark(
        context,
        canvas.width,
        canvas.height,
        options?.baseColor,
        true,
        strongWatermark,
        mirrorPlaceholderX
      )
      await drawPlaceholderState(
        context,
        canvas.width,
        canvas.height,
        dimensions,
        options?.baseColor,
        strongWatermark,
        mirrorPlaceholderX
      )
    }
    if (options?.debugCenterDot) {
      drawDebugCenterDot(context, canvas.width, canvas.height)
    }
    return
  }

  const images = layers.filter((layer) => layer.type === "image" && layer.preview)
  const texts = layers.filter((layer) => layer.type === "text" && typeof layer.text === "string" && layer.text.trim().length > 0)

  const loadedImageResults = await Promise.allSettled(
    images.map(async (layer) => ({
      image: await loadImageElement(layer.preview!),
      layer,
    }))
  )

  const loadedImages = loadedImageResults
    .filter(
      (
        result
      ): result is PromiseFulfilledResult<{
        image: HTMLImageElement
        layer: Layer
      }> => result.status === "fulfilled"
    )
    .map((result) => result.value)

  if (loadedImages.length === 0 && texts.length === 0) {
    if (!transparentBackground) {
      await drawPlaceholderState(
        context,
        canvas.width,
        canvas.height,
        dimensions,
        options?.baseColor,
        strongWatermark,
        mirrorPlaceholderX
      )
    }
    return
  }

  const wrapOffsets = options?.repeatAcrossWrap ? [-1, 0, 1] : [0]

  loadedImages.forEach(({ image, layer }, index) => {
    const frame = getLayerFrame(layer, canvas.width, canvas.height, index)
    wrapOffsets.forEach((wrapOffset) => {
      context.save()
      context.globalAlpha = layer.opacity ?? 1

      const centerX = frame.x + frame.width / 2 + wrapOffset * canvas.width
      const centerY = frame.y + frame.height / 2

      context.translate(centerX, centerY)
      context.rotate(((layer.rotation ?? 0) * Math.PI) / 180)
      context.scale((layer.flipX ? -1 : 1) * (mirrorDesignX ? -1 : 1), layer.flipY ? -1 : 1)
      context.drawImage(image, -frame.width / 2, -frame.height / 2, frame.width, frame.height)
      context.restore()
    })
  })

  texts.forEach((layer, index) => {
    const frame = getLayerFrame(layer, canvas.width, canvas.height, index)
    const fontSize = Math.max(34, Math.round((layer.fontSize ?? 0.075) * canvas.height))

    wrapOffsets.forEach((wrapOffset) => {
      context.save()
      context.globalAlpha = layer.opacity ?? 1
      context.font = `600 ${fontSize}px Inter, Arial, sans-serif`
      context.fillStyle = layer.color ?? "#0F172A"
      context.textAlign = "center"
      context.textBaseline = "middle"

      const text = layer.text?.trim() ?? ""
      if (!text) {
        context.restore()
        return
      }
      const centerX = frame.x + frame.width / 2 + wrapOffset * canvas.width
      const centerY = frame.y + frame.height / 2

      context.translate(centerX, centerY)
      context.rotate(((layer.rotation ?? 0) * Math.PI) / 180)
      context.scale((layer.flipX ? -1 : 1) * (mirrorDesignX ? -1 : 1), layer.flipY ? -1 : 1)
      context.fillText(text, 0, 0, frame.width * 0.9)
      context.restore()
    })
  })

  drawFinishOverlays(context, canvas.width, canvas.height, {
    extraFinishes: options?.extraFinishes,
    labelFinishes: options?.labelFinishes,
    stickerMaterials: options?.stickerMaterials,
  })

  if (options?.debugCenterDot) {
    drawDebugCenterDot(context, canvas.width, canvas.height)
  }
}

/**
 * Per-model UV correction table.
 * Fixes UV mapping issues that exist in the GLB exports without requiring
 * re-export from Blender. Applied after the print texture is set on the mesh.
 *
 * flipY: flips vertical UV axis (fixes upside-down labels)
 * mirrorX: mirrors horizontal UV axis (fixes reversed/mirrored labels)
 */
type UvCorrection = { flipY?: boolean; mirrorX?: boolean; rotation?: number }

const MODEL_UV_CORRECTIONS: Array<{ pattern: RegExp; correction: UvCorrection }> = [
  // Top Tube 98mm (clear/white): force mirrored-axis correction explicitly
  { pattern: /top\s*tube\s*98\s*mm\s*-\s*clear\.glb/i, correction: { mirrorX: true } },
  { pattern: /top\s*tube\s*98\s*mm\s*-\s*white\.glb/i, correction: { mirrorX: true } },
  // B3-19: 98mm Tube UV map reversed (image mirrored)
  { pattern: /98\s*mm.*tube/i, correction: { mirrorX: true } },
  { pattern: /tube.*98\s*mm/i, correction: { mirrorX: true } },
  // Spiral bottle variants should use native UV orientation.
  // (Forced mirror causes reversed text on several SKUs.)
  // B4-08/09/10/11/12: Unicorn Bottle series — UV map issues
  // The unicorn bottle body has the UV unwrapped with a flipped vertical axis
  { pattern: /unicorn.*bottle/i, correction: { flipY: true } },
  { pattern: /bottle.*unicorn/i, correction: { flipY: true } },
  // Dome Jars: Label renders inverted (rotated 180 degrees)
  { pattern: /dome\s*jars?/i, correction: { rotation: Math.PI } },
  // All PET Jars: Label renders mirrored horizontally
  { pattern: /pet\s*round|pet-jars/i, correction: { mirrorX: true } },
]

function getUvCorrectionForModel(modelPath: string): UvCorrection | null {
  const decoded = (() => {
    try { return decodeURIComponent(modelPath) } catch { return modelPath }
  })()

  // Unicorn bottle reducer models use a custom cylindrical print sleeve.
  // Applying the generic unicorn flipY correction here inverts the label.
  if (isUnicornBottleReducerModelPath(decoded) || isUnicornBottleModelPath(decoded)) {
    return null
  }

  for (const entry of MODEL_UV_CORRECTIONS) {
    if (entry.pattern.test(decoded)) return entry.correction
  }
  return null
}

function applyUvCorrections(meshes: THREE.Mesh[], modelPath: string) {
  const correction = getUvCorrectionForModel(modelPath)
  if (!correction) return

  meshes.forEach((mesh) => {
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    materials.forEach((material: THREE.Material) => {
      if (!("map" in material)) return
      const typedMaterial = material as THREE.MeshStandardMaterial
      const texture = typedMaterial.map
      if (!texture) return

      if (correction.flipY) {
        texture.repeat.y = -1
        texture.offset.y = 1
      }
      if (correction.mirrorX) {
        texture.repeat.x = -1
        texture.offset.x = 1
      }
      if (correction.rotation) {
        texture.rotation = correction.rotation
        texture.center.set(0.5, 0.5)
      }
      texture.needsUpdate = true
      typedMaterial.needsUpdate = true
    })
  })
}

export function applyPrintTexture(root: THREE.Object3D, canvas: HTMLCanvasElement | null, modelPath?: string) {
  const meshes = findPrimaryPrintAreaMeshes(root, modelPath)
  const isDomeJar = isDomeJarModelPath(modelPath)
  const isTopTube98mm = isTopTube98mmModelPath(modelPath)
  const isPreRollPetJar = isPreRollPetJarModelPath(modelPath)
  const isPetJar = isPetJarModelPath(modelPath)
  const isUnicornBottle = isUnicornBottleModelPath(modelPath)
  const isUnicornBottleReducer = isUnicornBottleReducerModelPath(modelPath)
  const selectedMeshSet = new Set(meshes)
  clearUnicornBottleReducerPrintSleeves(root, modelPath)

  const approvedMeshFilter =
    isDomeJar || isTopTube98mm || isPreRollPetJar || isPetJar || isUnicornBottle || isUnicornBottleReducer
      ? (mesh: THREE.Mesh) => selectedMeshSet.has(mesh)
      : (mesh: THREE.Mesh) => isApprovedMainPrintAreaMesh(mesh, modelPath)

  if (isDomeJar) {
    const cylindricalMeshes = meshes.filter(isCylindricalPrintMesh)
    const planarMeshes = meshes.filter((mesh) => !isCylindricalPrintMesh(mesh))

    // Wrap shift is only valid for cylindrical UVs. Applying offset.x = 0.5 on Plane
    // labels shifts artwork halfway off the dieline face.
    applyCanvasTextureToMeshes(cylindricalMeshes, canvas, {
      forceNewTexture: true,
      isApprovedMesh: approvedMeshFilter,
      applyDomeWrapShift: true,
    })
    applyCanvasTextureToMeshes(planarMeshes, canvas, {
      forceNewTexture: true,
      isApprovedMesh: approvedMeshFilter,
      applyDomeWrapShift: false,
      ensureFrontPlanarUv: planarMeshes.some((mesh) => {
        const uv = mesh.geometry.getAttribute("uv") as THREE.BufferAttribute | undefined
        return !uv || uv.count === 0
      }),
    })
  } else {
    applyCanvasTextureToMeshes(meshes, canvas, {
      forceNewTexture: false,
      isApprovedMesh: approvedMeshFilter,
      ensureUsableUv: isTopTube98mm,
      applyDomeWrapShift: false,
      disableMipmaps: isTopTube98mm,
    })
  }

  clearTopTube98mmNonPrimaryPrintMeshes(root, selectedMeshSet, modelPath)
  clearPreRollPetJarNonPrimaryPrintMeshes(root, selectedMeshSet, modelPath)
  applyDomeJarPrintVisibility(meshes, modelPath)
  applyTopTube98mmPrintVisibility(meshes, modelPath)
  if (modelPath && canvas) {
    applyUvCorrections(meshes, modelPath)
  }
}

export function applyCapPrintTexture(root: THREE.Object3D, canvas: HTMLCanvasElement | null) {
  applyCanvasTextureToMeshes(findPrimaryCapPrintSurfaceMeshes(root), canvas)
}
