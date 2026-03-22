"use client"

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Download, Image, FileImage, Video } from "lucide-react"

const exportFormats = [
  { id: "png", name: "PNG", icon: <Image className="h-4 w-4" />, description: "Transparent background" },
  { id: "jpg", name: "JPG", icon: <FileImage className="h-4 w-4" />, description: "Compressed image" },
  { id: "webp", name: "WebP", icon: <FileImage className="h-4 w-4" />, description: "Modern web format" },
  { id: "mp4", name: "MP4", icon: <Video className="h-4 w-4" />, description: "360° rotation video" },
]

const resolutions = [
  { id: "1x", name: "1x", size: "1920 × 1080" },
  { id: "2x", name: "2x", size: "3840 × 2160" },
  { id: "4x", name: "4x", size: "7680 × 4320" },
]

export function ExportPanel() {
  return (
    <div className="h-fit max-h-[calc(100vh-2rem)] w-[320px] overflow-y-auto rounded-2xl border border-border bg-card/95 p-4 shadow-lg backdrop-blur">
      <h3 className="font-semibold text-foreground mb-4">Export</h3>

      {/* Format Selection */}
      <div className="mb-6">
        <Label className="text-sm text-muted-foreground mb-2 block">
          Format
        </Label>
        <div className="space-y-2">
          {exportFormats.map((format) => (
            <button
              key={format.id}
              className="w-full p-3 rounded-lg border border-border text-left hover:border-primary transition-colors flex items-center gap-3"
            >
              {format.icon}
              <div>
                <span className="text-sm font-medium">{format.name}</span>
                <p className="text-xs text-muted-foreground">{format.description}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Resolution */}
      <div className="mb-6">
        <Label className="text-sm text-muted-foreground mb-2 block">
          Resolution
        </Label>
        <div className="grid grid-cols-3 gap-2">
          {resolutions.map((res) => (
            <button
              key={res.id}
              className="p-3 rounded-lg border border-border text-center hover:border-primary transition-colors"
            >
              <span className="text-sm font-medium block">{res.name}</span>
              <span className="text-xs text-muted-foreground">{res.size}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Quality */}
      <div className="mb-6">
        <Label className="text-sm text-muted-foreground mb-2 block">
          Quality
        </Label>
        <input
          type="range"
          min="1"
          max="100"
          defaultValue="90"
          className="w-full accent-primary"
        />
        <div className="flex justify-between text-xs text-muted-foreground mt-1">
          <span>Low</span>
          <span>High</span>
        </div>
      </div>

      {/* Export Button */}
      <Button className="w-full" size="lg">
        <Download className="h-4 w-4 mr-2" />
        Export Mockup
      </Button>

      <p className="text-xs text-muted-foreground text-center mt-3">
        Free export with watermark
      </p>
    </div>
  )
}
