"use client"

import { MODEL_OPTIONS } from "./models-catalog"

export const EDITOR_TABS = [
  "edit",
  "models",
  "color",
  "background",
  "export",
  "more",
  "ai",
] as const

export type EditorTab = (typeof EDITOR_TABS)[number]
export type LayerSurface = "cap" | "main"

export interface Layer {
  id: string
  type: "image" | "text"
  name: string
  color?: string
  flipX?: boolean
  flipY?: boolean
  fontSize?: number
  preview?: string
  height?: number
  locked?: boolean
  opacity?: number
  rotation?: number
  surface?: LayerSurface
  text?: string
  width?: number
  x?: number
  y?: number
}

export interface EditorSession {
  activeTab: EditorTab
  layers: Layer[]
  selectedModelPath: string
  productColorsByModel: Record<string, string>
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
  labelImage: string | null
  rotation: number
  zoom: number
}

const MATERIAL_ALIASES: Record<string, string> = {
  plastic: "standard",
  glass: "translucent",
  metal: "glossy",
  ceramic: "ceramic",
  paper: "matte",
  wood: "soft-touch",
}

const MODEL_PATH_ALIASES: Record<string, string> = {
  "/models/mylar-bags/8 Grams Black Mylar Bags Fresh-Lock Pouch.glb":
    "/models/mylar-bags/7 Grams Black Mylar Bags Fresh-Lock Pouch - 14 oz - Smell Proof Bag.glb",
  "/models/mylar-bags/28 Grams Black Mylar Bags Fresh-Lock Pouch.glb":
    "/models/mylar-bags/28 Grams Black Mylar Bags Fresh-Lock Pouch – 1 oz – Smell Proof Bag.glb",
}

const LEGACY_STORAGE_KEY = "mockup-editor-session:v1"
export const LAST_SAVED_AT_STORAGE_KEY = "mockup-editor:last-saved-at"
const DB_NAME = "mockup-editor-db"
const STORE_NAME = "editor-sessions"
const SESSION_ID = "primary"

let dbPromise: Promise<IDBDatabase> | null = null

function isEditorTab(value: unknown): value is EditorTab {
  return typeof value === "string" && EDITOR_TABS.includes(value as EditorTab)
}

function isLayer(value: unknown): value is Layer {
  if (!value || typeof value !== "object") return false

  const candidate = value as Partial<Layer>

  if (typeof candidate.id !== "string") return false
  if (candidate.type !== "image" && candidate.type !== "text") return false
  if (typeof candidate.name !== "string") return false
  if (candidate.color != null && typeof candidate.color !== "string") return false
  if (candidate.flipX != null && typeof candidate.flipX !== "boolean") return false
  if (candidate.flipY != null && typeof candidate.flipY !== "boolean") return false
  if (candidate.fontSize != null && typeof candidate.fontSize !== "number") return false
  if (candidate.preview != null && typeof candidate.preview !== "string") return false
  if (candidate.height != null && typeof candidate.height !== "number") return false
  if (candidate.locked != null && typeof candidate.locked !== "boolean") return false
  if (candidate.opacity != null && typeof candidate.opacity !== "number") return false
  if (candidate.rotation != null && typeof candidate.rotation !== "number") return false
  if (candidate.surface != null && candidate.surface !== "main" && candidate.surface !== "cap") return false
  if (candidate.text != null && typeof candidate.text !== "string") return false
  if (candidate.width != null && typeof candidate.width !== "number") return false
  if (candidate.x != null && typeof candidate.x !== "number") return false
  if (candidate.y != null && typeof candidate.y !== "number") return false

  return true
}

export function getDefaultEditorSession(): EditorSession {
  return {
    activeTab: "edit",
    layers: [],
    selectedModelPath: MODEL_OPTIONS[0]?.path ?? "",
    productColorsByModel: {},
    productColor: null,
    selectedMaterial: "standard",
    labelFinishes: [],
    extraFinishes: [],
    stickerMaterials: ["Clear"],
    selectedBackground: "custom",
    customBackgroundColor: "#E5E7EB",
    customGradientStart: "#22C55E",
    customGradientEnd: "#0F172A",
    customGradientAngle: 0,
    customGradientType: "linear",
    backgroundImage: null,
    backgroundImageFit: "cover",
    labelImage: null,
    rotation: 0,
    zoom: 1,
  }
}

function normalizeMaterial(value: unknown, fallback: string) {
  if (typeof value !== "string" || value.length === 0) return fallback
  return MATERIAL_ALIASES[value] ?? value
}

function normalizeModelPath(value: unknown, fallback: string) {
  if (typeof value !== "string" || value.length === 0) return fallback
  return MODEL_PATH_ALIASES[value] ?? value
}

function normalizeProductColor(value: unknown, fallback: string | null) {
  if (typeof value === "string") return value
  if (value === null) return null
  return fallback
}

function normalizeProductColorsByModel(
  value: unknown,
  selectedModelPath: string,
  legacyProductColor: string | null
) {
  const normalized: Record<string, string> = {}

  if (value && typeof value === "object") {
    Object.entries(value as Record<string, unknown>).forEach(([path, color]) => {
      if (typeof color !== "string" || color.length === 0) return
      normalized[normalizeModelPath(path, path)] = color
    })
  }

  if (legacyProductColor && selectedModelPath && !normalized[selectedModelPath]) {
    normalized[selectedModelPath] = legacyProductColor
  }

  return normalized
}

function normalizeZoom(value: unknown, fallback: number) {
  if (typeof value !== "number" || Number.isNaN(value)) return fallback
  return Math.min(2, Math.max(0.5, value))
}

function normalizeRotation(value: unknown, fallback: number) {
  if (typeof value !== "number" || Number.isNaN(value)) return fallback
  return value
}

function normalizeGradientAngle(value: unknown, fallback: number) {
  if (typeof value !== "number" || Number.isNaN(value)) return fallback
  return value
}

function normalizeGradientType(
  value: unknown,
  fallback: EditorSession["customGradientType"]
): EditorSession["customGradientType"] {
  return value === "radial" || value === "linear" ? value : fallback
}

function normalizeBackgroundImageFit(
  value: unknown,
  fallback: EditorSession["backgroundImageFit"]
): EditorSession["backgroundImageFit"] {
  return value === "contain" || value === "cover" ? value : fallback
}

function normalizeStringArray(value: unknown, fallback: string[], maxLength?: number) {
  if (!Array.isArray(value)) return fallback
  const normalized = value.filter((item): item is string => typeof item === "string" && item.length > 0)
  return typeof maxLength === "number" ? normalized.slice(0, maxLength) : normalized
}

export function normalizeEditorSession(
  input: Partial<EditorSession> | null | undefined
): EditorSession {
  const defaults = getDefaultEditorSession()

  if (!input || typeof input !== "object") {
    return defaults
  }

  const selectedModelPath =
    typeof input.selectedModelPath === "string" && input.selectedModelPath.length > 0
      ? normalizeModelPath(input.selectedModelPath, defaults.selectedModelPath)
      : defaults.selectedModelPath

  const legacyProductColor = normalizeProductColor(input.productColor, defaults.productColor)
  const productColorsByModel = normalizeProductColorsByModel(
    (input as Partial<EditorSession> & { productColorsByModel?: unknown }).productColorsByModel,
    selectedModelPath,
    legacyProductColor
  )

  return {
    activeTab: isEditorTab(input.activeTab) ? input.activeTab : defaults.activeTab,
    layers: Array.isArray(input.layers) ? input.layers.filter(isLayer) : defaults.layers,
    selectedModelPath,
    productColorsByModel,
    productColor: productColorsByModel[selectedModelPath] ?? legacyProductColor,
    selectedMaterial: normalizeMaterial(input.selectedMaterial, defaults.selectedMaterial),
    labelFinishes: normalizeStringArray(input.labelFinishes, defaults.labelFinishes, 1),
    extraFinishes: normalizeStringArray(input.extraFinishes, defaults.extraFinishes, 1),
    stickerMaterials: normalizeStringArray(input.stickerMaterials, defaults.stickerMaterials, 1),
    selectedBackground:
      typeof input.selectedBackground === "string"
        ? input.selectedBackground
        : defaults.selectedBackground,
    customBackgroundColor:
      typeof input.customBackgroundColor === "string"
        ? input.customBackgroundColor
        : defaults.customBackgroundColor,
    customGradientStart:
      typeof input.customGradientStart === "string"
        ? input.customGradientStart
        : defaults.customGradientStart,
    customGradientEnd:
      typeof input.customGradientEnd === "string"
        ? input.customGradientEnd
        : defaults.customGradientEnd,
    customGradientAngle: normalizeGradientAngle(
      input.customGradientAngle,
      defaults.customGradientAngle
    ),
    customGradientType: normalizeGradientType(
      input.customGradientType,
      defaults.customGradientType
    ),
    backgroundImage:
      typeof input.backgroundImage === "string"
        ? input.backgroundImage
        : defaults.backgroundImage,
    backgroundImageFit: normalizeBackgroundImageFit(
      input.backgroundImageFit,
      defaults.backgroundImageFit
    ),
    labelImage: typeof input.labelImage === "string" ? input.labelImage : defaults.labelImage,
    rotation: defaults.rotation,
    zoom: defaults.zoom,
  }
}

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) {
    return dbPromise
  }

  dbPromise = new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, 1)

    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }

    request.onsuccess = () => {
      resolve(request.result)
    }

    request.onerror = () => {
      reject(request.error)
    }
  })

  return dbPromise
}

function waitForTransaction(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error)
    transaction.onerror = () => reject(transaction.error)
  })
}

async function readFromIndexedDb() {
  const db = await openDb()

  return new Promise<Partial<EditorSession> | undefined>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly")
    const store = transaction.objectStore(STORE_NAME)
    const request = store.get(SESSION_ID)

    request.onsuccess = () => {
      resolve(request.result as Partial<EditorSession> | undefined)
    }

    request.onerror = () => {
      reject(request.error)
    }
  })
}

async function writeToIndexedDb(session: EditorSession) {
  const db = await openDb()
  const transaction = db.transaction(STORE_NAME, "readwrite")
  const store = transaction.objectStore(STORE_NAME)

  store.put(session, SESSION_ID)

  await waitForTransaction(transaction)
}

function readLegacyLocalStorage() {
  const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY)
  if (!raw) return null

  return normalizeEditorSession(JSON.parse(raw) as Partial<EditorSession> | null)
}

export async function loadEditorSession() {
  const defaults = getDefaultEditorSession()

  if (typeof window === "undefined") {
    return defaults
  }

  try {
    const stored = await readFromIndexedDb()
    if (stored) {
      return normalizeEditorSession(stored)
    }
  } catch {
    // Fall back to legacy localStorage below.
  }

  try {
    const legacySession = readLegacyLocalStorage()
    if (!legacySession) return defaults

    try {
      await writeToIndexedDb(legacySession)
      window.localStorage.removeItem(LEGACY_STORAGE_KEY)
    } catch {
      // Keep the legacy snapshot as the active fallback.
    }

    return legacySession
  } catch {
    return defaults
  }
}

export async function persistEditorSession(session: EditorSession) {
  if (typeof window === "undefined") return

  const normalizedSession = normalizeEditorSession(session)
  const persistedAt = new Date().toISOString()

  try {
    await writeToIndexedDb(normalizedSession)
    window.localStorage.removeItem(LEGACY_STORAGE_KEY)
    window.localStorage.setItem(LAST_SAVED_AT_STORAGE_KEY, persistedAt)
    return
  } catch {
    window.localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(normalizedSession))
    window.localStorage.setItem(LAST_SAVED_AT_STORAGE_KEY, persistedAt)
  }
}

export function persistEditorSessionSync(session: EditorSession) {
  if (typeof window === "undefined") return

  const normalizedSession = normalizeEditorSession(session)
  const persistedAt = new Date().toISOString()
  window.localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(normalizedSession))
  window.localStorage.setItem(LAST_SAVED_AT_STORAGE_KEY, persistedAt)
}
