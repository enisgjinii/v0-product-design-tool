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
  { id: "more", icon: <Ellipsis className="h-5 w-5" />, label: "More" },
]

interface EditorSidebarProps {
  activeTab: EditorTab
  onTabChange: (tab: EditorTab) => void
}

export function EditorSidebar({ activeTab, onTabChange }: EditorSidebarProps) {
  const isMobile = useIsMobile()

  if (isMobile) {
    return (
      <Card className="grid w-full grid-cols-4 gap-1 rounded-xl border border-border/60 bg-card/96 p-1.5 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-card/92">
        {sidebarItems.map((item) => (
          <Button
            key={item.id}
            type="button"
            onClick={() => onTabChange(item.id)}
            variant={activeTab === item.id ? "default" : "ghost"}
            className={cn(
              "h-12 flex-col gap-0.5 rounded-lg px-1 text-[9px] shadow-none",
              activeTab !== item.id && "text-muted-foreground"
            )}
            aria-pressed={activeTab === item.id}
          >
            {item.icon}
            <span className="truncate font-medium">{item.label}</span>
          </Button>
        ))}
      </Card>
    )
  }

  return (
    <Card className="w-[68px] gap-1 rounded-xl border border-border/60 bg-card/95 px-2 py-2.5 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-card/92">
      <div className="mb-1.5 flex justify-center">
        <div className="rounded-lg bg-primary p-1.5 shadow-sm">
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
            "h-10 w-full flex-col gap-0.5 rounded-lg px-1 text-[9px] shadow-none",
            activeTab !== item.id && "text-muted-foreground"
          )}
          aria-pressed={activeTab === item.id}
        >
          {item.icon}
          <span className="font-medium">{item.label}</span>
        </Button>
      ))}

      <Separator className="my-1.5 bg-border/70" />

      <Button
        type="button"
        variant="ghost"
        onClick={() => onTabChange("ai")}
        className={cn(
          "h-10 w-full flex-col gap-0.5 rounded-lg px-1 text-[9px] shadow-none",
          activeTab === "ai" ? "bg-primary text-primary-foreground hover:bg-primary" : "text-muted-foreground"
        )}
        aria-pressed={activeTab === "ai"}
      >
        <Bot className="h-5 w-5" />
        <span className="font-medium">AI Design</span>
      </Button>
    </Card>
  )
}
