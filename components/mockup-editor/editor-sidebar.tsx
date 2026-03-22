"use client"

import { cn } from "@/lib/utils"
import Image from "next/image"
import {
  Pencil,
  Box,
  Palette,
  Layers,
  Image as ImageIcon,
  Download,
  MoreHorizontal,
  Sparkles,
} from "lucide-react"

type SidebarItem = {
  id: string
  icon: React.ReactNode
  label: string
}

const sidebarItems: SidebarItem[] = [
  { id: "edit", icon: <Pencil className="h-5 w-5" />, label: "Edit" },
  { id: "models", icon: <Box className="h-5 w-5" />, label: "Models" },
  { id: "color", icon: <Palette className="h-5 w-5" />, label: "Color" },
  { id: "material", icon: <Layers className="h-5 w-5" />, label: "Material" },
  { id: "background", icon: <ImageIcon className="h-5 w-5" />, label: "Background" },
  { id: "export", icon: <Download className="h-5 w-5" />, label: "Export" },
  { id: "more", icon: <MoreHorizontal className="h-5 w-5" />, label: "More" },
  { id: "ai", icon: <Sparkles className="h-5 w-5" />, label: "AI Design" },
]

interface EditorSidebarProps {
  activeTab: string
  onTabChange: (tab: string) => void
}

export function EditorSidebar({ activeTab, onTabChange }: EditorSidebarProps) {
  return (
    <div className="flex h-fit w-[76px] flex-col items-center gap-1 rounded-2xl border border-border bg-card/95 p-2 shadow-lg backdrop-blur">
      <div className="mb-2 rounded-lg bg-primary p-2">
        <Image
          src="/PackTHC%20Logo%20-%20WHITE.png"
          alt="PackTHC"
          width={36}
          height={36}
          className="h-9 w-9 object-contain"
          priority
        />
      </div>

      {sidebarItems.map((item) => (
        <button
          key={item.id}
          onClick={() => onTabChange(item.id)}
          className={cn(
            "flex flex-col items-center justify-center w-14 h-14 rounded-lg transition-all text-muted-foreground hover:bg-muted hover:text-foreground",
            activeTab === item.id && "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground"
          )}
        >
          {item.icon}
          <span className="text-[10px] mt-1 font-medium">{item.label}</span>
        </button>
      ))}
    </div>
  )
}
