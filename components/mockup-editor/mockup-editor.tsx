"use client"

import { useState } from "react"
import { EditorSidebar } from "./editor-sidebar"
import { EditPanel } from "./edit-panel"
import { ModelsPanel } from "./models-panel"
import { ColorPanel } from "./color-panel"
import { MaterialPanel } from "./material-panel"
import { BackgroundPanel } from "./background-panel"
import { ExportPanel } from "./export-panel"
import { MockupCanvas } from "./mockup-canvas"
import { MODEL_OPTIONS } from "./models-catalog"

interface Layer {
  id: string
  type: "image" | "text"
  name: string
  preview?: string
}

export function MockupEditor() {
  const [activeTab, setActiveTab] = useState("edit")
  const [layers, setLayers] = useState<Layer[]>([])
  const [selectedModelPath, setSelectedModelPath] = useState(MODEL_OPTIONS[0].path)
  const [productColor, setProductColor] = useState("#9FE2E0")
  const [selectedMaterial, setSelectedMaterial] = useState("plastic")
  const [selectedBackground, setSelectedBackground] = useState("studio")
  const [labelImage, setLabelImage] = useState<string | null>(null)

  const handleUpload = (file: File) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const result = e.target?.result as string
      setLabelImage(result)
      const newLayer: Layer = {
        id: `layer-${Date.now()}`,
        type: "image",
        name: file.name,
        preview: result,
      }
      setLayers((prev) => [...prev, newLayer])
    }
    reader.readAsDataURL(file)
  }

  const handleAddText = () => {
    const newLayer: Layer = {
      id: `layer-${Date.now()}`,
      type: "text",
      name: "Text Layer",
    }
    setLayers((prev) => [...prev, newLayer])
  }

  const handleClearAll = () => {
    setLayers([])
    setLabelImage(null)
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
            onSelectModel={setSelectedModelPath}
          />
        )
      case "color":
        return (
          <ColorPanel
            selectedColor={productColor}
            onColorChange={setProductColor}
          />
        )
      case "material":
        return (
          <MaterialPanel
            selectedMaterial={selectedMaterial}
            onMaterialChange={setSelectedMaterial}
          />
        )
      case "background":
        return (
          <BackgroundPanel
            selectedBackground={selectedBackground}
            onBackgroundChange={setSelectedBackground}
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
        productColor={productColor}
        labelImage={labelImage}
        modelPath={selectedModelPath}
      />

      <div className="pointer-events-none absolute inset-y-0 left-0 z-20 flex items-center gap-2 p-4">
        <div className="pointer-events-auto">
          <EditorSidebar activeTab={activeTab} onTabChange={setActiveTab} />
        </div>
        <div className="pointer-events-auto">{renderPanel()}</div>
      </div>
    </div>
  )
}
