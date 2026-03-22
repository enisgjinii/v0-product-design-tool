"use client"

import Image from "next/image"
import {
  Pencil,
  Box,
  Palette,
  Layers,
  Image as ImageIcon,
  Download,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { type EditorTab } from "./editor-session"

type SidebarItem = {
  id: EditorTab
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
]

interface EditorSidebarProps {
  activeTab: EditorTab
  onTabChange: (tab: EditorTab) => void
}

export function EditorSidebar({ activeTab, onTabChange }: EditorSidebarProps) {
  return (
    <Card className="w-[84px] gap-2 rounded-[1.75rem] border-border/70 bg-card/95 px-2 py-3 shadow-xl backdrop-blur supports-[backdrop-filter]:bg-card/88">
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
        <Button
          key={item.id}
          type="button"
          onClick={() => onTabChange(item.id)}
          variant={activeTab === item.id ? "default" : "ghost"}
          className={cn(
            "h-14 w-full flex-col gap-1 rounded-2xl px-1 text-[10px] shadow-none",
            activeTab !== item.id && "text-muted-foreground"
          )}
          aria-pressed={activeTab === item.id}
        >
          {item.icon}
          <span className="font-medium">{item.label}</span>
        </Button>
      ))}
    </Card>
  )
}
