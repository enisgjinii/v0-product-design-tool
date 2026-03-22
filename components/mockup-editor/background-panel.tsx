"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  ArrowRight,
  ArrowUp,
  ArrowUpLeft,
  ArrowUpRight,
  ChevronDown,
  ImagePlus,
  Plus,
  Trash2,
  X,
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

const SOLID_SWATCHES = [
  "#FFFFFF",
  "#F4F6F8",
  "#E5E7EB",
  "#D6DBE1",
  "#D8D4F6",
  "#EEE5DE",
  "#DDE4D4",
  "#F2DDE7",
] as const

const GRADIENT_PALETTE = [
  "#FFFFFF",
  "#F4F6FB",
  "#E7EDF7",
  "#D5DCE6",
  "#C6CBD1",
  "#F3ECE5",
  "#E9D2A8",
  "#F4C77F",
  "#E3B39A",
  "#D4B8B4",
  "#CBA9C8",
  "#BCA9F1",
  "#F0D4EA",
  "#D8D4F6",
  "#C6E7F2",
  "#8894D2",
  "#8F86A8",
  "#D9F0EC",
  "#CFE4F1",
  "#A8C8F2",
  "#9BC0F2",
  "#BFD7F1",
  "#DDE7F8",
  "#E7F0D2",
  "#C7E8A0",
  "#7EDBD7",
  "#58CDB6",
  "#F5F2D0",
  "#EAE86B",
  "#FFC54D",
  "#F5B6C4",
  "#F6CACB",
  "#F7B6B8",
] as const

const GRADIENT_SWATCHES = GRADIENT_PALETTE.flatMap((start, index) => {
  const offsets = [1, 6, 11]

  return offsets.map((offset) => {
    const end = GRADIENT_PALETTE[(index + offset) % GRADIENT_PALETTE.length]

    return {
      id: `${start}-${end}-${offset}`,
      start,
      end,
    }
  })
}).slice(0, 63)

const ANGLE_PRESETS = [
  { angle: 0, icon: ArrowUp, label: "0 degrees" },
  { angle: 45, icon: ArrowUpRight, label: "45 degrees" },
  { angle: 135, icon: ArrowUpLeft, label: "135 degrees" },
  { angle: 90, icon: ArrowRight, label: "90 degrees" },
] as const

interface BackgroundPanelProps {
  selectedBackground: string
  customBackgroundColor: string | null
  customGradientStart: string | null
  customGradientEnd: string | null
  customGradientAngle: number
  customGradientType: "linear" | "radial"
  backgroundImage: string | null
  backgroundImageFit: "cover" | "contain"
  onBackgroundChange: (bg: string) => void
  onCustomBackgroundColorChange: (color: string) => void
  onCustomGradientChange: (start: string, end: string) => void
  onCustomGradientAngleChange: (angle: number) => void
  onCustomGradientTypeChange: (gradientType: "linear" | "radial") => void
  onBackgroundImageChange: (image: string | null) => void
  onBackgroundImageFitChange: (fit: "cover" | "contain") => void
}

export function BackgroundPanel({
  selectedBackground,
  customBackgroundColor,
  customGradientStart,
  customGradientEnd,
  customGradientAngle,
  customGradientType,
  backgroundImage,
  backgroundImageFit,
  onCustomBackgroundColorChange,
  onCustomGradientChange,
  onCustomGradientAngleChange,
  onCustomGradientTypeChange,
  onBackgroundImageChange,
  onBackgroundImageFitChange,
}: BackgroundPanelProps) {
  const solidInputRef = useRef<HTMLInputElement>(null)
  const gradientStartInputRef = useRef<HTMLInputElement>(null)
  const gradientEndInputRef = useRef<HTMLInputElement>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const [activeTab, setActiveTab] = useState<"color" | "image">(
    backgroundImage ? "image" : "color"
  )

  useEffect(() => {
    if (backgroundImage) {
      setActiveTab("image")
    }
  }, [backgroundImage])

  const gradientStart = customGradientStart ?? "#22C55E"
  const gradientEnd = customGradientEnd ?? "#0F172A"
  const currentSolid = customBackgroundColor ?? "#FFFFFF"

  const previewGradient = useMemo(() => {
    if (customGradientType === "radial") {
      return `radial-gradient(circle at center, ${gradientStart} 0%, ${gradientEnd} 100%)`
    }

    return `linear-gradient(${customGradientAngle}deg, ${gradientStart} 0%, ${gradientEnd} 100%)`
  }, [customGradientAngle, customGradientType, gradientEnd, gradientStart])

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (loadEvent) => {
      const result = loadEvent.target?.result
      if (typeof result === "string") {
        onBackgroundImageChange(result)
      }
    }
    reader.readAsDataURL(file)
    event.target.value = ""
  }

  return (
    <div className="w-[calc(100vw-1.5rem)] max-w-[26rem] overflow-hidden rounded-[1.8rem] border border-slate-200 bg-white text-slate-900 shadow-[0_28px_60px_rgba(15,23,42,0.14)] sm:w-[min(20rem,calc(100vw-7rem))]">
      <input
        ref={solidInputRef}
        type="color"
        value={currentSolid}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => onCustomBackgroundColorChange(event.target.value.toUpperCase())}
      />
      <input
        ref={gradientStartInputRef}
        type="color"
        value={gradientStart}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => onCustomGradientChange(event.target.value.toUpperCase(), gradientEnd)}
      />
      <input
        ref={gradientEndInputRef}
        type="color"
        value={gradientEnd}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => onCustomGradientChange(gradientStart, event.target.value.toUpperCase())}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        onChange={handleImageUpload}
      />

      <div className="flex items-center justify-between px-4 pb-3 pt-4">
        <h2 className="text-[1.1rem] font-medium tracking-[-0.02em] text-slate-900">Background</h2>
        <span className="flex size-7 items-center justify-center rounded-full text-slate-500">
          <X className="size-4" />
        </span>
      </div>

      <div className="px-4 pb-4">
        <div className="grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-100 p-1">
          {(["color", "image"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={cn(
                "rounded-[0.7rem] px-3 py-2 text-sm font-medium capitalize text-slate-600 transition",
                activeTab === tab
                  ? "bg-[#18bdb6] text-white shadow-sm"
                  : "hover:bg-white"
              )}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <ScrollArea className="max-h-[calc(100vh-8.5rem)] pb-4 sm:max-h-[calc(100vh-5rem)]">
        <div className="space-y-5 px-4 pb-4">
          {activeTab === "color" ? (
            <>
              <section className="space-y-3">
                <p className="text-sm font-medium text-slate-700">Solid</p>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    className="flex size-7 items-center justify-center rounded-full bg-[conic-gradient(from_180deg_at_50%_50%,#ff5f6d_0deg,#ffc371_72deg,#60a5fa_160deg,#22c55e_245deg,#a855f7_310deg,#ff5f6d_360deg)] p-[1.5px]"
                    onClick={() => solidInputRef.current?.click()}
                    aria-label="Pick custom solid color"
                  >
                    <span className="flex size-full items-center justify-center rounded-full bg-white">
                      <Plus className="size-4 text-slate-700" />
                    </span>
                  </button>

                  {SOLID_SWATCHES.map((color) => {
                    const isSelected =
                      selectedBackground === "custom" &&
                      customBackgroundColor?.toUpperCase() === color.toUpperCase()

                    return (
                      <button
                        key={color}
                        type="button"
                        className={cn(
                          "size-7 rounded-full border border-slate-200 shadow-[0_0_0_1px_rgba(148,163,184,0.18)] transition hover:scale-105",
                          isSelected && "ring-2 ring-[#18bdb6] ring-offset-2 ring-offset-white"
                        )}
                        style={{ background: color }}
                        onClick={() => onCustomBackgroundColorChange(color)}
                        aria-label={`Set solid background ${color}`}
                      />
                    )
                  })}
                </div>
              </section>

              <section className="space-y-3 border-t border-slate-200 pt-4">
                <p className="text-sm font-medium text-slate-700">Gradient</p>
                <div className="grid grid-cols-9 gap-2.5">
                  {GRADIENT_SWATCHES.map((swatch) => {
                    const isSelected =
                      selectedBackground === "custom-gradient" &&
                      gradientStart.toUpperCase() === swatch.start.toUpperCase() &&
                      gradientEnd.toUpperCase() === swatch.end.toUpperCase()

                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        className={cn(
                          "size-7 rounded-full border border-slate-200 transition hover:scale-105",
                          isSelected && "ring-2 ring-[#18bdb6] ring-offset-2 ring-offset-white"
                        )}
                        style={{ background: `linear-gradient(135deg, ${swatch.start} 0%, ${swatch.end} 100%)` }}
                        onClick={() => onCustomGradientChange(swatch.start, swatch.end)}
                        aria-label="Select gradient"
                      />
                    )
                  })}
                </div>
              </section>

              <section className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-100 px-3 py-3 text-left"
                    onClick={() => gradientStartInputRef.current?.click()}
                  >
                    <span className="text-sm text-slate-600">Start</span>
                    <span
                      className="size-7 rounded-full border border-slate-200"
                      style={{ background: gradientStart }}
                    />
                  </button>

                  <button
                    type="button"
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-100 px-3 py-3 text-left"
                    onClick={() => gradientEndInputRef.current?.click()}
                  >
                    <span className="text-sm text-slate-600">End</span>
                    <span
                      className="size-7 rounded-full border border-slate-200"
                      style={{ background: gradientEnd }}
                    />
                  </button>
                </div>

                <Select
                  value={customGradientType}
                  onValueChange={(value) =>
                    onCustomGradientTypeChange(value === "radial" ? "radial" : "linear")
                  }
                >
                  <SelectTrigger className="h-11 w-full rounded-xl border-slate-200 bg-slate-100 px-3 text-sm text-slate-700 shadow-none focus-visible:ring-slate-200 [&_svg]:text-slate-500">
                    <SelectValue placeholder="Linear" />
                  </SelectTrigger>
                  <SelectContent className="border-slate-200 bg-white text-slate-900">
                    <SelectItem value="linear" className="focus:bg-slate-100 focus:text-slate-900">
                      Linear
                    </SelectItem>
                    <SelectItem value="radial" className="focus:bg-slate-100 focus:text-slate-900">
                      Radial
                    </SelectItem>
                  </SelectContent>
                </Select>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-2">
                  <div className="grid grid-cols-[1.2fr_repeat(4,1fr)] gap-2">
                    <div className="flex items-center rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700">
                      {customGradientAngle}°
                    </div>

                    {ANGLE_PRESETS.map(({ angle, icon: Icon, label }) => (
                      <button
                        key={angle}
                        type="button"
                        className={cn(
                          "flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50",
                          customGradientAngle === angle && "border-[#18bdb6] bg-[#e9fbfa] text-slate-900"
                        )}
                        onClick={() => onCustomGradientAngleChange(angle)}
                        aria-label={label}
                      >
                        <Icon className="size-4" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="h-20 rounded-2xl border border-white/10" style={{ background: previewGradient }} />
              </section>
            </>
          ) : (
            <section className="space-y-4">
              {backgroundImage ? (
                <>
                  <div className="relative overflow-hidden rounded-[1.35rem] border border-slate-200 bg-slate-100">
                    <div
                      className="aspect-[1.08] w-full bg-center bg-no-repeat"
                      style={{
                        backgroundImage: `url(${backgroundImage})`,
                        backgroundSize: backgroundImageFit,
                      }}
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-xl bg-white/90 text-slate-700 transition hover:bg-white"
                      onClick={() => onBackgroundImageChange(null)}
                      aria-label="Remove background image"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#18bdb6] bg-[#f0fffd] text-sm font-medium text-[#0f9f99] transition hover:bg-[#e7fbf9]"
                    onClick={() => imageInputRef.current?.click()}
                  >
                    <ImagePlus className="size-4" />
                    Replace background image
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="flex aspect-[1.08] w-full flex-col items-center justify-center gap-3 rounded-[1.35rem] border border-dashed border-[#18bdb6] bg-[#f0fffd] text-[#0f9f99] transition hover:bg-[#e7fbf9]"
                  onClick={() => imageInputRef.current?.click()}
                >
                  <ImagePlus className="size-7" />
                  <span className="text-base font-medium">Upload background image</span>
                </button>
              )}

              <Select
                value={backgroundImageFit}
                onValueChange={(value) =>
                  onBackgroundImageFitChange(value === "contain" ? "contain" : "cover")
                }
              >
                <SelectTrigger className="h-11 w-full rounded-xl border-slate-200 bg-slate-100 px-3 text-sm text-slate-700 shadow-none focus-visible:ring-slate-200 [&_svg]:hidden">
                  <SelectValue />
                  <ChevronDown className="size-4 text-slate-500" />
                </SelectTrigger>
                <SelectContent className="border-slate-200 bg-white text-slate-900">
                  <SelectItem value="contain" className="focus:bg-slate-100 focus:text-slate-900">
                    Fit
                  </SelectItem>
                  <SelectItem value="cover" className="focus:bg-slate-100 focus:text-slate-900">
                    Fill
                  </SelectItem>
                </SelectContent>
              </Select>
            </section>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
