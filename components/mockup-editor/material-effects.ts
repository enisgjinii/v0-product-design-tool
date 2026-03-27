"use client"

import * as THREE from "three"
import {
  getFinishOverlayFlags,
  getLabelFinishMaterialProps,
  getPrimarySelectedValue,
} from "@/lib/label-finish"
import { findPrimaryCapPrintSurfaceMeshes, findPrimaryPrintAreaMeshes } from "./print-surface"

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
    transmission: 0,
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
        break
      case "silver":
        profile.metalness = Math.max(profile.metalness, 0.82)
        profile.roughness = Math.min(profile.roughness, 0.18)
        profile.clearcoat = Math.max(profile.clearcoat, 0.54)
        profile.clearcoatRoughness = Math.min(profile.clearcoatRoughness || 0.12, 0.12)
        break
      case "white":
        profile.metalness = Math.min(profile.metalness, 0.06)
        profile.roughness = Math.min(profile.roughness, 0.38)
        profile.clearcoat = Math.max(profile.clearcoat, 0.2)
        profile.clearcoatRoughness = Math.min(profile.clearcoatRoughness || 0.16, 0.16)
        break
      case "vinyl":
        profile.metalness = Math.max(profile.metalness, 0.06)
        profile.roughness = Math.min(profile.roughness, 0.28)
        profile.clearcoat = Math.max(profile.clearcoat, 0.55)
        profile.clearcoatRoughness = Math.min(profile.clearcoatRoughness || 0.1, 0.1)
        break
      case "clear":
        profile.opacity = Math.min(profile.opacity, 0.9)
        profile.transmission = Math.max(profile.transmission, 0.16)
        profile.roughness = Math.min(profile.roughness, 0.22)
        profile.clearcoat = Math.max(profile.clearcoat, 0.4)
        profile.clearcoatRoughness = Math.min(profile.clearcoatRoughness || 0.08, 0.08)
        break
      case "paper":
        profile.metalness = 0
        profile.roughness = Math.max(profile.roughness, 0.96)
        profile.clearcoat = 0
        profile.clearcoatRoughness = 0
        break
      case "matte":
        profile.metalness = 0
        profile.roughness = Math.max(profile.roughness, 0.98)
        profile.clearcoat = 0
        profile.clearcoatRoughness = 0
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
    original.transmission = material.transmission
  }

  material.userData.mockupOriginalMaterial = original
  return original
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

  root.traverse((child: THREE.Object3D) => {
    if (!(child instanceof THREE.Mesh)) return

    const isPrintArea = printAreaTargets.has(child)
    const isCapPrintArea = capPrintAreaTargets.has(child)
    const effectiveProfile = isPrintArea || isCapPrintArea ? finishProfile : baseProfile
    const materials = Array.isArray(child.material) ? child.material : [child.material]

    materials.forEach((material: THREE.Material) => {
      const original = getOriginalMaterialState(material)
      const shouldApplyProductColor =
        Boolean(productColor) &&
        ((!isPrintArea && !isCapPrintArea) ||
          (isPrintArea && !hasPrintTexture) ||
          (isCapPrintArea && !hasCapPrintTexture))
      const activeColor = productColor ?? original.color ?? null

      if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshPhysicalMaterial) {
        if (shouldApplyProductColor && activeColor && material.color instanceof THREE.Color) {
          material.color.set(activeColor)
        } else if (original.color) {
          material.color.set(original.color)
        }

        material.roughness = effectiveProfile.roughness
        material.metalness = effectiveProfile.metalness
        material.transparent = effectiveProfile.opacity < 1 || effectiveProfile.transmission > 0
        material.opacity = effectiveProfile.opacity
        material.depthWrite = !material.transparent
        material.emissive.set(effectiveProfile.emissive ?? original.emissive ?? "#000000")
        material.emissiveIntensity = effectiveProfile.emissiveIntensity ?? original.emissiveIntensity ?? 0
        material.envMapIntensity = effectiveProfile.envMapIntensity ?? original.envMapIntensity ?? 1

        const printTexture = material.userData.mockupPrintTexture as THREE.CanvasTexture | undefined
        const shouldRaisePrint =
          effectiveProfile.bumpScale > 0 && ((isPrintArea && hasPrintTexture) || (isCapPrintArea && hasCapPrintTexture))

        material.bumpMap = shouldRaisePrint ? printTexture ?? original.bumpMap ?? null : original.bumpMap ?? null
        material.bumpScale = shouldRaisePrint ? effectiveProfile.bumpScale : original.bumpScale ?? 0

        if (material instanceof THREE.MeshPhysicalMaterial) {
          material.transmission = effectiveProfile.transmission
          material.clearcoat = effectiveProfile.clearcoat
          material.clearcoatRoughness = effectiveProfile.clearcoatRoughness
          material.iridescence = effectiveProfile.iridescence ?? original.iridescence ?? 0
          material.iridescenceIOR = effectiveProfile.iridescenceIOR ?? original.iridescenceIOR ?? 1.3
          material.iridescenceThicknessRange = effectiveProfile.iridescenceThicknessRange ??
            original.iridescenceThicknessRange ?? [100, 260]
        }
      } else if (original.color && "color" in material && material.color instanceof THREE.Color) {
        material.color.set(shouldApplyProductColor && activeColor ? activeColor : original.color)
      }

      material.needsUpdate = true
    })
  })
}
