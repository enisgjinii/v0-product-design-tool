"use client"

import { useCallback, useState } from "react"
import { ImageIcon, Pencil, Trash2, Type, Upload } from "lucide-react"
import { PanelShell } from "./panel-shell"
import { type Layer } from "./editor-session"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"

interface EditPanelProps {
  layers: Layer[]
  onUpload: (file: File) => void
  onAddText: () => void
  onClearAll: () => void
}

export function EditPanel({ layers, onUpload, onAddText, onClearAll }: EditPanelProps) {
  const [isDragging, setIsDragging] = useState(false)

  const handleDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((event: React.DragEvent) => {
    event.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault()
      setIsDragging(false)

      const files = event.dataTransfer.files
      if (files.length > 0) {
        onUpload(files[0])
      }
    },
    [onUpload]
  )

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      onUpload(event.target.files[0])
      event.target.value = ""
    }
  }

  return (
    <PanelShell
      title="Edit"
      description="Upload artwork, add text, and manage layers."
      contentClassName="space-y-4"
    >
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`rounded-[1.5rem] border border-dashed px-4 py-6 text-center transition-colors ${
          isDragging ? "border-primary bg-primary/5" : "border-border/70 bg-muted/30"
        }`}
      >
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-background shadow-sm">
          <ImageIcon className="size-5 text-muted-foreground" />
        </div>
        <p className="text-sm font-medium text-foreground">Drop your label art here</p>
        <p className="mt-1 text-xs text-muted-foreground">PNG, JPG, or SVG up to your browser limit</p>

        <Button asChild className="mt-4 rounded-full">
          <label htmlFor="file-upload">
            <Upload className="size-4" />
            Upload artwork
            <input
              id="file-upload"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
          </label>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="rounded-2xl" onClick={onAddText}>
          <Type className="size-4" />
          Add text
        </Button>
        <Button
          type="button"
          variant="outline"
          className="rounded-2xl text-destructive hover:text-destructive"
          onClick={onClearAll}
        >
          <Trash2 className="size-4" />
          Clear
        </Button>
      </div>

      <Button type="button" variant="secondary" className="w-full rounded-2xl justify-start">
        <Pencil className="size-4" />
        Open upload and design
      </Button>

      <Separator />

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            Layers
          </p>
          <Badge variant="outline">{layers.length}</Badge>
        </div>

        {layers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
            No layers yet. Upload artwork or add a text layer to get started.
          </div>
        ) : (
          <div className="space-y-2">
            {layers.map((layer) => (
              <div
                key={layer.id}
                className="flex items-center gap-3 rounded-2xl border border-border/70 bg-muted/35 px-3 py-3"
              >
                <div className="flex size-9 items-center justify-center rounded-xl bg-background shadow-sm">
                  {layer.type === "image" ? (
                    <ImageIcon className="size-4 text-muted-foreground" />
                  ) : (
                    <Type className="size-4 text-muted-foreground" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{layer.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground capitalize">{layer.type} layer</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PanelShell>
  )
}
