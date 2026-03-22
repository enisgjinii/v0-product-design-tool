"use client"

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ElementRef } from "react"
import { Canvas, useThree } from "@react-three/fiber"
import { ContactShadows, Environment, OrbitControls } from "@react-three/drei"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import * as THREE from "three"
import {
  RotateCcw,
  RotateCw,
  Hand,
  MousePointer2,
  Move3D,
  ZoomIn,
  ZoomOut,
  Maximize2,
} from "lucide-react"
import { Button } from "@/components/ui/button"

interface MockupCanvasProps {
  labelImage: string | null
  modelPath: string
}

type ProductModelProps = {
  modelPath: string
  rotationY: number
  zoom: number
  onModelFit: (fit: {
    targetY: number
    minDistance: number
    maxDistance: number
    cameraPosition: [number, number, number]
  }) => void
}

function ProductModel({ modelPath, rotationY, zoom, onModelFit }: ProductModelProps) {
  const [scene, setScene] = useState<THREE.Group | null>(null)
  const [modelRadius, setModelRadius] = useState(1)
  const [modelHeight, setModelHeight] = useState(1)
  const { camera } = useThree()

  useEffect(() => {
    let mounted = true
    const loader = new GLTFLoader()

    loader.load(
      encodeURI(modelPath),
      (gltf) => {
        if (!mounted) return
        const clonedScene = gltf.scene.clone(true)

        const initialBox = new THREE.Box3().setFromObject(clonedScene)
        const size = initialBox.getSize(new THREE.Vector3())
        const maxDimension = Math.max(size.x, size.y, size.z) || 1

        const normalizedSize = 2.4
        const scale = normalizedSize / maxDimension
        clonedScene.scale.setScalar(scale)

        const scaledBox = new THREE.Box3().setFromObject(clonedScene)
        const scaledCenter = scaledBox.getCenter(new THREE.Vector3())
        const minY = scaledBox.min.y

        // Keep model centered in X/Z while ensuring it sits on top of the ground plane (y = 0).
        clonedScene.position.set(-scaledCenter.x, -minY, -scaledCenter.z)

        clonedScene.traverse((node) => {
          if (node instanceof THREE.Mesh) {
            node.castShadow = true
            node.receiveShadow = true
          }
        })

        const normalizedBox = new THREE.Box3().setFromObject(clonedScene)
        const normalizedSizeVec = normalizedBox.getSize(new THREE.Vector3())
        const normalizedSphere = normalizedBox.getBoundingSphere(new THREE.Sphere())

        const nextModelHeight = Math.max(0.4, normalizedSizeVec.y)
        const nextModelRadius = Math.max(0.4, normalizedSphere.radius)

        setModelHeight(nextModelHeight)
        setModelRadius(nextModelRadius)

        setScene(clonedScene)
      },
      undefined,
      () => {
        if (!mounted) return
        setScene(null)
      }
    )

    return () => {
      mounted = false
    }
  }, [modelPath, onModelFit])

  useEffect(() => {
    if (!scene) return
    if (!(camera instanceof THREE.PerspectiveCamera)) return

    const fov = THREE.MathUtils.degToRad(camera.fov)
    const fitHeightDistance = (modelRadius * 1.8) / Math.tan(fov / 2)
    const fitWidthDistance = fitHeightDistance / camera.aspect
    const distance = Math.max(fitHeightDistance, fitWidthDistance)
    const targetY = Math.max(0.2, modelHeight * 0.5)

    // Pacdora-like default camera angle (slightly elevated 3/4 view).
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
  }, [scene, camera, modelRadius, modelHeight, onModelFit])

  const rotation = useMemo<[number, number, number]>(
    () => [0, (rotationY * Math.PI) / 180, 0],
    [rotationY]
  )

  if (!scene) return null

  return (
    <group rotation={rotation} scale={zoom}>
      <primitive object={scene} />
    </group>
  )
}

export function MockupCanvas({ labelImage, modelPath }: MockupCanvasProps) {
  const [rotation, setRotation] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [targetY, setTargetY] = useState(0.5)
  const [minDistance, setMinDistance] = useState(0.8)
  const [maxDistance, setMaxDistance] = useState(6)
  const controlsRef = useRef<ElementRef<typeof OrbitControls> | null>(null)
  const defaultCameraPositionRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 1.25, 4.5))
  const defaultTargetRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 0.5, 0))

  const handleModelFit = useCallback((fit: {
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
  }, [])

  useEffect(() => {
    const controls = controlsRef.current
    if (!controls) return
    controls.target.set(0, targetY, 0)
    controls.update()
  }, [targetY])

  return (
    <div className="relative h-full w-full overflow-hidden bg-background">
      <Canvas
        shadows
        dpr={[1, 2]}
        gl={{ antialias: true }}
        camera={{ position: [0, 1.25, 4.5], fov: 42 }}
        className="h-full w-full"
      >
        <color attach="background" args={["#f6f7fb"]} />
        <ambientLight intensity={0.45} />
        <hemisphereLight args={["#ffffff", "#d1d5db", 0.55]} />
        <directionalLight
          castShadow
          intensity={1.2}
          position={[4.5, 8, 4.5]}
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
        />
        <directionalLight intensity={0.3} position={[-5, 3, -2]} />
        <Environment preset="studio" />

        <gridHelper args={[24, 24, "#d9dde5", "#e8ebf1"]} position={[0, -0.001, 0]} />
        <ContactShadows
          position={[0, 0.001, 0]}
          opacity={0.35}
          scale={10}
          blur={2.2}
          far={2.5}
        />

        <Suspense fallback={null}>
          <ProductModel
            modelPath={modelPath}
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
        <div className="absolute left-1/2 top-4 -translate-x-1/2 rounded-full border border-border bg-card/95 px-3 py-1 text-xs text-muted-foreground shadow-sm backdrop-blur">
          Label uploaded
        </div>
      )}
      
      {/* Right side controls */}
      <div className="absolute right-4 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-2 rounded-2xl border border-border bg-card/95 p-2 shadow-lg backdrop-blur">
        <Button variant="ghost" size="icon" className="shadow-sm">
          <MousePointer2 className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="shadow-sm">
          <Hand className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="shadow-sm"
          onClick={() => setRotation((r) => r - 15)}
        >
          <RotateCcw className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="shadow-sm"
          onClick={() => setRotation((r) => r + 15)}
        >
          <RotateCw className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="shadow-sm">
          <Move3D className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="shadow-sm"
          onClick={() => setZoom((z) => Math.min(2, z + 0.1))}
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="shadow-sm"
          onClick={() => setZoom((z) => Math.max(0.5, z - 0.1))}
        >
          <ZoomOut className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="shadow-sm"
          onClick={() => {
            setZoom(1)
            setRotation(0)

            const controls = controlsRef.current
            if (!controls) return

            controls.object.position.copy(defaultCameraPositionRef.current)
            controls.target.copy(defaultTargetRef.current)
            controls.update()
          }}
        >
          <Maximize2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}
