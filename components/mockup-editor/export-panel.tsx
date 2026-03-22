"use client"

import { useState } from "react"
import { Download, FileImage, Image, Video } from "lucide-react"
import { PanelShell } from "./panel-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"

const exportFormats = [
  { id: "png", name: "PNG", icon: <Image className="size-4" />, description: "Transparent background" },
  { id: "jpg", name: "JPG", icon: <FileImage className="size-4" />, description: "Compressed image" },
  { id: "webp", name: "WebP", icon: <FileImage className="size-4" />, description: "Modern web format" },
  { id: "mp4", name: "MP4", icon: <Video className="size-4" />, description: "360 degree rotation video" },
]

const resolutions = [
  { id: "1x", name: "1x", size: "1920 x 1080" },
  { id: "2x", name: "2x", size: "3840 x 2160" },
  { id: "4x", name: "4x", size: "7680 x 4320" },
]

export function ExportPanel() {
  const [format, setFormat] = useState("png")
  const [resolution, setResolution] = useState("2x")
  const [quality, setQuality] = useState([90])

  return (
    <PanelShell
      title="Export"
      description="Prepare a render preset before export."
      contentClassName="space-y-5"
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            Format
          </p>
          <Badge variant="secondary">{format.toUpperCase()}</Badge>
        </div>
        <div className="grid gap-2">
          {exportFormats.map((item) => (
            <Button
              key={item.id}
              type="button"
              variant={format === item.id ? "default" : "outline"}
              className="h-auto justify-start rounded-2xl px-4 py-3 text-left"
              onClick={() => setFormat(item.id)}
            >
              {item.icon}
              <div>
                <p className="text-sm font-medium">{item.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>
              </div>
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            Resolution
          </p>
          <Badge variant="outline">{resolution}</Badge>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {resolutions.map((item) => (
            <Button
              key={item.id}
              type="button"
              variant={resolution === item.id ? "default" : "outline"}
              className="h-auto flex-col rounded-2xl px-3 py-3"
              onClick={() => setResolution(item.id)}
            >
              <span className="text-sm font-medium">{item.name}</span>
              <span className="text-[11px] text-muted-foreground">{item.size}</span>
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            Quality
          </p>
          <Badge variant="outline">{quality[0]}%</Badge>
        </div>
        <Slider
          value={quality}
          min={1}
          max={100}
          step={1}
          onValueChange={setQuality}
        />
      </div>

      <Button type="button" className="w-full rounded-2xl" size="lg">
        <Download className="size-4" />
        Export mockup
      </Button>

      <p className="text-center text-xs text-muted-foreground">
        Free export is currently shown as a UI preset with watermark messaging.
      </p>
    </PanelShell>
  )
}
