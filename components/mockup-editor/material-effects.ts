"use client"

import * as THREE from "three"
import {
  getFinishOverlayFlags,
  getLabelFinishMaterialProps,
  getPrimarySelectedValue,
} from "@/lib/label-finish"
import { findPrimaryCapPrintSurfaceMeshes, findPrimaryPrintAreaMeshes, isDomeJarPrintAreaMesh } from "./print-surface"

type OriginalMaterialState = {
  bumpMap?: THREE.Texture | null
  bumpScale?: number
  clearcoat?: number
  clearcoatRoughness?: number
  color?: string
  depthWrite: boolean
  emissive?: string
  emissiveIntensity?: number
  envMapIntensity?: number
  iridescence?: number
  iridescenceIOR?: number
  iridescenceThicknessRange?: [number, number]
  metalness?: number
  opacity: number
  roughness?: number
  sheen?: number
  sheenColor?: string
  sheenRoughness?: number
  specularColor?: string
  specularIntensity?: number
  transmission?: number
  transparent: boolean
}

type MaterialProfile = {
  bumpScale: number
  clearcoat: number
  clearcoatRoughness: number
  emissive: string
  emissiveIntensity: number
  envMapIntensity: number
  iridescence: number
  iridescenceIOR: number
  iridescenceThicknessRange: [number, number]
  metalness: number
  opacity: number
  roughness: number
  sheen: number
  sheenColor: string
  sheenRoughness: number
  specularColor: string
  specularIntensity: number
  transmission: number
}

function normalizeFinishKey(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
}

export function getMaterialProfile(selectedMaterial: string): MaterialProfile {
  switch (selectedMaterial) {
    case "matte":
      return {
        bumpScale: 0,
        clearcoat: 0,
        clearcoatRoughness: 0,
        emissive: "#000000",
        emissiveIntensity: 0,
        envMapIntensity: 1,
        iridescence: 0,
        iridescenceIOR: 1.3,
        iridescenceThicknessRange: [100, 260],
        metalness: 0.02,
        opacity: 1,
        roughness: 0.94,
        sheen: 0,
        sheenColor: "#ffffff",
        sheenRoughness: 1,
        specularColor: "#ffffff",
        specularIntensity: 0.34,
        transmission: 0,
      }
    case "glossy":
      return {
        bumpScale: 0,
        clearcoat: 0.3,
        clearcoatRoughness: 0.18,
        emissive: "#000000",
        emissiveIntensity: 0,
        envMapIntensity: 1.1,
        iridescence: 0,
        iridescenceIOR: 1.3,
        iridescenceThicknessRange: [100, 260],
        metalness: 0.08,
        opacity: 1,
        roughness: 0.18,
        sheen: 0,
        sheenColor: "#ffffff",
        sheenRoughness: 1,
        specularColor: "#ffffff",
        specularIntensity: 0.72,
        transmission: 0,
      }
    case "satin":
      return {
        bumpScale: 0,
        clearcoat: 0.08,
        clearcoatRoughness: 0.28,
        emissive: "#000000",
        emissiveIntensity: 0,
        envMapIntensity: 0.92,
        iridescence: 0,
        iridescenceIOR: 1.3,
        iridescenceThicknessRange: [100, 260],
        metalness: 0.04,
        opacity: 1,
        roughness: 0.42,
        sheen: 0.08,
        sheenColor: "#f4f4f4",
        sheenRoughness: 0.68,
        specularColor: "#ffffff",
        specularIntensity: 0.52,
        transmission: 0,
      }
    case "frosted":
      return {
        bumpScale: 0,
        clearcoat: 0.04,
        clearcoatRoughness: 0.65,
        emissive: "#000000",
        emissiveIntensity: 0,
        envMapIntensity: 0.76,
        iridescence: 0,
        iridescenceIOR: 1.3,
        iridescenceThicknessRange: [100, 260],
        metalness: 0.02,
        opacity: 0.72,
        roughness: 0.84,
        sheen: 0.06,
        sheenColor: "#eef3f8",
        sheenRoughness: 0.88,
        specularColor: "#eef5fb",
        specularIntensity: 0.38,
        transmission: 0.08,
      }
    case "translucent":
      return {
        bumpScale: 0,
        clearcoat: 0.14,
        clearcoatRoughness: 0.2,
        emissive: "#000000",
        emissiveIntensity: 0,
        envMapIntensity: 1.08,
        iridescence: 0,
        iridescenceIOR: 1.3,
        iridescenceThicknessRange: [100, 260],
        metalness: 0.02,
        opacity: 0.68,
        roughness: 0.28,
        sheen: 0.08,
        sheenColor: "#f3f8ff",
        sheenRoughness: 0.52,
        specularColor: "#ffffff",
        specularIntensity: 0.74,
        transmission: 0.42,
      }
    case "soft-touch":
      return {
        bumpScale: 0,
        clearcoat: 0,
        clearcoatRoughness: 0,
        emissive: "#000000",
        emissiveIntensity: 0,
        envMapIntensity: 0.68,
        iridescence: 0,
        iridescenceIOR: 1.3,
        iridescenceThicknessRange: [100, 260],
        metalness: 0,
        opacity: 1,
        roughness: 1,
        sheen: 0.16,
        sheenColor: "#f2f2f2",
        sheenRoughness: 0.92,
        specularColor: "#f5f5f5",
        specularIntensity: 0.18,
        transmission: 0,
      }
    case "hard-plastic":
      return {
        bumpScale: 0,
        clearcoat: 0.12,
        clearcoatRoughness: 0.2,
        emissive: "#000000",
        emissiveIntensity: 0,
        envMapIntensity: 0.96,
        iridescence: 0,
        iridescenceIOR: 1.3,
        iridescenceThicknessRange: [100, 260],
        metalness: 0.03,
        opacity: 1,
        roughness: 0.34,
        sheen: 0.04,
        sheenColor: "#ffffff",
        sheenRoughness: 0.7,
        specularColor: "#ffffff",
        specularIntensity: 0.48,
        transmission: 0,
      }
    case "ceramic":
      return {
        bumpScale: 0,
        clearcoat: 0.22,
        clearcoatRoughness: 0.16,
        emissive: "#000000",
        emissiveIntensity: 0,
        envMapIntensity: 0.9,
        iridescence: 0,
        iridescenceIOR: 1.3,
        iridescenceThicknessRange: [100, 260],
        metalness: 0.02,
        opacity: 1,
        roughness: 0.24,
        sheen: 0.02,
        sheenColor: "#fff8f0",
        sheenRoughness: 0.64,
        specularColor: "#fffaf4",
        specularIntensity: 0.66,
        transmission: 0,
      }
    case "rubber":
      return {
        bumpScale: 0,
        clearcoat: 0,
        clearcoatRoughness: 0,
        emissive: "#000000",
        emissiveIntensity: 0,
        envMapIntensity: 0.55,
        iridescence: 0,
        iridescenceIOR: 1.3,
        iridescenceThicknessRange: [100, 260],
        metalness: 0,
        opacity: 1,
        roughness: 0.98,
        sheen: 0.08,
        sheenColor: "#e6e6e6",
        sheenRoughness: 0.96,
        specularColor: "#ededed",
        specularIntensity: 0.12,
        transmission: 0,
      }
    default:
      return {
        bumpScale: 0,
        clearcoat: 0.05,
        clearcoatRoughness: 0.26,
        emissive: "#000000",
        emissiveIntensity: 0,
        envMapIntensity: 0.86,
        iridescence: 0,
        iridescenceIOR: 1.3,
        iridescenceThicknessRange: [100, 260],
        metalness: 0.04,
        opacity: 1,
        roughness: 0.56,
        sheen: 0.04,
        sheenColor: "#ffffff",
        sheenRoughness: 0.8,
        specularColor: "#ffffff",
        specularIntensity: 0.42,
        transmission: 0,
      }
  }
}

function applyGloss(profile: MaterialProfile, roughness: number, clearcoat: number, clearcoatRoughness: number) {
  profile.roughness = Math.min(profile.roughness, roughness)
  profile.clearcoat = Math.max(profile.clearcoat, clearcoat)
  profile.clearcoatRoughness = Math.min(
    profile.clearcoatRoughness || clearcoatRoughness,
    clearcoatRoughness
  )
}

function applyRaisedEffect(profile: MaterialProfile, bumpScale: number) {
  profile.bumpScale = Math.max(profile.bumpScale, bumpScale)
  applyGloss(profile, 0.18, 0.9, 0.08)
}

function buildFinishProfile(
  labelFinishes: string[],
  extraFinishes: string[],
  stickerMaterials: string[],
  hasPrintTexture: boolean
) {
  const selectedLabelFinish = getPrimarySelectedValue(labelFinishes)
  const labelPreset = getLabelFinishMaterialProps(labelFinishes)
  const overlayFlags = getFinishOverlayFlags({
    extraFinishes,
    finishes: labelFinishes,
    stickerMaterial: getPrimarySelectedValue(stickerMaterials),
  })
  const profile: MaterialProfile = {
    bumpScale: 0,
    clearcoat: labelPreset.clearcoat,
    clearcoatRoughness: labelPreset.clearcoatRoughness,
    emissive: "#000000",
    emissiveIntensity: 0,
    envMapIntensity: labelPreset.envMapIntensity,
    iridescence: 0,
    iridescenceIOR: 1.3,
    iridescenceThicknessRange: [100, 260],
    metalness: labelPreset.metalness,
    opacity: 1,
    roughness: labelPreset.roughness,
    sheen: 0.04,
    sheenColor: "#ffffff",
    sheenRoughness: 0.66,
    specularColor: "#ffffff",
    specularIntensity: 0.72,
    transmission: 0,
  }

  switch (selectedLabelFinish) {
    case "Gloss UV":
      profile.specularIntensity = 1
      profile.specularColor = "#ffffff"
      profile.sheen = 0
      break
    case "Gloss Laminated":
      profile.specularIntensity = 0.82
      profile.specularColor = "#f8fbff"
      profile.sheen = 0.03
      profile.sheenRoughness = 0.56
      break
    case "Spot Gloss":
      profile.specularIntensity = 1
      profile.specularColor = "#ffffff"
      profile.clearcoat = Math.max(profile.clearcoat, 1)
      profile.clearcoatRoughness = Math.min(profile.clearcoatRoughness, 0.025)
      if (hasPrintTexture) {
        profile.bumpScale = Math.max(profile.bumpScale, 0.016)
      }
      break
    case "Gloss":
      profile.specularIntensity = 0.74
      profile.specularColor = "#ffffff"
      break
    case "Drip Off":
      profile.specularIntensity = 0.92
      profile.specularColor = "#fcfcff"
      if (hasPrintTexture) {
        profile.bumpScale = Math.max(profile.bumpScale, 0.022)
      }
      break
    case "Softouch Lamination":
      profile.sheen = 0.22
      profile.sheenColor = "#f2f2f2"
      profile.sheenRoughness = 0.98
      profile.specularIntensity = 0.12
      profile.envMapIntensity = Math.min(profile.envMapIntensity, 0.56)
      break
    case "Matte Lamination":
      profile.sheen = 0.08
      profile.sheenColor = "#f7f4ee"
      profile.sheenRoughness = 0.9
      profile.specularIntensity = 0.18
      profile.envMapIntensity = Math.min(profile.envMapIntensity, 0.54)
      break
    case "Satin":
      profile.sheen = 0.18
      profile.sheenColor = "#f6f6f6"
      profile.sheenRoughness = 0.42
      profile.specularIntensity = 0.56
      profile.specularColor = "#f8f8f8"
      break
    default:
      break
  }

  if (overlayFlags.hasDrip && hasPrintTexture) {
    profile.bumpScale = Math.max(profile.bumpScale, 0.018)
  }

  if (overlayFlags.hasSpotGloss && hasPrintTexture) {
    profile.bumpScale = Math.max(profile.bumpScale, 0.012)
  }

  const selectedExtraFinish = getPrimarySelectedValue(extraFinishes)

  ;(selectedExtraFinish ? [selectedExtraFinish] : []).map(normalizeFinishKey).forEach((finish) => {
    switch (finish) {
      case "3d raised uv":
        applyRaisedEffect(profile, hasPrintTexture ? 0.05 : 0.02)
        break
      case "spot foil":
        profile.metalness = Math.max(profile.metalness, 0.88)
        profile.roughness = Math.min(profile.roughness, 0.14)
        profile.clearcoat = Math.max(profile.clearcoat, 0.92)
        profile.clearcoatRoughness = Math.min(profile.clearcoatRoughness || 0.06, 0.06)
        profile.specularIntensity = Math.max(profile.specularIntensity, 0.96)
        profile.specularColor = "#ffe0a6"
        profile.envMapIntensity = Math.max(profile.envMapIntensity, 1.4)
        break
      default:
        break
    }
  })

  const selectedStickerMaterial = getPrimarySelectedValue(stickerMaterials)

  ;(selectedStickerMaterial ? [selectedStickerMaterial] : []).map(normalizeFinishKey).forEach((material) => {
    switch (material) {
      case "holographic":
        profile.metalness = Math.max(profile.metalness, 0.72)
        profile.roughness = Math.min(profile.roughness, 0.12)
        profile.clearcoat = Math.max(profile.clearcoat, 0.95)
        profile.clearcoatRoughness = Math.min(profile.clearcoatRoughness || 0.04, 0.04)
        profile.iridescence = 0.9
        profile.iridescenceIOR = 1.35
        profile.iridescenceThicknessRange = [160, 420]
        profile.specularIntensity = Math.max(profile.specularIntensity, 1)
        profile.specularColor = "#ffffff"
        profile.envMapIntensity = Math.max(profile.envMapIntensity, 1.5)
        break
      case "silver":
        profile.metalness = Math.max(profile.metalness, 0.82)
        profile.roughness = Math.min(profile.roughness, 0.18)
        profile.clearcoat = Math.max(profile.clearcoat, 0.54)
        profile.clearcoatRoughness = Math.min(profile.clearcoatRoughness || 0.12, 0.12)
        profile.specularIntensity = Math.max(profile.specularIntensity, 0.9)
        profile.specularColor = "#eef2ff"
        profile.envMapIntensity = Math.max(profile.envMapIntensity, 1.22)
        break
      case "white":
        profile.metalness = Math.min(profile.metalness, 0.06)
        profile.roughness = Math.min(profile.roughness, 0.44)
        profile.clearcoat = Math.max(profile.clearcoat, 0.2)
        profile.clearcoatRoughness = Math.min(profile.clearcoatRoughness || 0.16, 0.16)
        profile.sheen = Math.max(profile.sheen, 0.06)
        profile.sheenRoughness = Math.min(profile.sheenRoughness, 0.62)
        profile.specularColor = "#fffdf6"
        break
      case "vinyl":
        profile.metalness = Math.max(profile.metalness, 0.06)
        profile.roughness = Math.min(profile.roughness, 0.28)
        profile.clearcoat = Math.max(profile.clearcoat, 0.55)
        profile.clearcoatRoughness = Math.min(profile.clearcoatRoughness || 0.1, 0.1)
        profile.specularIntensity = Math.max(profile.specularIntensity, 0.84)
        profile.specularColor = "#f9ffff"
        break
      case "clear":
        profile.opacity = Math.min(profile.opacity, 0.9)
        profile.transmission = Math.max(profile.transmission, 0.24)
        profile.roughness = Math.min(profile.roughness, 0.16)
        profile.clearcoat = Math.max(profile.clearcoat, 0.52)
        profile.clearcoatRoughness = Math.min(profile.clearcoatRoughness || 0.06, 0.06)
        profile.specularIntensity = Math.max(profile.specularIntensity, 0.88)
        profile.envMapIntensity = Math.max(profile.envMapIntensity, 1.3)
        break
      case "paper":
        profile.metalness = 0
        profile.roughness = Math.max(profile.roughness, 1)
        profile.clearcoat = 0
        profile.clearcoatRoughness = 0
        profile.sheen = Math.max(profile.sheen, 0.08)
        profile.sheenColor = "#f5f0e8"
        profile.sheenRoughness = Math.max(profile.sheenRoughness, 1)
        profile.specularIntensity = Math.min(profile.specularIntensity, 0.2)
        profile.envMapIntensity = Math.min(profile.envMapIntensity, 0.48)
        break
      case "matte":
        profile.metalness = 0
        profile.roughness = Math.max(profile.roughness, 0.98)
        profile.clearcoat = 0
        profile.clearcoatRoughness = 0
        profile.sheen = Math.max(profile.sheen, 0.06)
        profile.sheenRoughness = Math.max(profile.sheenRoughness, 0.88)
        profile.specularIntensity = Math.min(profile.specularIntensity, 0.24)
        profile.envMapIntensity = Math.min(profile.envMapIntensity, 0.52)
        break
      default:
        break
    }
  })

  return profile
}

function getOriginalMaterialState(material: THREE.Material): OriginalMaterialState {
  if (material.userData.mockupOriginalMaterial) {
    return material.userData.mockupOriginalMaterial as OriginalMaterialState
  }

  const original: OriginalMaterialState = {
    depthWrite: material.depthWrite,
    opacity: material.opacity,
    transparent: material.transparent,
  }

  if ("color" in material && material.color instanceof THREE.Color) {
    original.color = `#${material.color.getHexString()}`
  }

  if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshPhysicalMaterial) {
    original.bumpMap = material.bumpMap ?? null
    original.bumpScale = material.bumpScale
    original.emissive = `#${material.emissive.getHexString()}`
    original.emissiveIntensity = material.emissiveIntensity
    original.envMapIntensity = material.envMapIntensity
    original.metalness = material.metalness
    original.roughness = material.roughness
  }

  if (material instanceof THREE.MeshPhysicalMaterial) {
    original.clearcoat = material.clearcoat
    original.clearcoatRoughness = material.clearcoatRoughness
    original.iridescence = material.iridescence
    original.iridescenceIOR = material.iridescenceIOR
    original.iridescenceThicknessRange = [
      material.iridescenceThicknessRange[0],
      material.iridescenceThicknessRange[1],
    ]
    original.sheen = material.sheen
    original.sheenColor = `#${material.sheenColor.getHexString()}`
    original.sheenRoughness = material.sheenRoughness
    original.specularColor = `#${material.specularColor.getHexString()}`
    original.specularIntensity = material.specularIntensity
    original.transmission = material.transmission
  }

  material.userData.mockupOriginalMaterial = original
  return original
}

/**
 * Detect whether a material was originally transparent/glass-like based on its
 * original properties (from the GLB) or its name containing glass/clear/transparent.
 */
function isOriginallyTransparentMaterial(original: OriginalMaterialState, materialName: string): boolean {
  const nameLower = materialName.toLowerCase()
  const nameHint =
    nameLower.includes("glass") ||
    nameLower.includes("clear") ||
    nameLower.includes("transparent") ||
    nameLower.includes("acrylic") ||
    nameLower.includes("pet") ||
    nameLower.includes("translucent")
  const opacityHint = original.opacity < 1 || (original.transmission ?? 0) > 0 || original.transparent
  return nameHint || opacityHint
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

export function applyMaterialOverrides(
  root: THREE.Object3D,
  modelPath: string,
  productColor: string | null,
  selectedMaterial: string,
  labelFinishes: string[],
  extraFinishes: string[],
  stickerMaterials: string[],
  hasPrintTexture: boolean,
  hasCapPrintTexture: boolean
) {
  const baseProfile = getMaterialProfile(selectedMaterial)
  const finishProfile = buildFinishProfile(
    labelFinishes,
    extraFinishes,
    stickerMaterials,
    hasPrintTexture || hasCapPrintTexture
  )
  const printAreaTargets = new Set(findPrimaryPrintAreaMeshes(root, modelPath))
  const capPrintAreaTargets = new Set(findPrimaryCapPrintSurfaceMeshes(root))
  const preserveModelColor =
    isUnicornBottleReducerModelPath(modelPath) || isUnicornBottleModelPath(modelPath)

  root.traverse((child: THREE.Object3D) => {
    if (!(child instanceof THREE.Mesh)) return

    const isPrintArea = printAreaTargets.has(child)
    const isCapPrintArea = capPrintAreaTargets.has(child)
    const isDomeJarModel = Boolean(modelPath?.toLowerCase().includes("/models/dome-jars/"))
    const hasActivePrintTexture =
      (isPrintArea && hasPrintTexture) || (isCapPrintArea && hasCapPrintTexture)
    const effectiveProfile = isPrintArea || isCapPrintArea ? finishProfile : baseProfile
    const materials = Array.isArray(child.material) ? child.material : [child.material]

    materials.forEach((material: THREE.Material) => {
      const original = getOriginalMaterialState(material)
      const preserveNativeBottleAppearance = preserveModelColor && !hasActivePrintTexture
      const shouldApplyProductColor =
        !preserveModelColor &&
        Boolean(productColor) &&
        ((!isPrintArea && !isCapPrintArea) ||
          (isPrintArea && !hasPrintTexture) ||
          (isCapPrintArea && !hasCapPrintTexture))
      const activeColor = productColor ?? original.color ?? null

      // Detect if this material was originally glass/clear/transparent from the GLB.
      // Dome jar bodies should not be forced into the glass path when the print area is on Plane.
      const isGlassMaterial =
        !modelPath?.toLowerCase().includes("/models/dome-jars/") &&
        !isPrintArea && !isCapPrintArea &&
        isOriginallyTransparentMaterial(original, material.name ?? "")

      if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshPhysicalMaterial) {
        if (hasActivePrintTexture && material.color instanceof THREE.Color) {
          material.color.set("#FFFFFF")
        } else if (shouldApplyProductColor && activeColor && material.color instanceof THREE.Color) {
          material.color.set(activeColor)
        } else if (original.color) {
          material.color.set(original.color)
        }

        if (preserveNativeBottleAppearance) {
          material.roughness = original.roughness ?? material.roughness
          material.metalness = original.metalness ?? material.metalness
          material.transparent = original.transparent
          material.opacity = original.opacity
          material.depthWrite = original.depthWrite
          material.side = THREE.FrontSide
          if (material instanceof THREE.MeshPhysicalMaterial) {
            material.transmission = original.transmission ?? material.transmission
            material.clearcoat = original.clearcoat ?? material.clearcoat
            material.clearcoatRoughness = original.clearcoatRoughness ?? material.clearcoatRoughness
            material.iridescence = original.iridescence ?? material.iridescence
            material.iridescenceIOR = original.iridescenceIOR ?? material.iridescenceIOR
            material.iridescenceThicknessRange = original.iridescenceThicknessRange ?? material.iridescenceThicknessRange
            material.sheen = original.sheen ?? material.sheen
            if (original.sheenColor) {
              material.sheenColor.set(original.sheenColor)
            }
            material.sheenRoughness = original.sheenRoughness ?? material.sheenRoughness
            if (original.specularColor) {
              material.specularColor.set(original.specularColor)
            }
            material.specularIntensity = original.specularIntensity ?? material.specularIntensity
          }
        }
        // For glass/transparent materials, preserve transparency from GLB instead of overriding to opaque
        else if (isGlassMaterial) {
          const glassOpacity = original.opacity < 1 ? original.opacity : 0.15
          material.roughness = Math.min(effectiveProfile.roughness, 0.05)
          material.metalness = Math.max(effectiveProfile.metalness, 0.1)
          material.transparent = true
          material.opacity = glassOpacity
          material.depthWrite = false
          material.side = THREE.DoubleSide
          if (material instanceof THREE.MeshPhysicalMaterial) {
            material.transmission = Math.max(original.transmission ?? 0, 0.42)
          }
        } else {
          material.roughness = effectiveProfile.roughness
          material.metalness = effectiveProfile.metalness
          material.transparent = hasActivePrintTexture
            ? false
            : effectiveProfile.opacity < 1 || effectiveProfile.transmission > 0
          material.opacity = hasActivePrintTexture ? 1.0 : effectiveProfile.opacity
          material.depthWrite = hasActivePrintTexture ? true : !material.transparent
        }
        material.emissive.set(effectiveProfile.emissive ?? original.emissive ?? "#000000")
        material.emissiveIntensity = effectiveProfile.emissiveIntensity ?? original.emissiveIntensity ?? 0
        material.envMapIntensity = effectiveProfile.envMapIntensity ?? original.envMapIntensity ?? 1

        // B2-08: Ensure cap print surfaces render at full opacity/brightness —
        // cap areas can appear faded due to ambient light overexposure
        if (isCapPrintArea && hasCapPrintTexture) {
          material.transparent = false
          material.opacity = 1.0
          material.depthWrite = true
          material.envMapIntensity = Math.min(material.envMapIntensity, 0.8)
        }

        const printTexture = material.userData.mockupPrintTexture as THREE.CanvasTexture | undefined
        const shouldRaisePrint =
          effectiveProfile.bumpScale > 0 && ((isPrintArea && hasPrintTexture) || (isCapPrintArea && hasCapPrintTexture))

        material.bumpMap = shouldRaisePrint ? printTexture ?? original.bumpMap ?? null : original.bumpMap ?? null
        material.bumpScale = shouldRaisePrint ? effectiveProfile.bumpScale : original.bumpScale ?? 0

        if (material instanceof THREE.MeshPhysicalMaterial) {
          material.transmission = hasActivePrintTexture ? 0 : effectiveProfile.transmission
          material.clearcoat = effectiveProfile.clearcoat
          material.clearcoatRoughness = effectiveProfile.clearcoatRoughness
          material.iridescence = effectiveProfile.iridescence ?? original.iridescence ?? 0
          material.iridescenceIOR = effectiveProfile.iridescenceIOR ?? original.iridescenceIOR ?? 1.3
          material.iridescenceThicknessRange = effectiveProfile.iridescenceThicknessRange ??
            original.iridescenceThicknessRange ?? [100, 260]
          material.sheen = effectiveProfile.sheen ?? original.sheen ?? 0
          material.sheenColor.set(effectiveProfile.sheenColor ?? original.sheenColor ?? "#ffffff")
          material.sheenRoughness = effectiveProfile.sheenRoughness ?? original.sheenRoughness ?? 1
          material.specularColor.set(
            effectiveProfile.specularColor ?? original.specularColor ?? "#ffffff"
          )
          material.specularIntensity =
            effectiveProfile.specularIntensity ?? original.specularIntensity ?? 0.5
        }
      } else if (original.color && "color" in material && material.color instanceof THREE.Color) {
        if (hasActivePrintTexture) {
          material.color.set("#FFFFFF")
        } else {
          material.color.set(shouldApplyProductColor && activeColor ? activeColor : original.color)
        }
      }

      if (isDomeJarModel && isPrintArea) {
        material.side = THREE.DoubleSide
      }

      material.needsUpdate = true
    })
  })
}
