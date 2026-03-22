"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Check, Copy, ImageIcon, Sparkles } from "lucide-react"
import { PanelShell } from "./panel-shell"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

const SAVED_BACKGROUNDS_STORAGE_KEY = "mockup-editor-saved-backgrounds:v1"

const backgroundPresets = [
  { id: "studio", name: "White", color: "#F5F5F5", preview: "linear-gradient(135deg, #ffffff 0%, #f1f1f1 100%)" },
  { id: "dark", name: "Ink", color: "#1A1A2E", preview: "linear-gradient(135deg, #2a2a3f 0%, #111827 100%)" },
  { id: "gradient-sunset", name: "Warm Sand", color: "#F1C98A", preview: "linear-gradient(135deg, #f0cf95 0%, #f5e1bc 100%)" },
  { id: "marble", name: "Silver", color: "#E8E8E8", preview: "linear-gradient(135deg, #f5f5f5 0%, #dfe5e8 100%)" },
  { id: "concrete", name: "Mist", color: "#D9E2E8", preview: "linear-gradient(135deg, #dce4ea 0%, #cfd8de 100%)" },
  { id: "gradient-blue", name: "Sky", color: "#A8CFF4", preview: "linear-gradient(135deg, #b7d9f8 0%, #9fc7ee 100%)" },
  { id: "gradient-mint", name: "Fresh", color: "#C6F37B", preview: "linear-gradient(135deg, #ccf58f 0%, #c3eba8 100%)" },
  { id: "wood", name: "Aqua", color: "#2ABBC8", preview: "linear-gradient(135deg, #4b3ac7 0%, #2dd4d4 100%)" },
]

const imageSuggestions = [
  "Clean studio sweep",
  "Retail shelf scene",
  "Minimal marble set",
]

const AI_BACKGROUND_MAP: Record<string, string> = {
  "Clean studio sweep": "studio",
  "Retail shelf scene": "gradient-blue",
  "Minimal marble set": "marble",
}

interface BackgroundPanelProps {
  selectedBackground: string
  customBackgroundColor: string | null
  backgroundImage: string | null
  onBackgroundChange: (bg: string) => void
  onCustomBackgroundColorChange: (color: string) => void
  onBackgroundImageChange: (image: string | null) => void
}

export function BackgroundPanel({
  selectedBackground,
  customBackgroundColor,
  backgroundImage,
  onBackgroundChange,
  onCustomBackgroundColorChange,
  onBackgroundImageChange,
}: BackgroundPanelProps) {
  const colorInputRef = useRef<HTMLInputElement>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const [copied, setCopied] = useState(false)
  const [savedBackgrounds, setSavedBackgrounds] = useState<string[]>([])

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(SAVED_BACKGROUNDS_STORAGE_KEY)
      if (!stored) return
      const parsed = JSON.parse(stored) as string[]
      if (!Array.isArray(parsed)) return
      setSavedBackgrounds(parsed.filter((id) => backgroundPresets.some((preset) => preset.id === id)).slice(0, 8))
    } catch {
      // Ignore invalid stored backgrounds.
    }
  }, [])

  const selectedItem = useMemo(() => {
    if (selectedBackground === "custom" && customBackgroundColor) {
      return {
        id: "custom",
        name: "Custom",
        color: customBackgroundColor.toUpperCase(),
        preview: customBackgroundColor,
      }
    }

    return backgroundPresets.find((background) => background.id === selectedBackground) ?? backgroundPresets[0]
  }, [customBackgroundColor, selectedBackground])

  const harmonyBackgrounds = useMemo(() => {
    if (selectedItem.id === "custom") {
      return backgroundPresets.slice(0, 3)
    }

    const selectedIndex = backgroundPresets.findIndex((item) => item.id === selectedItem.id)
    return [selectedIndex - 1, selectedIndex, selectedIndex + 1]
      .map((index) => backgroundPresets[(index + backgroundPresets.length) % backgroundPresets.length])
      .filter((item, index, array) => array.findIndex((candidate) => candidate.id === item.id) === index)
  }, [selectedItem.id])

  const persistSavedBackgrounds = (nextIds: string[]) => {
    setSavedBackgrounds(nextIds)
    window.localStorage.setItem(SAVED_BACKGROUNDS_STORAGE_KEY, JSON.stringify(nextIds))
  }

  const handleSaveBackground = () => {
    const nextIds = [selectedItem.id, ...savedBackgrounds.filter((id) => id !== selectedItem.id)].slice(0, 8)
    persistSavedBackgrounds(nextIds)
  }

  const handleCopyColor = async () => {
    try {
      await navigator.clipboard.writeText(selectedItem.color.toUpperCase())
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
    } catch {
      setCopied(false)
    }
  }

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
    <PanelShell
      title="Background"
      className="border-border/60 bg-card/96 shadow-lg sm:w-[min(19.5rem,calc(100vw-7rem))]"
      contentClassName="space-y-3"
    >
      <input
        ref={colorInputRef}
        type="color"
        value={selectedItem.color}
        onChange={(event) => onCustomBackgroundColorChange(event.target.value.toUpperCase())}
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={handleImageUpload}
        tabIndex={-1}
      />

      <Tabs defaultValue="color" className="gap-3">
        <TabsList className="grid h-9 w-full grid-cols-3">
          <TabsTrigger value="color" className="px-1.5 text-[11px] sm:text-xs">
            Color
          </TabsTrigger>
          <TabsTrigger value="ai" className="px-1.5 text-[11px] sm:text-xs">
            AI
          </TabsTrigger>
          <TabsTrigger value="image" className="px-1.5 text-[11px] sm:text-xs">
            Image
          </TabsTrigger>
        </TabsList>

        <TabsContent value="color" className="space-y-3">
          <Tabs defaultValue="picker" className="gap-3 rounded-lg border border-border/60 bg-background/70 p-3">
            <TabsList className="grid h-9 w-full grid-cols-3">
              <TabsTrigger value="picker" className="px-1.5 text-[11px] sm:text-xs">
                Picker
              </TabsTrigger>
              <TabsTrigger value="presets" className="px-1.5 text-[11px] sm:text-xs">
                Presets
              </TabsTrigger>
              <TabsTrigger value="saved" className="px-1.5 text-[11px] sm:text-xs">
                Saved
              </TabsTrigger>
            </TabsList>

            <TabsContent value="picker" className="space-y-4 rounded-lg border border-border/60 bg-card/70 p-3">
              <div className="flex flex-col gap-3 min-[760px]:flex-row min-[760px]:items-start">
                <span
                  className="size-12 shrink-0 rounded-full border border-border/60 shadow-sm"
                  style={{ background: selectedItem.preview }}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-base font-semibold tracking-[-0.02em] text-foreground">
                    {selectedItem.name}
                  </p>
                  <p className="text-xs text-muted-foreground">Selected Color</p>

                  <div className="mt-2.5 grid grid-cols-1 gap-2 min-[430px]:grid-cols-[minmax(0,1fr)_auto_auto]">
                    <div className="flex h-9 min-w-0 items-center rounded-lg border border-border/70 bg-card px-2.5">
                      <span className="truncate text-xs font-medium uppercase text-foreground">
                        {selectedItem.color.toUpperCase()}
                      </span>
                      <span
                        className="ml-2 size-4 rounded-full border border-border/60"
                        style={{ background: selectedItem.preview }}
                      />
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      className="h-9 rounded-lg border-border/70 px-3 text-xs shadow-none"
                      onClick={() => colorInputRef.current?.click()}
                    >
                      Adjust
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-9 rounded-lg border-border/70 shadow-none"
                      onClick={() => {
                        void handleCopyColor()
                      }}
                      aria-label="Copy background color"
                    >
                      {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="text-center text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                  Harmonies
                </p>
                <div className="flex items-center justify-center gap-2.5">
                  {harmonyBackgrounds.map((background) => (
                    <button
                      key={background.id}
                      type="button"
                      className="size-7 rounded-full border border-border/70 shadow-sm transition hover:scale-105"
                      style={{ background: background.preview }}
                      onClick={() => onBackgroundChange(background.id)}
                      aria-label={`Select ${background.name}`}
                    />
                  ))}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="presets" className="space-y-3">
              <div className="rounded-lg border border-border/60 bg-card/70 p-3">
                <p className="mb-2 text-xs font-semibold text-foreground">Gradients</p>
                <div className="grid grid-cols-4 gap-2">
                  {backgroundPresets.map((background) => (
                    <button
                      key={background.id}
                      type="button"
                      className={background.id === selectedBackground
                        ? "rounded-lg border-2 border-foreground/70 p-1"
                        : "rounded-lg border border-border/60 p-1 transition hover:bg-muted/30"}
                      onClick={() => onBackgroundChange(background.id)}
                    >
                      <span
                        className="block h-8 w-full rounded-md"
                        style={{ background: background.preview }}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="saved" className="space-y-4">
              <Button
                type="button"
                variant="outline"
                className="h-9 w-full rounded-lg border-border/70 text-xs shadow-none"
                onClick={handleSaveBackground}
                disabled={selectedItem.id === "custom"}
              >
                {selectedItem.id === "custom" ? "Custom colors save soon" : "Save current background"}
              </Button>

              {savedBackgrounds.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border/60 bg-muted/20 px-4 py-6 text-center text-xs text-muted-foreground">
                  Save background presets you want to revisit.
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {savedBackgrounds.map((backgroundId) => {
                    const background = backgroundPresets.find((item) => item.id === backgroundId)
                    if (!background) return null

                    return (
                      <button
                        key={background.id}
                        type="button"
                        className="rounded-lg border border-border/60 p-1 transition hover:bg-muted/30"
                        onClick={() => onBackgroundChange(background.id)}
                      >
                        <span
                          className="block h-10 w-full rounded-md"
                          style={{ background: background.preview }}
                        />
                      </button>
                    )
                  })}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </TabsContent>

        <TabsContent value="ai" className="rounded-lg border border-border/60 bg-background/70 p-3">
          <div className="space-y-3 rounded-lg border border-dashed border-border/60 bg-card/70 p-3">
            <div className="flex items-center gap-3">
              <span className="flex size-8 items-center justify-center rounded-full bg-muted/50">
                <Sparkles className="size-4 text-muted-foreground" />
              </span>
              <div>
                <p className="text-xs font-semibold text-foreground">Generate scene ideas</p>
                <p className="text-[11px] text-muted-foreground">Quick prompts for future AI background workflows.</p>
              </div>
            </div>

            <div className="space-y-2">
              {imageSuggestions.map((prompt) => (
                <Button
                  key={prompt}
                  type="button"
                  variant="outline"
                  className="h-9 w-full justify-start rounded-lg border-border/70 text-xs shadow-none"
                  onClick={() => onBackgroundChange(AI_BACKGROUND_MAP[prompt] ?? "studio")}
                >
                  {prompt}
                </Button>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="image" className="space-y-3 rounded-lg border border-border/60 bg-background/70 p-3">
          <button
            type="button"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-border/70 bg-card/70 text-xs font-medium text-foreground transition hover:bg-muted/25"
            onClick={() => imageInputRef.current?.click()}
          >
            <ImageIcon className="size-4 text-muted-foreground" />
            Upload image
          </button>

          {backgroundImage ? (
            <div className="space-y-3 rounded-lg border border-border/60 bg-card/70 p-3">
              <div
                className="h-24 w-full rounded-md border border-border/60 bg-cover bg-center"
                style={{ backgroundImage: `url(${backgroundImage})` }}
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 flex-1 rounded-lg border-border/70 text-xs shadow-none"
                  onClick={() => imageInputRef.current?.click()}
                >
                  Replace
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 flex-1 rounded-lg border-border/70 text-xs shadow-none"
                  onClick={() => onBackgroundImageChange(null)}
                >
                  Remove
                </Button>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-border/60 bg-muted/20 px-4 py-6 text-center text-xs text-muted-foreground">
              Use a custom backdrop image behind the 3D preview.
            </div>
          )}
        </TabsContent>
      </Tabs>
    </PanelShell>
  )
}
