"use client"

import { useState } from "react"
import {
  Download,
  FileImage,
  Loader2,
  Play,
  Square,
  Video,
} from "lucide-react"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import type { MockupExportHandle } from "./mockup-canvas"

// ─── data ──────────────────────────────────────────────────────────────────

const IMAGE_FORMATS = [
  { id: "png", label: "PNG (Lossless)", mime: "image/png", ext: "png" },
  { id: "jpg", label: "JPG (High)", mime: "image/jpeg", ext: "jpg" },
  { id: "webp", label: "WebP", mime: "image/webp", ext: "webp" },
] as const

const IMAGE_RESOLUTIONS = [
  { id: "1k", label: "1K (1024px)", size: 1024 },
  { id: "2k", label: "2K (2048px)", size: 2048 },
  { id: "4k", label: "4K (4096px)", size: 4096 },
] as const

const VIDEO_FORMATS = ["WebM", "MP4"] as const

const ANIMATIONS = [
  { id: "rotation", name: "360° Rotation", duration: "8s", durationMs: 8000 },
  { id: "multi-axis", name: "Multi-Axis Spin", duration: "10s", durationMs: 10000 },
  { id: "float", name: "Gentle Float", duration: "8s", durationMs: 8000 },
  { id: "heartbeat", name: "Heartbeat Pulse", duration: "7s", durationMs: 7000 },
  { id: "zoom", name: "Zoom In / Scale", duration: "7s", durationMs: 7000 },
  { id: "drop", name: "Drop In", duration: "6s", durationMs: 6000 },
] as const

const PRESET_BG_COLORS: Record<string, string> = {
  studio: "#f6f7fb",
  dark: "#111827",
  "gradient-blue": "#6b7af8",
  "gradient-sunset": "#ef7c8e",
  "gradient-mint": "#c6ebe6",
  wood: "#8b5a3c",
  marble: "#eceef4",
  concrete: "#a1abb3",
}

// ─── helpers ───────────────────────────────────────────────────────────────

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

function getSolidBgColor(
  selectedBackground: string,
  customBackgroundColor: string | null
): string {
  if (selectedBackground === "custom" && customBackgroundColor) return customBackgroundColor
  return PRESET_BG_COLORS[selectedBackground] ?? "#f6f7fb"
}

function getVideoBgColor(props: {
  selectedBackground: string
  customBackgroundColor: string | null
  customGradientStart: string | null
  customGradientEnd: string | null
}): string {
  if (
    props.selectedBackground === "custom-gradient" &&
    props.customGradientStart &&
    props.customGradientEnd
  ) {
    // average of gradient start/end
    const p = (h: string, s: number) => parseInt(h.slice(s, s + 2), 16)
    const r = Math.round((p(props.customGradientStart, 1) + p(props.customGradientEnd, 1)) / 2)
    const g = Math.round((p(props.customGradientStart, 3) + p(props.customGradientEnd, 3)) / 2)
    const b = Math.round((p(props.customGradientStart, 5) + p(props.customGradientEnd, 5)) / 2)
    return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`
  }
  return getSolidBgColor(props.selectedBackground, props.customBackgroundColor)
}

async function compositeWithBackground(
  sceneDataUrl: string,
  width: number,
  height: number,
  finalMimeType: string,
  opts: {
    selectedBackground: string
    customBackgroundColor: string | null
    customGradientStart: string | null
    customGradientEnd: string | null
    customGradientAngle: number
    customGradientType: "linear" | "radial"
    backgroundImage: string | null
    backgroundImageFit: "cover" | "contain"
  }
): Promise<string> {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")!

  const {
    backgroundImage,
    backgroundImageFit,
    selectedBackground,
    customBackgroundColor,
    customGradientStart,
    customGradientEnd,
    customGradientAngle,
    customGradientType,
  } = opts

  // Draw background layer
  if (backgroundImage) {
    const img = await loadImage(backgroundImage)
    const scale =
      backgroundImageFit === "cover"
        ? Math.max(width / img.width, height / img.height)
        : Math.min(width / img.width, height / img.height)
    const w = img.width * scale
    const h = img.height * scale
    ctx.drawImage(img, (width - w) / 2, (height - h) / 2, w, h)
  } else if (
    selectedBackground === "custom-gradient" &&
    customGradientStart &&
    customGradientEnd
  ) {
    let gradient: CanvasGradient
    if (customGradientType === "radial") {
      const radius = Math.hypot(width / 2, height / 2)
      gradient = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, radius)
    } else {
      const angleRad = (customGradientAngle * Math.PI) / 180
      const dx = Math.sin(angleRad)
      const dy = -Math.cos(angleRad)
      const len = Math.abs(dy) * height + Math.abs(dx) * width
      gradient = ctx.createLinearGradient(
        width / 2 - (dx * len) / 2,
        height / 2 - (dy * len) / 2,
        width / 2 + (dx * len) / 2,
        height / 2 + (dy * len) / 2
      )
    }
    gradient.addColorStop(0, customGradientStart)
    gradient.addColorStop(1, customGradientEnd)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)
  } else {
    ctx.fillStyle = getSolidBgColor(selectedBackground, customBackgroundColor)
    ctx.fillRect(0, 0, width, height)
  }

  // Draw 3D scene on top
  const sceneImg = await loadImage(sceneDataUrl)
  ctx.drawImage(sceneImg, 0, 0, width, height)

  const quality = finalMimeType === "image/jpeg" ? 0.95 : undefined
  return canvas.toDataURL(finalMimeType, quality)
}

function triggerDownload(dataUrl: string, filename: string) {
  const a = document.createElement("a")
  a.href = dataUrl
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function getBestVideoMimeType(format: string): string | null {
  const candidates =
    format === "MP4"
      ? ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"]
      : ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"]

  return candidates.find((t) => MediaRecorder.isTypeSupported(t)) ?? null
}

function getVideoExtension(mimeType: string): string {
  return mimeType.startsWith("video/mp4") ? "mp4" : "webm"
}

// ─── types ─────────────────────────────────────────────────────────────────

interface ExportPanelProps {
  exportRef: { current: MockupExportHandle | null }
  selectedBackground: string
  customBackgroundColor: string | null
  customGradientStart: string | null
  customGradientEnd: string | null
  customGradientAngle: number
  customGradientType: "linear" | "radial"
  backgroundImage: string | null
  backgroundImageFit: "cover" | "contain"
}

// ─── component ─────────────────────────────────────────────────────────────

export function ExportPanel({
  exportRef,
  selectedBackground,
  customBackgroundColor,
  customGradientStart,
  customGradientEnd,
  customGradientAngle,
  customGradientType,
  backgroundImage,
  backgroundImageFit,
}: ExportPanelProps) {
  const [activeTab, setActiveTab] = useState<"image" | "animation">("image")
  const [imageFormat, setImageFormat] = useState<string>(IMAGE_FORMATS[0].id)
  const [imageResolution, setImageResolution] = useState<string>(IMAGE_RESOLUTIONS[1].id)
  const [videoFormat, setVideoFormat] = useState<string>(VIDEO_FORMATS[0])
  const [exportingImage, setExportingImage] = useState(false)
  const [recordingId, setRecordingId] = useState<string | null>(null)
  const [previewingId, setPreviewingId] = useState<string | null>(null)

  const backgroundProps = {
    selectedBackground,
    customBackgroundColor,
    customGradientStart,
    customGradientEnd,
    customGradientAngle,
    customGradientType,
    backgroundImage,
    backgroundImageFit,
  }

  const handleDownloadImage = async () => {
    const handle = exportRef.current
    if (!handle) return

    const fmt = IMAGE_FORMATS.find((f) => f.id === imageFormat) ?? IMAGE_FORMATS[0]
    const res = IMAGE_RESOLUTIONS.find((r) => r.id === imageResolution) ?? IMAGE_RESOLUTIONS[1]

    setExportingImage(true)
    try {
      // Capture 3D scene as PNG (preserves transparency for compositing)
      const sceneDataUrl = await handle.captureScene(res.size, res.size, "image/png")
      const finalDataUrl = await compositeWithBackground(
        sceneDataUrl,
        res.size,
        res.size,
        fmt.mime,
        backgroundProps
      )
      triggerDownload(finalDataUrl, `mockup.${fmt.ext}`)
    } catch (err) {
      console.error("Export failed:", err)
    } finally {
      setExportingImage(false)
    }
  }

  const handlePreviewAnimation = (animId: string) => {
    const handle = exportRef.current
    if (!handle) return

    if (previewingId === animId) {
      handle.stopAnimation()
      setPreviewingId(null)
      return
    }

    if (recordingId) return // don't preview while recording

    handle.startAnimation(animId)
    setPreviewingId(animId)
  }

  const handleDownloadAnimation = async (animId: string) => {
    const handle = exportRef.current
    if (!handle || recordingId) return

    const canvas = handle.getCanvas()
    if (!canvas) return

    const mimeType = getBestVideoMimeType(videoFormat)
    if (!mimeType) {
      console.error(`${videoFormat} recording not supported in this browser`)
      return
    }

    const animation = ANIMATIONS.find((a) => a.id === animId)!

    // Stop preview if running
    if (previewingId) {
      handle.stopAnimation()
      setPreviewingId(null)
    }

    setRecordingId(animId)

    // Set opaque background for clean recording
    const bgColor = getVideoBgColor(backgroundProps)
    handle.setOpaqueBackground(bgColor)
    handle.startAnimation(animId)

    const stream = canvas.captureStream(30)
    const recorder = new MediaRecorder(stream, { mimeType })
    const chunks: BlobPart[] = []

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data)
    }

    recorder.onstop = () => {
      handle.stopAnimation()
      handle.restoreBackground()
      setRecordingId(null)

      const blob = new Blob(chunks, { type: mimeType })
      const ext = getVideoExtension(mimeType)
      triggerBlobDownload(blob, `mockup-${animId}.${ext}`)
    }

    recorder.start(100)
    setTimeout(() => {
      if (recorder.state === "recording") recorder.stop()
    }, animation.durationMs)
  }

  return (
    <div className="w-[calc(100vw-1.5rem)] max-w-[26rem] overflow-hidden rounded-[1.8rem] border border-slate-200 bg-white text-slate-900 shadow-[0_28px_60px_rgba(15,23,42,0.14)] sm:w-[min(20rem,calc(100vw-7rem))]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pb-3 pt-4">
        <h2 className="text-[1.1rem] font-medium tracking-[-0.02em] text-slate-900">Export</h2>
      </div>

      {/* Tab switcher */}
      <div className="px-4 pb-4">
        <div className="grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-100 p-1">
          {(["image", "animation"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={cn(
                "rounded-[0.7rem] px-3 py-2 text-sm font-medium capitalize text-slate-600 transition",
                activeTab === tab ? "bg-[#18bdb6] text-white shadow-sm" : "hover:bg-white"
              )}
            >
              {tab === "image" ? "Image" : "Animation"}
            </button>
          ))}
        </div>
      </div>

      <ScrollArea className="max-h-[calc(100vh-8.5rem)] pb-4 sm:max-h-[calc(100vh-5rem)]">
        <div className="space-y-4 px-4 pb-4">
          {activeTab === "image" ? (
            <>
              {/* Format */}
              <section className="space-y-2">
                <div className="flex items-center gap-2">
                  <FileImage className="size-3.5 text-slate-400" />
                  <p className="text-sm font-medium text-slate-700">Format</p>
                </div>
                <Select value={imageFormat} onValueChange={setImageFormat}>
                  <SelectTrigger className="h-11 w-full rounded-xl border-slate-200 bg-slate-100 px-3 text-sm text-slate-700 shadow-none focus-visible:ring-slate-200 [&_svg]:text-slate-500">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="border-slate-200 bg-white text-slate-900">
                    {IMAGE_FORMATS.map((f) => (
                      <SelectItem key={f.id} value={f.id} className="focus:bg-slate-100 focus:text-slate-900">
                        {f.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </section>

              {/* Resolution */}
              <section className="space-y-2 border-t border-slate-200 pt-4">
                <p className="text-sm font-medium text-slate-700">Resolution</p>
                <div className="grid grid-cols-3 gap-2">
                  {IMAGE_RESOLUTIONS.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setImageResolution(r.id)}
                      className={cn(
                        "rounded-xl border px-2 py-2.5 text-center text-xs font-medium transition",
                        imageResolution === r.id
                          ? "border-[#18bdb6] bg-[#e9fbfa] text-slate-800"
                          : "border-slate-200 bg-slate-100 text-slate-600 hover:bg-white"
                      )}
                    >
                      {r.label.split(" ")[0]}
                      <span className="mt-0.5 block text-[10px] font-normal text-slate-400">
                        {r.label.split(" ")[1]}
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              {/* Download button */}
              <button
                type="button"
                disabled={exportingImage}
                onClick={handleDownloadImage}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#18bdb6] text-sm font-medium text-white transition hover:bg-[#15a8a2] disabled:opacity-60"
              >
                {exportingImage ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Exporting…
                  </>
                ) : (
                  <>
                    <Download className="size-4" />
                    Download Image
                  </>
                )}
              </button>
            </>
          ) : (
            <>
              {/* Video format selector */}
              <section className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Video className="size-3.5 text-slate-400" />
                  <p className="text-sm font-medium text-slate-700">Video format</p>
                </div>
                <Select value={videoFormat} onValueChange={setVideoFormat}>
                  <SelectTrigger className="h-9 w-[88px] rounded-xl border-slate-200 bg-slate-100 px-2.5 text-xs text-slate-700 shadow-none focus-visible:ring-slate-200 [&_svg]:text-slate-500">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="border-slate-200 bg-white text-slate-900">
                    {VIDEO_FORMATS.map((f) => (
                      <SelectItem key={f} value={f} className="focus:bg-slate-100 focus:text-slate-900">
                        {f}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </section>

              {/* Animation list */}
              <section className="space-y-2 border-t border-slate-200 pt-3">
                {ANIMATIONS.map((anim) => {
                  const isRecording = recordingId === anim.id
                  const isPreviewing = previewingId === anim.id
                  const isBusy = !!recordingId && !isRecording

                  return (
                    <div
                      key={anim.id}
                      className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3"
                    >
                      {/* Preview/stop button */}
                      <button
                        type="button"
                        disabled={isBusy || isRecording}
                        onClick={() => handlePreviewAnimation(anim.id)}
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition",
                          "hover:border-slate-300 hover:bg-slate-50",
                          isPreviewing && "border-[#18bdb6] bg-[#e9fbfa] text-[#0f9f99]",
                          (isBusy || isRecording) && "opacity-40"
                        )}
                        aria-label={isPreviewing ? "Stop preview" : "Preview animation"}
                      >
                        {isPreviewing ? (
                          <Square className="size-3.5 fill-current" />
                        ) : (
                          <Play className="ml-0.5 size-3.5 fill-current" />
                        )}
                      </button>

                      {/* Name & duration */}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-800">{anim.name}</p>
                        <p className="text-xs text-slate-400">{anim.duration}</p>
                      </div>

                      {/* Download / recording indicator */}
                      <button
                        type="button"
                        disabled={isBusy || isRecording}
                        onClick={() => handleDownloadAnimation(anim.id)}
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition",
                          "hover:border-slate-300 hover:bg-slate-50",
                          isRecording && "border-[#ef4444] bg-[#fef2f2] text-[#ef4444]",
                          isBusy && "opacity-40"
                        )}
                        aria-label={isRecording ? "Recording…" : "Download animation"}
                      >
                        {isRecording ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Download className="size-4" />
                        )}
                      </button>
                    </div>
                  )
                })}
              </section>

              <p className="text-center text-[11px] text-slate-400">
                Click ▶ to preview in canvas · Click ↓ to record and download
              </p>
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
