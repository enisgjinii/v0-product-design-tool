"use client"

import { useCallback, useRef, useState } from "react"
import { ImagePlus, ImageIcon, Trash2, Type } from "lucide-react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import { type Layer } from "./editor-session"

interface EditPanelProps {
  layers: Layer[]
  onUpload: (file: File) => void
  onAddText: () => void
  onClearAll: () => void
}

export function EditPanel({ layers, onUpload, onAddText, onClearAll }: EditPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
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
      if (file) onUpload(file)
    },
    [onUpload]
  )

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      onUpload(file)
      e.target.value = ""
    }
  }

  return (
    <div className="w-[calc(100vw-1.5rem)] max-w-[26rem] overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-950 shadow-[0_18px_48px_rgba(15,23,42,0.12)] sm:w-[min(20rem,calc(100vw-7rem))]">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        onChange={handleFileChange}
      />

      <div className="flex items-center px-4 pb-3 pt-4">
        <h2 className="text-[1.1rem] font-semibold tracking-[-0.02em] text-slate-950">Design</h2>
      </div>

      <ScrollArea className="max-h-[calc(100vh-10rem)] sm:max-h-[calc(100vh-7rem)]">
        <div className="space-y-4 px-4 pb-4">

          {/* Upload zone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
              "flex aspect-[1.08] w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed transition",
              isDragging
                ? "border-slate-950 bg-slate-100"
                : "border-slate-300 bg-slate-50 hover:bg-slate-100"
            )}
          >
            <ImagePlus className="size-7 text-slate-700" />
            <div className="text-center">
              <p className="text-base font-medium text-slate-900">
                {isDragging ? "Drop to upload" : "Upload image"}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">PNG / JPG · 2048 × 302 px</p>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-950"
            >
              Choose file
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
              <div className="space-y-2">
                {layers.map((layer) => (
                  <div
                    key={layer.id}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white">
                      {layer.type === "image" ? (
                        <ImageIcon className="size-4 text-slate-400" />
                      ) : (
                        <Type className="size-4 text-slate-400" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">{layer.name}</p>
                      <p className="text-xs capitalize text-slate-400">{layer.type} layer</p>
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
