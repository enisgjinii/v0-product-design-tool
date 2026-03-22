"use client"
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from "react"
import { Canvas, useThree } from "@react-three/fiber"
import { ContactShadows, Environment, OrbitControls, useGLTF } from "@react-three/drei"
import * as THREE from "three"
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
  rotation: number
  zoom: number
  onRotationChange: (rotation: number) => void
  onZoomChange: (zoom: number) => void
  onResetView: () => void
}

type ProductModelProps = {
  modelPath: string
  productColor: string
  selectedMaterial: string
  rotationY: number
  zoom: number
  onModelFit: (fit: {
    targetY: number
    minDistance: number
    maxDistance: number
    cameraPosition: [number, number, number]
  }) => void
}

const MATERIAL_PRESETS: Record<
  string,
  {
    roughness: number
    metalness: number
    transparent: boolean
    opacity: number
    transmission: number
    clearcoat: number
    clearcoatRoughness: number
    envMapIntensity: number
    thickness?: number
    ior?: number
  }
> = {
  plastic: {
    roughness: 0.42,
    metalness: 0.04,
    transparent: false,
    opacity: 1,
    transmission: 0,
    clearcoat: 0.3,
    clearcoatRoughness: 0.25,
    envMapIntensity: 0.85,
  },
  glass: {
    roughness: 0.08,
    metalness: 0,
    transparent: true,
    opacity: 0.72,
    transmission: 0.9,
    thickness: 0.7,
    ior: 1.45,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.2,
  },
  metal: {
    roughness: 0.24,
    metalness: 0.96,
    transparent: false,
    opacity: 1,
    transmission: 0,
    clearcoat: 0.12,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.35,
  },
  ceramic: {
    roughness: 0.68,
    metalness: 0.06,
    transparent: false,
    opacity: 1,
    transmission: 0,
    clearcoat: 0.2,
    clearcoatRoughness: 0.3,
    envMapIntensity: 0.75,
  },
  paper: {
    roughness: 0.92,
    metalness: 0.02,
    transparent: false,
    opacity: 1,
    transmission: 0,
    clearcoat: 0,
    clearcoatRoughness: 1,
    envMapIntensity: 0.55,
  },
  wood: {
    roughness: 0.88,
    metalness: 0.03,
    transparent: false,
    opacity: 1,
    transmission: 0,
    clearcoat: 0.08,
    clearcoatRoughness: 0.65,
    envMapIntensity: 0.6,
  },
}

const BACKGROUND_PRESETS: Record<string, { color: string; environment: string; floor: [string, string] }> = {
  studio: { color: "#f6f7fb", environment: "studio", floor: ["#d9dde5", "#e8ebf1"] as [string, string] },
  dark: { color: "#111827", environment: "night", floor: ["#374151", "#1f2937"] as [string, string] },
  "gradient-blue": { color: "#6b7af8", environment: "city", floor: ["#9ca3ff", "#7c8cfb"] as [string, string] },
  "gradient-sunset": { color: "#ef7c8e", environment: "sunset", floor: ["#f6a37e", "#f08a9b"] as [string, string] },
  "gradient-mint": { color: "#c6ebe6", environment: "park", floor: ["#d5f5ea", "#d9d9f7"] as [string, string] },
  wood: { color: "#8b5a3c", environment: "warehouse", floor: ["#b07f5e", "#935f42"] as [string, string] },
  marble: { color: "#eceef4", environment: "apartment", floor: ["#d8dde6", "#f4f5f7"] as [string, string] },
  concrete: { color: "#a1abb3", environment: "lobby", floor: ["#a7b0b8", "#c8d0d7"] as [string, string] },
}

function applyMaterialSettings(material: THREE.Material, productColor: string, selectedMaterial: string) {
  const preset = MATERIAL_PRESETS[selectedMaterial] ?? MATERIAL_PRESETS.plastic
  const nextMaterial = material.clone()

  if ("color" in nextMaterial && nextMaterial.color instanceof THREE.Color) {
    nextMaterial.color.set(productColor)
  }
  if ("roughness" in nextMaterial) nextMaterial.roughness = preset.roughness
  if ("metalness" in nextMaterial) nextMaterial.metalness = preset.metalness
  if ("transparent" in nextMaterial) nextMaterial.transparent = preset.transparent
  if ("opacity" in nextMaterial) nextMaterial.opacity = preset.opacity
  if ("transmission" in nextMaterial) nextMaterial.transmission = preset.transmission
  if ("thickness" in nextMaterial) nextMaterial.thickness = preset.thickness ?? 0
  if ("ior" in nextMaterial && preset.ior) nextMaterial.ior = preset.ior
  if ("clearcoat" in nextMaterial) nextMaterial.clearcoat = preset.clearcoat
  if ("clearcoatRoughness" in nextMaterial) nextMaterial.clearcoatRoughness = preset.clearcoatRoughness
  if ("envMapIntensity" in nextMaterial) nextMaterial.envMapIntensity = preset.envMapIntensity

  nextMaterial.needsUpdate = true
  return nextMaterial
}

function disposeClonedMaterials(root: THREE.Object3D) {
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return

    const mat = node.material
    if (Array.isArray(mat)) {
      mat.forEach((m) => {
        m.dispose()
      })
    } else {
      mat.dispose()
    }
  })
}

function ProductModel({
  modelPath,
  productColor,
  selectedMaterial,
  rotationY,
  zoom,
  onModelFit,
}: ProductModelProps) {
  const assetPath = encodeURI(modelPath)
  const { scene } = useGLTF(assetPath, true, true, (loader) => {
    const gltfLoader = loader as typeof loader & {
      textureLoader?: {
        isImageBitmapLoader?: boolean
        setOptions?: (options: { premultiplyAlpha?: string; imageOrientation?: string }) => void
      }
    }

    if (gltfLoader.textureLoader?.isImageBitmapLoader && gltfLoader.textureLoader.setOptions) {
      gltfLoader.textureLoader.setOptions({
        premultiplyAlpha: "none",
        imageOrientation: "flipY",
      })
    }
  })
  const { camera } = useThree()

  const clonedScene = useMemo(() => {
    const clone = scene.clone(true)
    clone.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.castShadow = true
        node.receiveShadow = true
      }
    })
    return clone
  }, [scene])

  useEffect(() => {
    const allocatedMaterials: THREE.Material[] = []

    clonedScene.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return

      if (Array.isArray(node.material)) {
        node.material = node.material.map((mat) => {
          const next = applyMaterialSettings(mat, productColor, selectedMaterial)
          allocatedMaterials.push(next)
          return next
        })
      } else {
        const next = applyMaterialSettings(node.material, productColor, selectedMaterial)
        allocatedMaterials.push(next)
        node.material = next
      }
    })

    return () => {
      allocatedMaterials.forEach((m) => m.dispose())
    }
  }, [clonedScene, productColor, selectedMaterial])

  useEffect(() => {
    return () => {
      disposeClonedMaterials(clonedScene)
    }
  }, [clonedScene])

  const { scale, position, modelHeight, modelRadius } = useMemo(() => {
    clonedScene.position.set(0, 0, 0)
    clonedScene.scale.set(1, 1, 1)
    clonedScene.rotation.set(0, 0, 0)
    clonedScene.updateMatrixWorld(true)

    const box = new THREE.Box3().setFromObject(clonedScene)
    const size = box.getSize(new THREE.Vector3())
    const maxDimension = Math.max(size.x, size.y, size.z) || 1
    const s = 2.4 / maxDimension
    const center = box.getCenter(new THREE.Vector3())
    const minY = box.min.y
    const p = new THREE.Vector3(-center.x * s, -minY * s, -center.z * s)

    const sphere = box.getBoundingSphere(new THREE.Sphere())

    return {
      scale: s,
      position: p,
      modelHeight: Math.max(0.4, size.y * s),
      modelRadius: Math.max(0.4, sphere.radius * s),
    }
  }, [clonedScene])

  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return

    const fov = THREE.MathUtils.degToRad(camera.fov)
    const fitHeightDistance = (modelRadius * 1.8) / Math.tan(fov / 2)
    const fitWidthDistance = fitHeightDistance / camera.aspect
    const distance = Math.max(fitHeightDistance, fitWidthDistance)

    const targetY = Math.max(0.2, modelHeight * 0.5)
    const azimuth = THREE.MathUtils.degToRad(28)
    const cameraX = Math.sin(azimuth) * distance * 0.98
    const cameraZ = Math.cos(azimuth) * distance * 0.98
    const cameraY = Math.max(modelHeight * 0.62, distance * 0.34)

    camera.position.set(cameraX, cameraY, cameraZ)
    camera.near = Math.max(0.01, distance / 100)
    camera.far = distance * 100
    camera.lookAt(0, targetY, 0)
    camera.updateProjectionMatrix()

    onModelFit({
      targetY,
      minDistance: modelRadius * 0.9,
      maxDistance: modelRadius * 5.5,
      cameraPosition: [cameraX, cameraY, cameraZ],
    })
  }, [clonedScene, camera, modelRadius, modelHeight, onModelFit])

  const rotation = useMemo<[number, number, number]>(
    () => [0, (rotationY * Math.PI) / 180, 0],
    [rotationY]
  )

  return (
    <group rotation={rotation}>
      <group scale={zoom}>
        <group position={position} scale={scale}>
          <primitive object={clonedScene} />
        </group>
      </group>
    </group>
  )
}

export function MockupCanvas({
  labelImage,
  modelPath,
  productColor,
  selectedMaterial,
  selectedBackground,
  rotation,
  zoom,
  onRotationChange,
  onZoomChange,
  onResetView,
}: MockupCanvasProps) {
  const [targetY, setTargetY] = useState(0.5)
  const [minDistance, setMinDistance] = useState(0.8)
  const [maxDistance, setMaxDistance] = useState(6)
  const [contextLost, setContextLost] = useState(false)

  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const defaultCameraPositionRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 1.25, 4.5))
  const defaultTargetRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 0.5, 0))

  const backgroundPreset = BACKGROUND_PRESETS[selectedBackground] ?? BACKGROUND_PRESETS.studio

  const handleModelFit = useCallback(
    (fit: {
      targetY: number
      minDistance: number
      maxDistance: number
      cameraPosition: [number, number, number]
    }) => {
      setTargetY(fit.targetY)
      setMinDistance(fit.minDistance)
      setMaxDistance(fit.maxDistance)
      defaultTargetRef.current.set(0, fit.targetY, 0)
      defaultCameraPositionRef.current.set(...fit.cameraPosition)
    },
    []
  )

  useEffect(() => {
    const controls = controlsRef.current
    if (!controls) return
    controls.target.set(0, targetY, 0)
    controls.update()
  }, [targetY])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const handleContextLost = (event: Event) => {
      console.warn('WebGL context lost, preventing default and attempting recovery')
      event.preventDefault()
      setContextLost(true)
    }

    const handleContextRestored = () => {
      console.log('WebGL context restored')
      setContextLost(false)
    }

    canvas.addEventListener('webglcontextlost', handleContextLost)
    canvas.addEventListener('webglcontextrestored', handleContextRestored)

    return () => {
      canvas.removeEventListener('webglcontextlost', handleContextLost)
      canvas.removeEventListener('webglcontextrestored', handleContextRestored)
    }
  }, [])

  return (
    <div className="relative h-full w-full overflow-hidden bg-background">
      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="rounded-lg bg-card p-6 shadow-xl">
            <p className="text-center text-muted-foreground">
              WebGL context lost. Attempting to recover...
            </p>
          </div>
        </div>
      )}
      <Canvas
        ref={canvasRef}
        shadows
        dpr={[1, 1.25]}
        gl={{ 
          antialias: true, 
          powerPreference: "high-performance", 
          preserveDrawingBuffer: false,
          failIfMajorPerformanceCaveat: false
        }}
        camera={{ position: [0, 1.25, 4.5], fov: 42 }}
        className="h-full w-full"
      >
        <ambientLight intensity={0.45} />
        <hemisphereLight args={["#ffffff", "#d1d5db", 0.55]} />
        <directionalLight
          castShadow
          intensity={1.2}
          position={[4.5, 8, 4.5]}
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <directionalLight intensity={0.3} position={[-5, 3, -2]} />

        <color attach="background" args={[backgroundPreset.color]} />
        <Environment preset={backgroundPreset.environment as never} />
        <gridHelper args={[24, 24, backgroundPreset.floor[0], backgroundPreset.floor[1]]} position={[0, -0.001, 0]} />
        <ContactShadows position={[0, 0.001, 0]} opacity={0.35} scale={10} blur={2.2} far={2.5} />

        <Suspense fallback={null}>
          <ProductModel
            modelPath={modelPath}
            productColor={productColor}
            selectedMaterial={selectedMaterial}
            rotationY={rotation}
            zoom={zoom}
            onModelFit={handleModelFit}
          />
        </Suspense>

        <OrbitControls
          ref={controlsRef}
          makeDefault
          enableRotate
          enablePan={false}
          enableZoom
          target={[0, targetY, 0]}
          minPolarAngle={0.35}
          maxPolarAngle={1.45}
          minDistance={minDistance}
          maxDistance={maxDistance}
          dampingFactor={0.08}
          enableDamping
        />
      </Canvas>

      {labelImage && (
        <Badge className="absolute left-1/2 top-4 -translate-x-1/2 rounded-full px-3 py-1">
          Label uploaded
        </Badge>
      )}

      <Card className="absolute right-4 top-1/2 z-20 flex -translate-y-1/2 gap-2 rounded-[1.75rem] border-border/70 bg-card/95 p-2 shadow-xl backdrop-blur supports-[backdrop-filter]:bg-card/88">
        <Button
          variant="ghost"
          size="icon"
          className="rounded-2xl shadow-none"
          onClick={() => onRotationChange(rotation - 15)}
        >
          <RotateCcw className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="rounded-2xl shadow-none"
          onClick={() => onRotationChange(rotation + 15)}
        >
          <RotateCw className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="rounded-2xl shadow-none"
          onClick={() => onZoomChange(Math.min(2, zoom + 0.1))}
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="rounded-2xl shadow-none"
          onClick={() => onZoomChange(Math.max(0.5, zoom - 0.1))}
        >
          <ZoomOut className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="rounded-2xl shadow-none"
          onClick={() => {
            onResetView()
            const controls = controlsRef.current
            if (!controls) return
            controls.object.position.copy(defaultCameraPositionRef.current)
            controls.target.copy(defaultTargetRef.current)
            controls.update()
          }}
        >
          <Maximize2 className="h-4 w-4" />
        </Button>
      </Card>
    </div>
  )
}
