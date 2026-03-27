"use client"

import Image from "next/image"
import {
  Bot,
  Pencil,
  Box,
  Palette,
  Layers,
  Image as ImageIcon,
  Download,
  Ellipsis,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { Separator } from "@/components/ui/separator"
import { useIsMobile } from "@/components/ui/use-mobile"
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
  { id: "more", icon: <Ellipsis className="h-5 w-5" />, label: "Finish" },
]

const mobileSidebarItems: SidebarItem[] = [
  ...sidebarItems,
  { id: "ai", icon: <Bot className="h-5 w-5" />, label: "AI" },
]

interface EditorSidebarProps {
  activeTab: EditorTab
  onTabChange: (tab: EditorTab) => void
}

export function EditorSidebar({ activeTab, onTabChange }: EditorSidebarProps) {
  const isMobile = useIsMobile()

  if (isMobile) {
    return (
      <Card className="w-full rounded-[1.4rem] border border-slate-200/90 bg-white/98 p-1.5 shadow-[0_22px_56px_rgba(15,23,42,0.18)] backdrop-blur">
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {mobileSidebarItems.map((item) => (
          <Button
            key={item.id}
            type="button"
            onClick={() => onTabChange(item.id)}
            variant={activeTab === item.id ? "default" : "ghost"}
            className={cn(
              "h-14 min-w-[4.8rem] shrink-0 flex-col gap-1 rounded-[1rem] px-2.5 text-[10px] shadow-none",
              activeTab === item.id
                ? "bg-slate-950 text-white hover:bg-slate-950"
                : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            )}
            aria-pressed={activeTab === item.id}
          >
            {item.icon}
            <span className="truncate font-medium">{item.label}</span>
          </Button>
        ))}
        </div>
      </Card>
    )
  }

  return (
    <Card className="w-[72px] gap-1 rounded-2xl border border-slate-200 bg-white px-2.5 py-2.5 shadow-[0_18px_48px_rgba(15,23,42,0.12)]">
      <div className="mb-1.5 flex justify-center">
        <div className="rounded-xl border border-slate-200 bg-slate-950 p-1.5 shadow-sm">
          <Image
            src="/PackTHC%20Logo%20-%20WHITE.png"
            alt="PackTHC"
            width={36}
            height={36}
            className="h-7 w-7 object-contain"
            priority
          />
        </div>
      </div>

      {sidebarItems.map((item) => (
        <Button
          key={item.id}
        type="button"
        onClick={() => onTabChange(item.id)}
        variant={activeTab === item.id ? "default" : "ghost"}
        className={cn(
          "h-10 w-full flex-col gap-0.5 rounded-xl px-1 text-[9px] shadow-none",
          activeTab === item.id
            ? "bg-slate-950 text-white hover:bg-slate-950"
            : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        )}
        aria-pressed={activeTab === item.id}
      >
          {item.icon}
          <span className="font-medium">{item.label}</span>
        </Button>
      ))}

      <Separator className="my-1.5 bg-slate-200" />

      <Button
        type="button"
        variant="ghost"
        onClick={() => onTabChange("ai")}
        className={cn(
          "h-10 w-full flex-col gap-0.5 rounded-xl px-1 text-[9px] shadow-none",
          activeTab === "ai"
            ? "bg-slate-950 text-white hover:bg-slate-950"
            : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        )}
        aria-pressed={activeTab === "ai"}
      >
        <Bot className="h-5 w-5" />
        <span className="font-medium">AI Design</span>
      </Button>
    </Card>
  )
}
