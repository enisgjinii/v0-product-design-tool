"use client"

import { useState, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Upload, ImageIcon, Type, Trash2, Pencil } from "lucide-react"

interface Layer {
  id: string
  type: "image" | "text"
  name: string
  preview?: string
}

interface EditPanelProps {
  layers: Layer[]
  onUpload: (file: File) => void
  onAddText: () => void
  onClearAll: () => void
}

export function EditPanel({ layers, onUpload, onAddText, onClearAll }: EditPanelProps) {
  const [isDragging, setIsDragging] = useState(false)

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragging(false)
      const files = e.dataTransfer.files
      if (files.length > 0) {
        onUpload(files[0])
      }
    },
    [onUpload]
  )

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onUpload(e.target.files[0])
    }
  }

  return (
    <div className="h-fit max-h-[calc(100vh-2rem)] w-[320px] overflow-y-auto rounded-2xl border border-border bg-card/95 p-4 shadow-lg backdrop-blur">
      <h3 className="font-semibold text-foreground mb-4">Upload images</h3>
      
      {/* Upload Area */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-lg p-6 flex flex-col items-center justify-center transition-colors ${
          isDragging ? "border-primary bg-primary/5" : "border-border"
        }`}
      >
        <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center mb-4">
          <ImageIcon className="h-6 w-6 text-muted-foreground" />
        </div>
        
        <label htmlFor="file-upload" className="cursor-pointer">
          <Button className="mb-2">
            <Upload className="h-4 w-4 mr-2" />
            Upload
          </Button>
          <input
            id="file-upload"
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
        </label>
        
        <p className="text-xs text-muted-foreground">2048 x 302 px</p>
      </div>

      {/* Open Upload & Design Button */}
      <Button variant="outline" className="w-full mt-4 justify-start">
        <Pencil className="h-4 w-4 mr-2" />
        Open Upload & Design
      </Button>

      {/* Action Buttons */}
      <div className="flex gap-2 mt-4">
        <Button variant="outline" className="flex-1" onClick={onAddText}>
          <Type className="h-4 w-4 mr-2" />
          Add Text
        </Button>
        <Button
          variant="outline"
          className="flex-1 text-destructive hover:text-destructive"
          onClick={onClearAll}
        >
          <Trash2 className="h-4 w-4 mr-2" />
          Clear All
        </Button>
      </div>

      {/* Layers Section */}
      <div className="mt-6">
        <h4 className="text-sm font-medium text-muted-foreground mb-3">LAYERS</h4>
        {layers.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            No layers added yet
          </p>
        ) : (
          <div className="space-y-2">
            {layers.map((layer) => (
              <div
                key={layer.id}
                className="flex items-center gap-2 p-2 rounded-lg bg-muted"
              >
                {layer.type === "image" ? (
                  <ImageIcon className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <Type className="h-4 w-4 text-muted-foreground" />
                )}
                <span className="text-sm truncate flex-1">{layer.name}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
