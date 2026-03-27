"use client"

export type LabelFinishOption =
  | "Gloss UV"
  | "Gloss Laminated"
  | "Drip Off"
  | "Softouch Lamination"
  | "Matte Lamination"
  | "Spot Gloss"
  | "Gloss"
  | "Satin"

export type ExtraFinishOption = "3D Raised UV" | "Spot Foil"

export type StickerMaterialOption =
  | "Holographic"
  | "Silver"
  | "White"
  | "Vinyl"
  | "Clear"
  | "Paper"
  | "Matte"

export type FinishMaterialProps = {
  clearcoat: number
  clearcoatRoughness: number
  envMapIntensity: number
  metalness: number
  roughness: number
}

export const LABEL_FINISH_OPTIONS: LabelFinishOption[] = [
  "Gloss UV",
  "Gloss Laminated",
  "Drip Off",
  "Softouch Lamination",
  "Matte Lamination",
  "Spot Gloss",
  "Gloss",
  "Satin",
]

export const EXTRA_FINISH_OPTIONS: ExtraFinishOption[] = ["3D Raised UV", "Spot Foil"]

export const STICKER_MATERIAL_OPTIONS: StickerMaterialOption[] = [
  "Holographic",
  "Silver",
  "White",
  "Vinyl",
  "Clear",
  "Paper",
  "Matte",
]

export const LABEL_FINISH_COSTS: Record<LabelFinishOption, number> = {
  "Gloss UV": 0.12,
  "Gloss Laminated": 0.1,
  "Drip Off": 0.18,
  "Softouch Lamination": 0.16,
  "Matte Lamination": 0.12,
  "Spot Gloss": 0.14,
  Gloss: 0.08,
  Satin: 0.1,
}

export const EXTRA_FINISH_COSTS: Record<ExtraFinishOption, number> = {
  "3D Raised UV": 0.24,
  "Spot Foil": 0.28,
}

export const STICKER_MATERIAL_COSTS: Record<StickerMaterialOption, number> = {
  Holographic: 0.22,
  Silver: 0.18,
  White: 0.1,
  Vinyl: 0.14,
  Clear: 0.12,
  Paper: 0.06,
  Matte: 0.08,
}

export const DEFAULT_LABEL_FINISH_MATERIAL: FinishMaterialProps = {
  clearcoat: 0.08,
  clearcoatRoughness: 0.22,
  envMapIntensity: 1,
  metalness: 0.04,
  roughness: 0.52,
}

export const LABEL_FINISH_PRIORITY: LabelFinishOption[] = [
  "Gloss UV",
  "Spot Gloss",
  "Gloss Laminated",
  "Gloss",
  "Satin",
  "Drip Off",
  "Softouch Lamination",
  "Matte Lamination",
]

const LABEL_FINISH_PRESETS: Record<LabelFinishOption, FinishMaterialProps> = {
  "Gloss UV": {
    clearcoat: 0.95,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.35,
    metalness: 0.12,
    roughness: 0.12,
  },
  "Gloss Laminated": {
    clearcoat: 0.78,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.2,
    metalness: 0.08,
    roughness: 0.18,
  },
  "Drip Off": {
    clearcoat: 0.84,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.18,
    metalness: 0.1,
    roughness: 0.22,
  },
  "Softouch Lamination": {
    clearcoat: 0.04,
    clearcoatRoughness: 0.55,
    envMapIntensity: 0.74,
    metalness: 0,
    roughness: 0.98,
  },
  "Matte Lamination": {
    clearcoat: 0,
    clearcoatRoughness: 0,
    envMapIntensity: 0.76,
    metalness: 0.02,
    roughness: 0.92,
  },
  "Spot Gloss": {
    clearcoat: 0.9,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.28,
    metalness: 0.1,
    roughness: 0.24,
  },
  Gloss: {
    clearcoat: 0.7,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.14,
    metalness: 0.08,
    roughness: 0.2,
  },
  Satin: {
    clearcoat: 0.3,
    clearcoatRoughness: 0.24,
    envMapIntensity: 0.96,
    metalness: 0.04,
    roughness: 0.38,
  },
}

export function applyExclusiveFinishSelection(
  selected: string[],
  option: string,
  checked: boolean
) {
  if (!checked) {
    return selected.filter((item) => item !== option)
  }

  return [option]
}

export function applyExclusiveExtraFinishSelection(
  selected: string[],
  option: string,
  checked: boolean
) {
  if (!checked) {
    return selected.filter((item) => item !== option)
  }

  return [option]
}

export function applyExclusiveStickerMaterialSelection(
  selected: string[],
  option: string,
  checked: boolean
) {
  if (!checked) {
    return selected.filter((item) => item !== option)
  }

  return [option]
}

export function getPrimarySelectedValue(values: string[]) {
  return values[0] ?? null
}

export function getLabelFinishMaterialProps(finishes: string[]): FinishMaterialProps {
  if (!finishes.length) return DEFAULT_LABEL_FINISH_MATERIAL

  for (const priorityFinish of LABEL_FINISH_PRIORITY) {
    if (finishes.includes(priorityFinish)) {
      return LABEL_FINISH_PRESETS[priorityFinish]
    }
  }

  return DEFAULT_LABEL_FINISH_MATERIAL
}

export function getFinishOverlayFlags({
  extraFinishes,
  finishes,
  stickerMaterial,
}: {
  extraFinishes: string[]
  finishes: string[]
  stickerMaterial: string | null
}) {
  return {
    hasDrip: finishes.includes("Drip Off"),
    hasGloss: finishes.some((finish) =>
      ["Gloss UV", "Gloss Laminated", "Spot Gloss", "Gloss"].includes(finish)
    ),
    hasMatte: finishes.includes("Matte Lamination"),
    hasSatin: finishes.includes("Satin"),
    hasSoftTouch: finishes.includes("Softouch Lamination"),
    hasSpotFoil: extraFinishes.includes("Spot Foil"),
    hasSpotGloss: finishes.includes("Spot Gloss"),
    isHolographic: stickerMaterial === "Holographic",
    isPaper: stickerMaterial === "Paper",
    isSilver: stickerMaterial === "Silver",
  }
}
