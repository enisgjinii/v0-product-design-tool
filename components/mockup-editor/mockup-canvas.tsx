"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import { Canvas, useThree } from "@react-three/fiber"
import { OrbitControls } from "@react-three/drei"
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
  productColor: string
  labelImage: string | null
  modelPath: string
}

type ProductModelProps = {
  modelPath: string
  productColor: string
  rotationY: number
  zoom: number
}

function ProductModel({ modelPath, productColor, rotationY, zoom }: ProductModelProps) {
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

        const normalizedBox = new THREE.Box3().setFromObject(clonedScene)
        const normalizedSizeVec = normalizedBox.getSize(new THREE.Vector3())
        const normalizedSphere = normalizedBox.getBoundingSphere(new THREE.Sphere())

        setModelHeight(Math.max(0.4, normalizedSizeVec.y))
        setModelRadius(Math.max(0.4, normalizedSphere.radius))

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
  }, [modelPath])

  useEffect(() => {
    if (!scene) return

    scene.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return

      const applyColorToMaterial = (material: THREE.Material) => {
        if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshPhysicalMaterial) {
          material.color = new THREE.Color(productColor)
          material.needsUpdate = true
        }
      }

      if (Array.isArray(node.material)) {
        node.material.forEach(applyColorToMaterial)
      } else if (node.material) {
        applyColorToMaterial(node.material)
      }
    })
  }, [scene, productColor])

  useEffect(() => {
    if (!scene) return
    if (!(camera instanceof THREE.PerspectiveCamera)) return

    const fov = THREE.MathUtils.degToRad(camera.fov)
    const fitHeightDistance = (modelRadius * 1.8) / Math.tan(fov / 2)
    const fitWidthDistance = fitHeightDistance / camera.aspect
    const distance = Math.max(fitHeightDistance, fitWidthDistance)

    camera.position.set(0, modelHeight * 0.55, distance)
    camera.near = Math.max(0.01, distance / 100)
    camera.far = distance * 100
    camera.lookAt(0, modelHeight * 0.4, 0)
    camera.updateProjectionMatrix()
  }, [scene, camera, modelRadius, modelHeight])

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

export function MockupCanvas({ productColor, labelImage, modelPath }: MockupCanvasProps) {
  const [rotation, setRotation] = useState(0)
  const [zoom, setZoom] = useState(1)

  return (
    <div className="relative h-full w-full overflow-hidden bg-background">
      <Canvas
        camera={{ position: [0, 1.25, 4.5], fov: 42 }}
        className="h-full w-full"
      >
        <color attach="background" args={["#f6f7fb"]} />
        <ambientLight intensity={0.75} />
        <directionalLight intensity={1.1} position={[3, 4, 2]} />
        <directionalLight intensity={0.4} position={[-4, 2, -3]} />

        <gridHelper args={[24, 24, "#d9dde5", "#e8ebf1"]} position={[0, -0.001, 0]} />

        <Suspense fallback={null}>
          <ProductModel
            modelPath={modelPath}
            productColor={productColor}
            rotationY={rotation}
            zoom={zoom}
          />
        </Suspense>

        <OrbitControls
          makeDefault
          enableRotate
          enablePan
          enableZoom
          target={[0, 0, 0]}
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
          }}
        >
          <Maximize2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}
