"use client"

import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"

const materials = [
  { id: "standard", name: "Standard", swatch: "linear-gradient(145deg, #f1f1f1, #d9d9d9)" },
  { id: "matte", name: "Matte", swatch: "linear-gradient(145deg, #ececec, #d5d5d5)" },
  { id: "glossy", name: "Glossy", swatch: "linear-gradient(145deg, #f8f8f8 5%, #f0f0f0 30%, #ffffff 55%, #dddddd 100%)" },
  { id: "satin", name: "Satin", swatch: "linear-gradient(135deg, #ededed, #d7d7d7)" },
  { id: "frosted", name: "Frosted", swatch: "linear-gradient(145deg, #eff4f9, #dfe7ef)" },
  { id: "translucent", name: "Translucent", swatch: "linear-gradient(145deg, #eef5fb, #dde8f5)" },
  { id: "soft-touch", name: "Soft Touch", swatch: "linear-gradient(145deg, #e0e0e0, #cfcfcf)" },
  { id: "hard-plastic", name: "Hard Plastic", swatch: "linear-gradient(145deg, #fafafa 0%, #eaeaea 45%, #d7d7d7 100%)" },
  { id: "ceramic", name: "Ceramic", swatch: "linear-gradient(145deg, #f3f0eb, #e5e0da)" },
  { id: "rubber", name: "Rubber", swatch: "linear-gradient(145deg, #5c5c5c, #494949)" },
]

const MATERIAL_ALIASES: Record<string, string> = {
  plastic: "standard",
  glass: "translucent",
  metal: "glossy",
  paper: "matte",
  wood: "soft-touch",
}

interface MaterialPanelProps {
  selectedMaterial: string
  onMaterialChange: (material: string) => void
}

export function MaterialPanel({ selectedMaterial, onMaterialChange }: MaterialPanelProps) {
  const activeMaterialId = MATERIAL_ALIASES[selectedMaterial] ?? selectedMaterial

  return (
    <div className="w-[calc(100vw-1.5rem)] max-w-[26rem] overflow-hidden rounded-[1.8rem] border border-slate-200 bg-white text-slate-900 shadow-[0_28px_60px_rgba(15,23,42,0.14)] sm:w-[min(20rem,calc(100vw-7rem))]">
      <div className="px-4 pb-3 pt-4">
        <h2 className="text-[1.1rem] font-medium tracking-[-0.02em] text-slate-900">Material</h2>
      </div>

      <ScrollArea className="max-h-[calc(100vh-10rem)] sm:max-h-[calc(100vh-7rem)]">
        <div className="px-4 pb-4">
          <div className="grid grid-cols-2 gap-2.5">
            {materials.map((material) => {
              const isActive = activeMaterialId === material.id
              return (
                <button
                  key={material.id}
                  type="button"
                  onClick={() => onMaterialChange(material.id)}
                  className={cn(
                    "flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-2xl border px-3 py-3 transition",
                    isActive
                      ? "border-[#18bdb6] bg-[#e9fbfa] ring-2 ring-[#18bdb6] ring-offset-2 ring-offset-white"
                      : "border-slate-200 bg-slate-50 hover:bg-white"
                  )}
                >
                  <span
                    className="size-10 rounded-full border border-slate-200 shadow-sm"
                    style={{ background: material.swatch }}
                  />
                  <span className={cn("text-sm font-medium", isActive ? "text-slate-800" : "text-slate-700")}>
                    {material.name}
                  </span>
                  {isActive && (
                    <span className="rounded-full bg-[#18bdb6] px-2 py-0.5 text-[9px] font-semibold text-white">
                      Active
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}
