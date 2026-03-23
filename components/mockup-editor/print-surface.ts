"use client"

import * as THREE from "three"
import { type Layer } from "./editor-session"

export const MAIN_PRINT_AREA_NAMES = [
  "cgab1-10mlv3002",
  "cgab1-10mlv3.002",
  "plane002",
  "plane",
  "plane001",
  "cylinder003",
  "cylinder",
  "cube002",
  "cylinder001",
  "cylinder004",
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
  dimensions: PrintSurfaceDimensions
  segments: UvSegment[]
}

const MAIN_PRINT_AREA_NAME_SET = new Set(MAIN_PRINT_AREA_NAMES.map((name) => normalizeMeshName(name)))
const DEFAULT_PRINT_WIDTH_MM = 204
const DEFAULT_PRINT_HEIGHT_MM = 84
const DEFAULT_TEXTURE_WIDTH = 2048

function normalizeMeshName(name: string) {
  return name.trim().toLowerCase()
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
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.decoding = "async"
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Unable to load design image: ${src.slice(0, 48)}`))
    image.src = src
  })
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
  const y =
    (layer.y ??
      (layer.type === "image"
        ? (1 - (layer.height ?? defaultHeight)) / 2
        : 0.16 + index * 0.13)) * textureHeight

  return { height, width, x, y }
}

function getContainRect(
  sourceWidth: number,
  sourceHeight: number,
  frameWidth: number,
  frameHeight: number,
  x: number,
  y: number
) {
  const scale = Math.min(frameWidth / Math.max(sourceWidth, 1), frameHeight / Math.max(sourceHeight, 1))
  const width = sourceWidth * scale
  const height = sourceHeight * scale

  return {
    height,
    width,
    x: x + (frameWidth - width) / 2,
    y: y + (frameHeight - height) / 2,
  }
}

export function hasRenderableDesign(layers: Layer[]) {
  return layers.some((layer) => {
    if (layer.type === "image") return Boolean(layer.preview)
    return Boolean(layer.text ?? layer.name)
  })
}

export function isMainPrintAreaMesh(mesh: THREE.Object3D) {
  return MAIN_PRINT_AREA_NAME_SET.has(normalizeMeshName(mesh.name))
}

export function findMainPrintAreaMeshes(root: THREE.Object3D) {
  const meshes: THREE.Mesh[] = []

  root.traverse((child: THREE.Object3D) => {
    if (!(child instanceof THREE.Mesh)) return
    if (!isMainPrintAreaMesh(child)) return
    meshes.push(child)
  })

  return meshes
}

export function getFallbackPrintSurfaceDimensions(modelPath: string) {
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
  const meshes = findMainPrintAreaMeshes(root)
  if (meshes.length === 0) {
    return {
      dimensions: getFallbackPrintSurfaceDimensions(modelPath),
      segments: [],
    } satisfies PrintSurfaceInfo
  }

  const allTriangles = extractUvTriangles(meshes)
  const primaryTriangles = selectPrimaryUvIsland(allTriangles)
  const aspectRatio = computeUvAspectRatio(primaryTriangles)
  const fallback = getFallbackPrintSurfaceDimensions(modelPath)
  const widthMm = fallback.widthMm
  const heightMm = Math.max(36, Math.round((widthMm / Math.max(aspectRatio, 0.1)) * 10) / 10)

  return {
    dimensions: {
      aspectRatio,
      heightMm,
      textureHeight: Math.max(512, Math.round(DEFAULT_TEXTURE_WIDTH / Math.max(aspectRatio, 0.1))),
      textureWidth: DEFAULT_TEXTURE_WIDTH,
      widthMm,
    },
    segments: computeUvSegments(primaryTriangles),
  } satisfies PrintSurfaceInfo
}

export async function drawPrintDesignToCanvas(
  canvas: HTMLCanvasElement,
  layers: Layer[],
  dimensions: PrintSurfaceDimensions,
  options?: {
    baseColor?: string | null
  }
) {
  canvas.width = dimensions.textureWidth
  canvas.height = dimensions.textureHeight

  const context = canvas.getContext("2d")
  if (!context) return

  context.clearRect(0, 0, canvas.width, canvas.height)
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = "high"
  context.fillStyle = options?.baseColor ?? "#ffffff"
  context.fillRect(0, 0, canvas.width, canvas.height)

  const images = layers.filter((layer) => layer.type === "image" && layer.preview)
  const texts = layers.filter((layer) => layer.type === "text")

  const loadedImages = await Promise.all(
    images.map(async (layer) => ({
      image: await loadImageElement(layer.preview!),
      layer,
    }))
  )

  loadedImages.forEach(({ image, layer }, index) => {
    const frame = getLayerFrame(layer, canvas.width, canvas.height, index)
    const rect = getContainRect(image.width, image.height, frame.width, frame.height, frame.x, frame.y)
    context.drawImage(image, rect.x, rect.y, rect.width, rect.height)
  })

  texts.forEach((layer, index) => {
    const frame = getLayerFrame(layer, canvas.width, canvas.height, index)
    const fontSize = Math.max(34, Math.round((layer.fontSize ?? 0.075) * canvas.height))

    context.font = `600 ${fontSize}px Inter, Arial, sans-serif`
    context.fillStyle = layer.color ?? "#0F172A"
    context.textAlign = "center"
    context.textBaseline = "middle"

    const text = layer.text ?? layer.name
    const centerX = frame.x + frame.width / 2
    const centerY = frame.y + frame.height / 2

    context.fillText(text, centerX, centerY, frame.width * 0.9)
  })
}

export function applyPrintTexture(root: THREE.Object3D, canvas: HTMLCanvasElement | null) {
  const meshes = findMainPrintAreaMeshes(root)

  meshes.forEach((mesh) => {
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]

    materials.forEach((material: THREE.Material) => {
      if (!("map" in material)) return

      const typedMaterial = material as THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial
      if (!("mockupOriginalMap" in typedMaterial.userData)) {
        typedMaterial.userData.mockupOriginalMap = typedMaterial.map ?? null
      }
      if (!("mockupOriginalColor" in typedMaterial.userData) && "color" in typedMaterial && typedMaterial.color instanceof THREE.Color) {
        typedMaterial.userData.mockupOriginalColor = `#${typedMaterial.color.getHexString()}`
      }

      const currentTexture = typedMaterial.userData.mockupPrintTexture as THREE.CanvasTexture | undefined

      if (!canvas) {
        if (currentTexture) {
          currentTexture.dispose()
          delete typedMaterial.userData.mockupPrintTexture
        }

        typedMaterial.map = typedMaterial.userData.mockupOriginalMap ?? null
        if ("color" in typedMaterial && typedMaterial.color instanceof THREE.Color && typeof typedMaterial.userData.mockupOriginalColor === "string") {
          typedMaterial.color.set(typedMaterial.userData.mockupOriginalColor)
        }
        typedMaterial.needsUpdate = true
        return
      }

      const texture =
        currentTexture && currentTexture.image === canvas ? currentTexture : new THREE.CanvasTexture(canvas)

      if (currentTexture && currentTexture !== texture) {
        currentTexture.dispose()
      }

      texture.colorSpace = THREE.SRGBColorSpace
      texture.flipY = false
      texture.needsUpdate = true

      typedMaterial.map = texture
      typedMaterial.userData.mockupPrintTexture = texture
      typedMaterial.transparent = false
      typedMaterial.opacity = 1
      typedMaterial.depthWrite = true

      if ("color" in typedMaterial && typedMaterial.color instanceof THREE.Color) {
        typedMaterial.color.set("#FFFFFF")
      }

      typedMaterial.needsUpdate = true
    })
  })
}
