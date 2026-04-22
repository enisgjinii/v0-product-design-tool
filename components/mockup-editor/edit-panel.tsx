"use client"

import { useCallback, useState } from "react"
import { ImageIcon, Trash2, Type, X } from "lucide-react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import { type Layer } from "./editor-session"
import { type PrintSurfaceDimensions } from "./print-surface"
import { EDITOR_PANEL_FRAME_CLASS, EDITOR_PANEL_SCROLL_CLASS } from "./panel-shell"

interface EditPanelProps {
  layers: Layer[]
  onUpload: (file: File) => void
  onOpenUploadDesign: () => void
  onAddText: () => void
  onClearAll: () => void
  onDeleteLayer: (layerId: string) => void
  printSurfaceDimensions: PrintSurfaceDimensions
}

function getShortLayerName(name: string, maxChars = 10) {
  if (name.length <= maxChars) return name
  return `${name.slice(0, maxChars)}...`
}

export function EditPanel({
  layers,
  onUpload,
  onOpenUploadDesign,
  onAddText,
  onClearAll,
  onDeleteLayer,
  printSurfaceDimensions,
}: EditPanelProps) {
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
      const file = e.dataTransfer.files[0]
      if (file) {
        onUpload(file)
        onOpenUploadDesign()
      }
    },
    [onOpenUploadDesign, onUpload]
  )

  return (
    <div className={cn(EDITOR_PANEL_FRAME_CLASS, "min-w-0")}>
      <div className="flex items-center px-3 pb-2 pt-3">
        <h2 className="text-[1rem] font-semibold tracking-[-0.02em] text-slate-950">Design</h2>
      </div>

      <ScrollArea className={EDITOR_PANEL_SCROLL_CLASS}>
        <div className="min-w-0 space-y-3 px-3 pb-3">

          {/* Upload zone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
              "flex min-h-[11rem] w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed px-4 py-4 text-center transition sm:min-h-[12rem]",
              isDragging
                ? "border-slate-950 bg-slate-100/50"
                : "border-slate-300 bg-transparent hover:bg-slate-50/30"
            )}
          >
            <div className="mx-auto max-w-[13rem] space-y-1 text-center">
              <p className="text-sm font-medium text-slate-900">
                {isDragging ? "Drop image" : "Upload"}
              </p>
              <p className="text-[11px] leading-4 text-slate-400">{printSurfaceDimensions.textureWidth} × {printSurfaceDimensions.textureHeight}px</p>
            </div>
            <button
              type="button"
              onClick={onOpenUploadDesign}
              className="inline-flex min-h-9 w-full max-w-[10rem] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-950"
            >
              Open
            </button>
          </div>

          {/* Action buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onAddText}
              className="flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-medium text-slate-700 transition hover:bg-white"
            >
              <Type className="size-4 text-slate-500" />
              Add Text
            </button>
            <button
              type="button"
              onClick={onClearAll}
              className="flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-medium text-rose-600 transition hover:bg-rose-50"
            >
              <Trash2 className="size-4" />
              Clear All
            </button>
          </div>

          {/* Layers */}
          <section className="space-y-2 border-t border-slate-200 pt-3">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500">Layers</p>
            {layers.length === 0 ? (
              <div className="flex aspect-[2.5] w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-200 bg-slate-50">
                <ImageIcon className="size-5 text-slate-300" />
                <p className="text-[11px] text-slate-400">Empty</p>
              </div>
            ) : (
              <div className="min-w-0 space-y-2">
                {layers.map((layer) => (
                  <div
                    key={layer.id}
                    className="flex min-w-0 items-center gap-2.5 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2.5"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white">
                      {layer.type === "image" ? (
                        <ImageIcon className="size-4 text-slate-400" />
                      ) : (
                        <Type className="size-4 text-slate-400" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1 basis-0 overflow-hidden">
                      <p className="block w-full truncate whitespace-nowrap text-sm font-medium text-slate-800" title={layer.name}>
                        {getShortLayerName(layer.name)}
                      </p>
                      <p className="block w-full truncate whitespace-nowrap text-xs capitalize text-slate-400">
                        {layer.type} layer
                      </p>
                    </div>
                    {/* B2-07: Per-layer delete button — visible without opening the design panel */}
                    <button
                      type="button"
                      aria-label={`Remove ${layer.name}`}
                      onClick={() => onDeleteLayer(layer.id)}
                      className="ml-auto flex size-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </ScrollArea>
    </div>
  )
}
