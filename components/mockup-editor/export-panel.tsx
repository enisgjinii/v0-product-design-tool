"use client"

import { useState } from "react"
import { ChevronRight, Download, FileImage, Play, Video } from "lucide-react"
import { PanelShell } from "./panel-shell"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const imageFormats = [
  { id: "png-lossless", name: "PNG (Lossless)" },
  { id: "jpg-high", name: "JPG (High)" },
  { id: "webp", name: "WebP" },
]

const imageResolutions = [
  { id: "2k", name: "2K (2048px)" },
  { id: "4k", name: "4K (4096px)" },
  { id: "8k", name: "8K (8192px)" },
]

const animationFormats = ["WebM", "MP4", "GIF"]

const animations = [
  { id: "rotation", name: "360° Rotation", duration: "8s" },
  { id: "multi-axis", name: "Multi-Axis Spin", duration: "10s" },
  { id: "float", name: "Gentle Float", duration: "8s" },
  { id: "heartbeat", name: "Heartbeat Pulse", duration: "7s" },
  { id: "zoom", name: "Zoom In / Scale", duration: "7s" },
  { id: "drop", name: "Drop In", duration: "6s" },
]

export function ExportPanel() {
  const [imageFormat, setImageFormat] = useState(imageFormats[0].id)
  const [imageResolution, setImageResolution] = useState(imageResolutions[1].id)
  const [animationFormat, setAnimationFormat] = useState(animationFormats[0])

  return (
    <PanelShell
      title="Export"
      className="border-border/60 bg-card/96 shadow-lg"
      contentClassName="space-y-3"
    >
      <div className="rounded-lg border border-border/60 bg-background/70 p-3">
        <div className="mb-3 flex items-center gap-2 border-b border-border/60 pb-2.5">
          <FileImage className="size-4 text-muted-foreground" />
          <p className="text-base font-semibold text-foreground">Static Image</p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-2">
            <p className="text-[11px] font-medium text-muted-foreground">Format</p>
            <Select value={imageFormat} onValueChange={setImageFormat}>
              <SelectTrigger className="h-9 w-full rounded-lg border-border/70 bg-card px-2.5 text-xs shadow-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-lg border-border/70">
                {imageFormats.map((format) => (
                  <SelectItem key={format.id} value={format.id}>
                    {format.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-medium text-muted-foreground">Resolution</p>
            <Select value={imageResolution} onValueChange={setImageResolution}>
              <SelectTrigger className="h-9 w-full rounded-lg border-border/70 bg-card px-2.5 text-xs shadow-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-lg border-border/70">
                {imageResolutions.map((resolution) => (
                  <SelectItem key={resolution.id} value={resolution.id}>
                    {resolution.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button type="button" className="mt-3 h-9 w-full rounded-lg text-xs">
          <Download className="size-4" />
          Download Image
        </Button>
      </div>

      <div className="rounded-lg border border-border/60 bg-background/70 p-3">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Video className="size-4 text-muted-foreground" />
            <p className="text-base font-semibold text-foreground">Animations</p>
          </div>

          <Select value={animationFormat} onValueChange={setAnimationFormat}>
            <SelectTrigger className="h-9 w-[88px] rounded-lg border-border/70 bg-card px-2.5 text-xs shadow-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-lg border-border/70">
              {animationFormats.map((format) => (
                <SelectItem key={format} value={format}>
                  {format}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <ScrollArea className="h-[220px] pr-2">
          <div className="space-y-2">
            {animations.map((animation) => (
              <div
                key={animation.id}
                className="flex items-center gap-2.5 rounded-lg bg-card/75 px-2.5 py-2.5"
              >
                <button
                  type="button"
                  className="flex size-7 items-center justify-center rounded-full bg-background text-muted-foreground shadow-sm"
                >
                  <Play className="ml-0.5 size-3.5 fill-current" />
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-foreground">{animation.name}</p>
                  <p className="text-[10px] text-muted-foreground">{animation.duration}</p>
                </div>
                <Button type="button" variant="ghost" size="icon" className="size-8 rounded-lg text-muted-foreground">
                  <Download className="size-4" />
                </Button>
              </div>
            ))}
          </div>
        </ScrollArea>
      </div>

      <button type="button" className="flex w-full items-center gap-2.5 rounded-lg border border-border/60 bg-background/70 px-3 py-3 text-left transition hover:bg-muted/25">
        <span className="flex size-8 items-center justify-center rounded-lg bg-muted/35">
          <FileImage className="size-4 text-muted-foreground" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold text-foreground">Dieline Preview</span>
          <span className="block text-[10px] text-muted-foreground">View trim / bleed lines</span>
        </span>
        <ChevronRight className="size-4 text-muted-foreground" />
      </button>
    </PanelShell>
  )
}
