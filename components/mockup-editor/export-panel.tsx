"use client"

import { useEffect, useMemo, useState } from "react"
import {
  Download,
  FileImage,
  Loader2,
  Play,
  Square,
  Video,
} from "lucide-react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import type { MockupExportHandle } from "./mockup-canvas"
import { EDITOR_PANEL_FRAME_CLASS, EDITOR_PANEL_SCROLL_CLASS } from "./panel-shell"
import { PriceTable } from "./price-table"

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
  { id: "8k", label: "8K (8192px)", size: 8192 },
] as const

const VIDEO_RESOLUTIONS = [
  { id: "1080p", label: "1080p", width: 1080, height: 1080 },
  { id: "1440p", label: "1440p", width: 1440, height: 1440 },
  { id: "4k", label: "4K", width: 2160, height: 2160 },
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

type BackgroundCompositeOptions = {
  backgroundImage: string | null
  backgroundImageFit: "cover" | "contain"
  customBackgroundColor: string | null
  customGradientAngle: number
  customGradientEnd: string | null
  customGradientStart: string | null
  customGradientType: "linear" | "radial"
  selectedBackground: string
}

type VideoFormatOption = {
  format: (typeof VIDEO_FORMATS)[number]
  label: string
  mimeType: string | null
  supported: boolean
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
  opts: BackgroundCompositeOptions
): Promise<string> {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")!

  const backgroundImageElement = opts.backgroundImage ? await loadImage(opts.backgroundImage) : null
  drawCompositeBackground(ctx, width, height, opts, backgroundImageElement)

  // Draw 3D scene on top
  const sceneImg = await loadImage(sceneDataUrl)
  ctx.drawImage(sceneImg, 0, 0, width, height)

  const quality = finalMimeType === "image/jpeg" || finalMimeType === "image/webp" ? 1 : undefined
  return canvas.toDataURL(finalMimeType, quality)
}

function drawCompositeBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  opts: BackgroundCompositeOptions,
  backgroundImageElement: HTMLImageElement | null
) {
  const {
    backgroundImageFit,
    selectedBackground,
    customBackgroundColor,
    customGradientStart,
    customGradientEnd,
    customGradientAngle,
    customGradientType,
  } = opts

  ctx.clearRect(0, 0, width, height)

  // Draw background layer
  if (backgroundImageElement) {
    const img = backgroundImageElement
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
      ? ["video/mp4;codecs=hvc1", "video/mp4;codecs=avc1", "video/mp4"]
      : ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"]

  return candidates.find((t) => MediaRecorder.isTypeSupported(t)) ?? null
}

function getVideoExtension(mimeType: string): string {
  return mimeType.startsWith("video/mp4") ? "mp4" : "webm"
}

function getVideoBitrate(mimeType: string, width: number, height: number) {
  const pixels = width * height
  const baseRate = mimeType.startsWith("video/mp4") ? 18_000_000 : 14_000_000

  if (pixels >= 2160 * 2160) return Math.round(baseRate * 1.5)
  if (pixels >= 1440 * 1440) return Math.round(baseRate * 1.2)
  return baseRate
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
  selectedModelPath?: string
  selectedMaterial?: string
  productColor?: string | null
  labelFinishes?: string[]
  extraFinishes?: string[]
  stickerMaterials?: string[]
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
  selectedModelPath,
  selectedMaterial,
  productColor,
  labelFinishes = [],
  extraFinishes = [],
  stickerMaterials = [],
}: ExportPanelProps) {
  const [activeTab, setActiveTab] = useState<"image" | "animation">("image")
  const [imageFormat, setImageFormat] = useState<string>(IMAGE_FORMATS[0].id)
  const [imageResolution, setImageResolution] = useState<string>(IMAGE_RESOLUTIONS[2].id)
  const [videoFormat, setVideoFormat] = useState<string>(VIDEO_FORMATS[0])
  const [videoResolution, setVideoResolution] = useState<string>(VIDEO_RESOLUTIONS[2].id)
  const [quantity, setQuantity] = useState(100)
  const [exportingImage, setExportingImage] = useState(false)
  const [exportMessage, setExportMessage] = useState<string | null>(null)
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

  const videoFormatOptions = useMemo<VideoFormatOption[]>(
    () =>
      VIDEO_FORMATS.map((format) => {
        const mimeType = getBestVideoMimeType(format)
        return {
          format,
          label: mimeType ? format : `${format} (Unsupported)`,
          mimeType,
          supported: !!mimeType,
        }
      }),
    []
  )

  const finishSummary = useMemo(
    () => [
      ...labelFinishes,
      ...extraFinishes,
      ...stickerMaterials.map((item) => `${item} sticker`),
    ],
    [extraFinishes, labelFinishes, stickerMaterials]
  )

  const modelLabel = useMemo(() => {
    if (!selectedModelPath) return "No product selected"
    return selectedModelPath
      .split("/")
      .pop()
      ?.replace(/\.glb$/i, "")
      .replace(/\s+/g, " ")
      .trim() ?? "Selected product"
  }, [selectedModelPath])

  useEffect(() => {
    const currentOption = videoFormatOptions.find((option) => option.format === videoFormat)
    if (currentOption?.supported) return

    const supportedFallback = videoFormatOptions.find((option) => option.supported)
    if (supportedFallback) {
      setVideoFormat(supportedFallback.format)
    }
  }, [videoFormat, videoFormatOptions])

  const handleDownloadImage = async () => {
    const handle = exportRef.current
    if (!handle) return

    setExportMessage(null)
    const fmt = IMAGE_FORMATS.find((f) => f.id === imageFormat) ?? IMAGE_FORMATS[0]
    const res = IMAGE_RESOLUTIONS.find((r) => r.id === imageResolution) ?? IMAGE_RESOLUTIONS[2]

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
      setExportMessage("Image export failed. Please try again.")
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

    setExportMessage(null)

    const sceneCanvas = handle.getCanvas()
    if (!sceneCanvas) {
      setExportMessage("3D canvas is not ready yet.")
      return
    }

    const selectedVideoFormat =
      videoFormatOptions.find((option) => option.format === videoFormat) ?? null
    const mimeType = selectedVideoFormat?.mimeType ?? null
    if (!mimeType) {
      setExportMessage(`${videoFormat} export is not supported in this browser. Try WebM instead.`)
      return
    }

    const animation = ANIMATIONS.find((a) => a.id === animId)!
    const resolution =
      VIDEO_RESOLUTIONS.find((option) => option.id === videoResolution) ?? VIDEO_RESOLUTIONS[2]
    const compositionCanvas = document.createElement("canvas")
    compositionCanvas.width = resolution.width
    compositionCanvas.height = resolution.height
    const context = compositionCanvas.getContext("2d")
    if (!context) {
      setExportMessage("Unable to create the video export canvas.")
      return
    }

    let backgroundImageElement: HTMLImageElement | null = null
    if (backgroundProps.backgroundImage) {
      try {
        backgroundImageElement = await loadImage(backgroundProps.backgroundImage)
      } catch (error) {
        console.error("Unable to load background image for animation export.", error)
        setExportMessage("Background image could not be loaded for video export.")
        return
      }
    }

    // Stop preview if running
    if (previewingId) {
      handle.stopAnimation()
      setPreviewingId(null)
    }

    setRecordingId(animId)
    handle.setExportSize(resolution.width, resolution.height)
    handle.startAnimation(animId)
    drawCompositeBackground(
      context,
      compositionCanvas.width,
      compositionCanvas.height,
      backgroundProps,
      backgroundImageElement
    )
    context.drawImage(sceneCanvas, 0, 0, compositionCanvas.width, compositionCanvas.height)

    const stream = compositionCanvas.captureStream(60)
    const videoBitsPerSecond = getVideoBitrate(mimeType, resolution.width, resolution.height)

    let recorder: MediaRecorder
    try {
      recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond,
      })
    } catch (error) {
      console.error("Unable to start animation recorder.", error)
      stream.getTracks().forEach((track) => track.stop())
      handle.stopAnimation()
      handle.restoreExportSize()
      setRecordingId(null)
      setExportMessage(`${videoFormat} recording could not be started in this browser.`)
      return
    }
    const chunks: BlobPart[] = []
    let frameRequest = 0

    const renderCompositeFrame = () => {
      drawCompositeBackground(
        context,
        compositionCanvas.width,
        compositionCanvas.height,
        backgroundProps,
        backgroundImageElement
      )
      context.drawImage(sceneCanvas, 0, 0, compositionCanvas.width, compositionCanvas.height)
      frameRequest = requestAnimationFrame(renderCompositeFrame)
    }

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data)
    }

    recorder.onstop = () => {
      cancelAnimationFrame(frameRequest)
      stream.getTracks().forEach((track) => track.stop())
      handle.stopAnimation()
      handle.restoreExportSize()
      setRecordingId(null)

      const blob = new Blob(chunks, { type: mimeType })
      const ext = getVideoExtension(mimeType)
      triggerBlobDownload(blob, `mockup-${animId}.${ext}`)
    }

    recorder.onerror = (event) => {
      console.error("Animation recording failed.", event)
      cancelAnimationFrame(frameRequest)
      stream.getTracks().forEach((track) => track.stop())
      handle.stopAnimation()
      handle.restoreExportSize()
      setRecordingId(null)
      setExportMessage("Video export failed while recording. Please try again.")
    }

    renderCompositeFrame()
    recorder.start(100)
    setTimeout(() => {
      if (recorder.state === "recording") recorder.stop()
    }, animation.durationMs)
  }

  return (
    <div className={EDITOR_PANEL_FRAME_CLASS}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 pb-3 pt-4">
        <h2 className="text-[1.1rem] font-semibold tracking-[-0.02em] text-slate-950">Export</h2>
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
                activeTab === tab ? "bg-slate-950 text-white shadow-sm" : "hover:bg-white"
              )}
            >
              {tab === "image" ? "Image" : "Animation"}
            </button>
          ))}
        </div>
      </div>

      <ScrollArea className={EDITOR_PANEL_SCROLL_CLASS}>
        <div className="space-y-4 px-4 pb-4">
          {/* <section className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Order summary</p>
            <p className="mt-1 text-sm font-semibold text-slate-950">{modelLabel}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                <p className="text-[11px] uppercase tracking-[0.12em] text-slate-400">Material</p>
                <p className="mt-1 text-sm font-medium capitalize text-slate-900">{selectedMaterial || "Standard"}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                <p className="text-[11px] uppercase tracking-[0.12em] text-slate-400">Color</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{productColor || "Original model"}</p>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                <p className="text-[11px] uppercase tracking-[0.12em] text-slate-400">Label</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{labelFinishes.length}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                <p className="text-[11px] uppercase tracking-[0.12em] text-slate-400">Extra</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{extraFinishes.length}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                <p className="text-[11px] uppercase tracking-[0.12em] text-slate-400">Sticker</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{stickerMaterials.length}</p>
              </div>
            </div>
            <div className="mt-3 space-y-2">
              <label className="text-xs font-medium text-slate-600" htmlFor="export-quantity">
                Quantity
              </label>
              <Input
                id="export-quantity"
                type="number"
                min={1}
                step={1}
                value={quantity}
                onChange={(event) => {
                  const nextValue = Number.parseInt(event.target.value, 10)
                  setQuantity(Number.isFinite(nextValue) && nextValue > 0 ? nextValue : 1)
                }}
                className="h-11 rounded-xl border-slate-200 bg-white"
              />
            </div>
            {finishSummary.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {finishSummary.map((item) => (
                  <span
                    key={item}
                    className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600"
                  >
                    {item}
                  </span>
                ))}
              </div>
            ) : null}
          </section> */}

          {activeTab === "image" ? (
            <>
              {/* Format */}
              <section className="space-y-2">
                <div className="flex items-center gap-2">
                  <FileImage className="size-3.5 text-slate-400" />
                  <p className="text-sm font-medium text-slate-700">Format</p>
                </div>
                <Select value={imageFormat} onValueChange={setImageFormat}>
                  <SelectTrigger className="h-11 w-full rounded-xl border-slate-200 bg-slate-100 px-3 text-sm text-slate-700 shadow-none focus-visible:ring-slate-300 [&_svg]:text-slate-500">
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
                          ? "border-slate-950 bg-slate-100 text-slate-900"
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
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-950 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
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
                  <SelectTrigger className="h-9 w-[88px] rounded-xl border-slate-200 bg-slate-100 px-2.5 text-xs text-slate-700 shadow-none focus-visible:ring-slate-300 [&_svg]:text-slate-500">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="border-slate-200 bg-white text-slate-900">
                    {videoFormatOptions.map((option) => (
                      <SelectItem
                        key={option.format}
                        value={option.format}
                        disabled={!option.supported}
                        className="focus:bg-slate-100 focus:text-slate-900"
                      >
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </section>

              <section className="space-y-2 border-t border-slate-200 pt-3">
                <p className="text-sm font-medium text-slate-700">Video quality</p>
                <div className="grid grid-cols-3 gap-2">
                  {VIDEO_RESOLUTIONS.map((resolution) => (
                    <button
                      key={resolution.id}
                      type="button"
                      onClick={() => setVideoResolution(resolution.id)}
                      className={cn(
                        "rounded-xl border px-2 py-2.5 text-center text-xs font-medium transition",
                        videoResolution === resolution.id
                          ? "border-slate-950 bg-slate-100 text-slate-900"
                          : "border-slate-200 bg-slate-100 text-slate-600 hover:bg-white"
                      )}
                    >
                      {resolution.label}
                      <span className="mt-0.5 block text-[10px] font-normal text-slate-400">
                        {resolution.width}px
                      </span>
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-400">
                  Exports record at 60fps with a high bitrate for sharper motion and edges.
                </p>
              </section>

              {videoFormat === "MP4" && !videoFormatOptions.find((option) => option.format === "MP4")?.supported ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
                  MP4 export depends on browser support. If it is unavailable here, switch to WebM.
                </p>
              ) : null}

              {/* Animation list */}
              <section className="space-y-2 border-t border-slate-200 pt-3">
                {ANIMATIONS.map((anim) => {
                  const isRecording = recordingId === anim.id
                  const isPreviewing = previewingId === anim.id
                  const isBusy = !!recordingId && !isRecording

                  return (
                    <div
                      key={anim.id}
                      className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3"
                    >
                      {/* Preview/stop button */}
                      <button
                        type="button"
                        disabled={isBusy || isRecording}
                        onClick={() => handlePreviewAnimation(anim.id)}
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition",
                          "hover:border-slate-300 hover:bg-slate-50",
                          isPreviewing && "border-slate-950 bg-slate-100 text-slate-950",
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
                          "flex size-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition",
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

          {exportMessage ? (
            <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              {exportMessage}
            </p>
          ) : null}

          {/* Price Table */}
          <div className="border-t border-slate-200 pt-4">
            <PriceTable 
              selectedModel={selectedModelPath || ""}
              selectedMaterial={selectedMaterial || "standard"}
              selectedColor={productColor}
              quantity={quantity}
              labelFinishes={labelFinishes}
              extraFinishes={extraFinishes}
              stickerMaterials={stickerMaterials}
            />
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}
