"use client"

import { useState } from "react"
import { Sparkles, RefreshCw } from "lucide-react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import { EDITOR_PANEL_FRAME_CLASS, EDITOR_PANEL_SCROLL_CLASS } from "./panel-shell"

const styleChips = [
  "Minimalist",
  "Bold",
  "Luxury",
  "Playful",
  "Earthy",
  "Neon",
  "Pastel",
  "Monochrome",
]

const suggestions = [
  "A clean white label with gold foil lettering",
  "Dark forest green with botanical illustration",
  "Holographic rainbow gradient background",
  "Matte black with embossed logo",
]

type GenerateDesignResponse = {
  result?: {
    imageDataUrl: string
    mimeType: string
    model: string
  }
  error?: string
}

interface AiPanelProps {
  onApplyImage?: (imageDataUrl: string) => void
  onApplyBackgroundImage?: (imageDataUrl: string) => void
}

export function AiPanel({ onApplyImage, onApplyBackgroundImage }: AiPanelProps) {
  const [prompt, setPrompt] = useState("")
  const [selectedStyles, setSelectedStyles] = useState<Set<string>>(new Set())
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null)
  const [generatedWith, setGeneratedWith] = useState<string | null>(null)

  const toggleStyle = (style: string) => {
    setSelectedStyles((prev) => {
      const next = new Set(prev)
      if (next.has(style)) next.delete(style)
      else next.add(style)
      return next
    })
  }

  const handleGenerate = async () => {
    if (!prompt.trim() && selectedStyles.size === 0) return

    setIsGenerating(true)
    setError(null)

    try {
      const response = await fetch("/api/ai/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: prompt.trim(),
          styles: Array.from(selectedStyles),
        }),
      })

      const payload = (await response.json()) as GenerateDesignResponse

      if (!response.ok || !payload.result?.imageDataUrl) {
        throw new Error(payload.error || "AI generation failed.")
      }

      setGeneratedImageUrl(payload.result.imageDataUrl)
      setGeneratedWith(payload.result.model)
    } catch (requestError) {
      setGeneratedImageUrl(null)
      setGeneratedWith(null)
      setError(requestError instanceof Error ? requestError.message : "Unable to generate a design concept right now.")
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <div className={EDITOR_PANEL_FRAME_CLASS}>
      <div className="px-3 pb-2 pt-3">
        <div className="flex items-center gap-2">
          <span className="flex size-6 items-center justify-center rounded-lg bg-slate-100">
            <Sparkles className="size-4 text-slate-700" />
          </span>
          <h2 className="text-[1rem] font-semibold tracking-[-0.02em] text-slate-950">AI</h2>
        </div>
      </div>

      <ScrollArea className={EDITOR_PANEL_SCROLL_CLASS}>
        <div className="space-y-3 px-3 pb-3">

          {/* Prompt textarea */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 transition focus-within:border-slate-950 focus-within:bg-white">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value.slice(0, 280))}
              placeholder="Describe the label design you want…"
              rows={3}
              className="w-full resize-none bg-transparent px-3 pt-3 text-sm text-slate-700 outline-none placeholder:text-slate-400"
            />
            <div className="flex items-center justify-between px-3 pb-3">
              <span className="text-[10px] text-slate-400">{prompt.length}/280</span>
              {prompt.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPrompt("")}
                  className="text-[10px] font-medium text-slate-400 transition hover:text-slate-600"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Style chips */}
          <section className="space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">Style</p>
            <div className="flex flex-wrap gap-2">
              {styleChips.map((style) => {
                const isActive = selectedStyles.has(style)
                return (
                  <button
                    key={style}
                    type="button"
                    onClick={() => toggleStyle(style)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-[11px] font-medium transition",
                      isActive
                        ? "border-slate-950 bg-slate-950 text-white"
                        : "border-slate-200 bg-slate-100 text-slate-600 hover:bg-white"
                    )}
                  >
                    {style}
                  </button>
                )
              })}
            </div>
          </section>

          {/* Generate button */}
          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating || (!prompt.trim() && selectedStyles.size === 0)}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-slate-950 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(15,23,42,0.18)] transition hover:bg-slate-800 disabled:opacity-40"
          >
            {isGenerating ? (
              <>
                <RefreshCw className="size-4 animate-spin" />
                Generating…
              </>
            ) : (
              <>
                <Sparkles className="size-4" />
                Generate Image
              </>
            )}
          </button>

          {error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>
          ) : null}

          {generatedImageUrl ? (
            <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">Generated Label</p>
                {generatedWith ? (
                  <p className="mt-1 text-[10px] text-slate-500">Model: {generatedWith}</p>
                ) : null}
              </div>

              <img
                src={generatedImageUrl}
                alt="Generated AI label"
                className="w-full rounded-lg border border-slate-200 object-cover"
              />

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!generatedImageUrl || !onApplyImage) return
                    onApplyImage(generatedImageUrl)
                  }}
                  disabled={!onApplyImage}
                  className="flex h-9 w-full items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Use as Label
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!generatedImageUrl || !onApplyBackgroundImage) return
                    onApplyBackgroundImage(generatedImageUrl)
                  }}
                  disabled={!onApplyBackgroundImage}
                  className="flex h-9 w-full items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Use as Background
                </button>
              </div>
            </section>
          ) : null}

          <section className="space-y-2 border-t border-slate-200 pt-4">
            <p className="text-xs font-medium text-slate-500">Try a suggestion</p>
            <div className="space-y-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setPrompt(s)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-xs text-slate-600 transition hover:border-slate-300 hover:bg-white hover:text-slate-800"
                >
                  {s}
                </button>
              ))}
            </div>
          </section>

        </div>
      </ScrollArea>
    </div>
  )
}
