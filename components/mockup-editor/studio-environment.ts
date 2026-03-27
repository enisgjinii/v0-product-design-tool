"use client"

import * as THREE from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"

export function createStudioEnvironment(renderer: THREE.WebGLRenderer) {
  const pmremGenerator = new THREE.PMREMGenerator(renderer)
  pmremGenerator.compileEquirectangularShader()

  const environmentScene = new RoomEnvironment()
  const renderTarget = pmremGenerator.fromScene(environmentScene, 0.05)

  environmentScene.traverse((child) => {
    const mesh = child as THREE.Mesh
    if (mesh.geometry && "dispose" in mesh.geometry) {
      mesh.geometry.dispose()
    }

    const material = mesh.material
    if (Array.isArray(material)) {
      material.forEach((entry) => entry.dispose())
    } else {
      material?.dispose()
    }
  })

  pmremGenerator.dispose()

  return {
    dispose() {
      renderTarget.texture.dispose()
      renderTarget.dispose()
    },
    texture: renderTarget.texture,
  }
}
