"use client"

import { useEffect, useRef, useState } from "react"
import { EditorSidebar } from "./editor-sidebar"
import { EditPanel } from "./edit-panel"
import { ModelsPanel } from "./models-panel"
import { ColorPanel } from "./color-panel"
import { MaterialPanel } from "./material-panel"
import { BackgroundPanel } from "./background-panel"
import { ExportPanel } from "./export-panel"
import { MockupCanvas } from "./mockup-canvas"
import {
  type EditorSession,
  type Layer,
  getDefaultEditorSession,
  loadEditorSession,
  persistEditorSession,
} from "./editor-session"
import { Spinner } from "@/components/ui/spinner"

export function MockupEditor() {
  const [session, setSession] = useState<EditorSession>(getDefaultEditorSession)
  const [isSessionReady, setIsSessionReady] = useState(false)
  const hasLoggedStorageErrorRef = useRef(false)

  useEffect(() => {
    let isCancelled = false

    void loadEditorSession()
      .then((storedSession) => {
        if (isCancelled) return

        setSession(storedSession)
        setIsSessionReady(true)
      })
      .catch((error) => {
        if (isCancelled) return

        if (!hasLoggedStorageErrorRef.current) {
          hasLoggedStorageErrorRef.current = true
          console.warn("Unable to restore mockup editor session.", error)
        }

        setIsSessionReady(true)
      })

    return () => {
      isCancelled = true
    }
  }, [])

  useEffect(() => {
    if (!isSessionReady) return

    void persistEditorSession(session)
      .then(() => {
        hasLoggedStorageErrorRef.current = false
      })
      .catch((error) => {
        if (hasLoggedStorageErrorRef.current) return
        hasLoggedStorageErrorRef.current = true
        console.warn("Unable to persist mockup editor session.", error)
      })
  }, [isSessionReady, session])

  if (!isSessionReady) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <div className="flex items-center gap-3 rounded-full border border-border bg-card/95 px-4 py-2 text-sm text-muted-foreground shadow-sm backdrop-blur">
          <Spinner className="size-4" />
          Restoring your workspace
        </div>
      </div>
    )
  }

  const updateSession = (updater: (prev: EditorSession) => EditorSession) => {
    setSession((prev) => updater(prev))
  }

  const updateLayerSession = (nextLayer: Layer) => {
    updateSession((prev) => ({
      ...prev,
      layers: [...prev.layers, nextLayer],
    }))
  }

  const handleRotationChange = (rotation: number) => {
    updateSession((prev) => ({
      ...prev,
      rotation,
    }))
  }

  const handleZoomChange = (zoom: number) => {
    updateSession((prev) => ({
      ...prev,
      zoom,
    }))
  }

  const handleResetView = () => {
    updateSession((prev) => ({
      ...prev,
      rotation: 0,
      zoom: 1,
    }))
  }

  const {
    activeTab,
    layers,
    selectedModelPath,
    productColor,
    selectedMaterial,
    selectedBackground,
    labelImage,
    rotation,
    zoom,
  } = session

  const handleUpload = (file: File) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const result = e.target?.result as string
      const newLayer: Layer = {
        id: `layer-${Date.now()}`,
        type: "image",
        name: file.name,
        preview: result,
      }
      updateSession((prev) => ({
        ...prev,
        labelImage: result,
        layers: [...prev.layers, newLayer],
      }))
    }
    reader.readAsDataURL(file)
  }

  const handleAddText = () => {
    const newLayer: Layer = {
      id: `layer-${Date.now()}`,
      type: "text",
      name: "Text Layer",
    }
    updateLayerSession(newLayer)
  }

  const handleClearAll = () => {
    updateSession((prev) => ({
      ...prev,
      layers: [],
      labelImage: null,
    }))
  }

  const renderPanel = () => {
    switch (activeTab) {
      case "edit":
        return (
          <EditPanel
            layers={layers}
            onUpload={handleUpload}
            onAddText={handleAddText}
            onClearAll={handleClearAll}
          />
        )
      case "models":
        return (
          <ModelsPanel
            selectedModelPath={selectedModelPath}
            onSelectModel={(path) =>
              updateSession((prev) => ({
                ...prev,
                selectedModelPath: path,
                rotation: 0,
                zoom: 1,
              }))
            }
          />
        )
      case "color":
        return (
          <ColorPanel
            selectedColor={productColor}
            onColorChange={(color) =>
              updateSession((prev) => ({
                ...prev,
                productColor: color,
              }))
            }
          />
        )
      case "material":
        return (
          <MaterialPanel
            selectedMaterial={selectedMaterial}
            onMaterialChange={(material) =>
              updateSession((prev) => ({
                ...prev,
                selectedMaterial: material,
              }))
            }
          />
        )
      case "background":
        return (
          <BackgroundPanel
            selectedBackground={selectedBackground}
            onBackgroundChange={(background) =>
              updateSession((prev) => ({
                ...prev,
                selectedBackground: background,
              }))
            }
          />
        )
      case "export":
        return <ExportPanel />
      default:
        return (
          <EditPanel
            layers={layers}
            onUpload={handleUpload}
            onAddText={handleAddText}
            onClearAll={handleClearAll}
          />
        )
    }
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-background">
      <MockupCanvas
        labelImage={labelImage}
        modelPath={selectedModelPath}
        productColor={productColor}
        selectedMaterial={selectedMaterial}
        selectedBackground={selectedBackground}
        rotation={rotation}
        zoom={zoom}
        onRotationChange={handleRotationChange}
        onZoomChange={handleZoomChange}
        onResetView={handleResetView}
      />

      <div className="pointer-events-none absolute inset-y-0 left-4 z-20 flex items-center sm:left-6">
        <div className="pointer-events-auto flex items-center gap-3">
          <EditorSidebar
            activeTab={activeTab}
            onTabChange={(tab) =>
              updateSession((prev) => ({
                ...prev,
                activeTab: tab,
              }))
            }
          />
          {renderPanel()}
        </div>
      </div>
    </div>
  )
}
