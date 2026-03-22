"use client"

import { useCallback, useState } from "react"
import { ImageIcon, Pencil, Trash2, Type, Upload } from "lucide-react"
import { PanelShell } from "./panel-shell"
import { type Layer } from "./editor-session"
import { Button } from "@/components/ui/button"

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
      title="Upload images"
      className="border-border/60 bg-card/96 shadow-lg"
      contentClassName="space-y-4"
    >
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`rounded-xl border border-dashed px-4 py-8 text-center transition-colors ${
          isDragging ? "border-primary bg-primary/5" : "border-border/70 bg-background/70"
        }`}
      >
        <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-full bg-muted/35">
          <ImageIcon className="size-6 text-muted-foreground" />
        </div>

        <Button asChild className="rounded-lg px-6">
          <label htmlFor="file-upload">
            <Upload className="size-4" />
            Upload
            <input
              id="file-upload"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
          </label>
        </Button>

        <p className="mt-4 text-[1.35rem] font-semibold tracking-[-0.02em] text-muted-foreground">
          2048 x 302 px
        </p>
      </div>

      <Button type="button" variant="outline" className="h-11 w-full justify-center rounded-lg border-border/70 shadow-none">
        <Pencil className="size-4" />
        Open Upload & Design
      </Button>

      <div className="grid grid-cols-2 gap-3">
        <Button type="button" variant="outline" className="h-11 rounded-lg border-border/70 shadow-none" onClick={onAddText}>
          <Type className="size-4" />
          Add Text
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-11 rounded-lg border-border/70 text-destructive shadow-none hover:text-destructive"
          onClick={onClearAll}
        >
          <Trash2 className="size-4" />
          Clear All
        </Button>
      </div>

      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Layers
        </p>

        {layers.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border/70 bg-background/70 px-4 py-8 text-center text-sm text-muted-foreground">
            No layers added yet
          </div>
        ) : (
          <div className="space-y-2">
            {layers.map((layer) => (
              <div
                key={layer.id}
                className="flex items-center gap-3 rounded-lg border border-border/60 bg-background/70 px-3 py-3"
              >
                <div className="flex size-10 items-center justify-center rounded-xl bg-muted/35">
                  {layer.type === "image" ? (
                    <ImageIcon className="size-4 text-muted-foreground" />
                  ) : (
                    <Type className="size-4 text-muted-foreground" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{layer.name}</p>
                  <p className="mt-0.5 text-xs capitalize text-muted-foreground">{layer.type} layer</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PanelShell>
  )
}
