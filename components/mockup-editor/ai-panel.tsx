"use client"

import { useState } from "react"
import { Sparkles, RefreshCw } from "lucide-react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"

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

export function AiPanel() {
  const [prompt, setPrompt] = useState("")
  const [selectedStyles, setSelectedStyles] = useState<Set<string>>(new Set())
  const [isGenerating, setIsGenerating] = useState(false)

  const toggleStyle = (style: string) => {
    setSelectedStyles((prev) => {
      const next = new Set(prev)
      if (next.has(style)) next.delete(style)
      else next.add(style)
      return next
    })
  }

  const handleGenerate = () => {
    if (!prompt.trim() && selectedStyles.size === 0) return
    setIsGenerating(true)
    // Placeholder — real generation would call an API here
    setTimeout(() => setIsGenerating(false), 2000)
  }

  return (
    <div className="w-[calc(100vw-1.5rem)] max-w-[26rem] overflow-hidden rounded-[1.8rem] border border-slate-200 bg-white text-slate-900 shadow-[0_28px_60px_rgba(15,23,42,0.14)] sm:w-[min(20rem,calc(100vw-7rem))]">
      <div className="px-4 pb-3 pt-4">
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-lg bg-[#e9fbfa]">
            <Sparkles className="size-4 text-[#18bdb6]" />
          </span>
          <h2 className="text-[1.1rem] font-medium tracking-[-0.02em] text-slate-900">AI Design</h2>
        </div>
        <p className="mt-1 text-xs text-slate-400">Describe your label or choose a style to generate.</p>
      </div>

      <ScrollArea className="max-h-[calc(100vh-10rem)] sm:max-h-[calc(100vh-7rem)]">
        <div className="space-y-4 px-4 pb-4">

          {/* Prompt textarea */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 focus-within:border-[#18bdb6] focus-within:bg-white transition">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the label design you want…"
              rows={3}
              className="w-full resize-none bg-transparent px-4 pt-3 text-sm text-slate-700 outline-none placeholder:text-slate-400"
            />
            <div className="flex items-center justify-between px-4 pb-3">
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
            <p className="text-xs font-medium text-slate-500">Style</p>
            <div className="flex flex-wrap gap-2">
              {styleChips.map((style) => {
                const isActive = selectedStyles.has(style)
                return (
                  <button
                    key={style}
                    type="button"
                    onClick={() => toggleStyle(style)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-medium transition",
                      isActive
                        ? "border-[#18bdb6] bg-[#e9fbfa] text-[#0f9f99]"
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
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#18bdb6] text-sm font-semibold text-white shadow-[0_4px_14px_rgba(24,189,182,0.35)] transition hover:bg-[#15aaa3] disabled:opacity-40"
          >
            {isGenerating ? (
              <>
                <RefreshCw className="size-4 animate-spin" />
                Generating…
              </>
            ) : (
              <>
                <Sparkles className="size-4" />
                Generate Design
              </>
            )}
          </button>

          {/* Suggestions */}
          <section className="space-y-2 border-t border-slate-200 pt-4">
            <p className="text-xs font-medium text-slate-500">Try a suggestion</p>
            <div className="space-y-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setPrompt(s)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-xs text-slate-600 transition hover:border-[#18bdb6] hover:bg-[#f0fffd] hover:text-slate-800"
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
