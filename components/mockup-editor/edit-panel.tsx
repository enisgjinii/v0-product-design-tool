"use client"

import { useCallback, useState } from "react"
import { ImageIcon, Trash2, Type } from "lucide-react"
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
      <div className="flex items-center px-4 pb-3 pt-4">
        <h2 className="text-[1.1rem] font-semibold tracking-[-0.02em] text-slate-950">Design</h2>
      </div>

      <ScrollArea className={EDITOR_PANEL_SCROLL_CLASS}>
        <div className="min-w-0 space-y-4 px-4 pb-4">

          {/* Upload zone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
              "flex min-h-[16rem] w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-xl border border-dashed px-4 py-6 text-center transition sm:min-h-[17rem]",
              isDragging
                ? "border-slate-950 bg-slate-100/50"
                : "border-slate-300 bg-transparent hover:bg-slate-50/30"
            )}
          >
            <div className="mx-auto max-w-[13rem] space-y-1 text-center">
              <p className="text-base font-medium text-slate-900">
                {isDragging ? "Drop to upload" : "Upload & design"}
              </p>
              <p className="text-xs leading-5 text-slate-400">PNG / JPG · {printSurfaceDimensions.textureWidth} × {printSurfaceDimensions.textureHeight} px</p>
            </div>
            <button
              type="button"
              onClick={onOpenUploadDesign}
              className="inline-flex min-h-10 w-full max-w-[11rem] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-950"
            >
              Open studio
            </button>
          </div>

          {/* Action buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onAddText}
              className="flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-medium text-slate-700 transition hover:bg-white"
            >
              <Type className="size-4 text-slate-500" />
              Add Text
            </button>
            <button
              type="button"
              onClick={onClearAll}
              className="flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-medium text-rose-600 transition hover:bg-rose-50"
            >
              <Trash2 className="size-4" />
              Clear All
            </button>
          </div>

          {/* Layers */}
          <section className="space-y-3 border-t border-slate-200 pt-4">
            <p className="text-sm font-medium text-slate-700">Layers</p>
            {layers.length === 0 ? (
              <div className="flex aspect-[2.5] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50">
                <ImageIcon className="size-5 text-slate-300" />
                <p className="text-xs text-slate-400">No layers yet</p>
              </div>
            ) : (
              <div className="min-w-0 space-y-2">
                {layers.map((layer) => (
                  <div
                    key={layer.id}
                    className="flex min-w-0 items-center gap-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 px-3 py-3"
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
