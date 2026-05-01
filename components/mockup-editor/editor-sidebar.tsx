"use client"

import { useRef } from "react"
import Image from "next/image"
import { LazyMotion, domAnimation, m, useReducedMotion } from "motion/react"
import {
  Bot,
  Pencil,
  Box,
  Palette,
  Image as ImageIcon,
  Download,
  Ellipsis,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { useIsMobile } from "@/components/ui/use-mobile"
import { fadeUpVariants } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { type EditorTab } from "./editor-session"

type SidebarItem = {
  id: EditorTab
  icon: React.ReactNode
  label: string
}

const sidebarItems: SidebarItem[] = [
  { id: "edit", icon: <Pencil className="size-4" />, label: "Edit" },
  { id: "models", icon: <Box className="size-4" />, label: "Models" },
  { id: "color", icon: <Palette className="size-4" />, label: "Color" },
  { id: "background", icon: <ImageIcon className="size-4" />, label: "Background" },
  { id: "export", icon: <Download className="size-4" />, label: "Export" },
  { id: "more", icon: <Ellipsis className="size-4" />, label: "Finish" },
]

const mobileSidebarItems: SidebarItem[] = [
  ...sidebarItems,
  { id: "ai", icon: <Bot className="size-4" />, label: "AI" },
]

interface EditorSidebarProps {
  activeTab: EditorTab
  onTabChange: (tab: EditorTab) => void
}

export function EditorSidebar({ activeTab, onTabChange }: EditorSidebarProps) {
  const isMobile = useIsMobile()
  const shouldReduceMotion = useReducedMotion()
  const mobileRailRef = useRef<HTMLDivElement | null>(null)

  const scrollMobileRail = (direction: "left" | "right") => {
    const rail = mobileRailRef.current
    if (!rail) return

    rail.scrollBy({
      left: direction === "left" ? -168 : 168,
      behavior: "smooth",
    })
  }

  if (isMobile) {
    return (
      <LazyMotion features={domAnimation}>
        <m.div
          initial={shouldReduceMotion ? false : "hidden"}
          animate={shouldReduceMotion ? undefined : "visible"}
          variants={fadeUpVariants}
        >
          <Card className="w-full rounded-[1.1rem] border border-slate-200/90 bg-white/98 p-1 shadow-[0_16px_40px_rgba(15,23,42,0.14)] backdrop-blur">
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => scrollMobileRail("left")}
                className="size-10 shrink-0 rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm hover:bg-slate-100 hover:text-slate-900"
                aria-label="Scroll navigation left"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <div
                ref={mobileRailRef}
                className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {mobileSidebarItems.map((item, index) => (
                  <m.div
                    key={item.id}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
                    transition={shouldReduceMotion ? undefined : { delay: index * 0.03, duration: 0.22 }}
                    whileHover={shouldReduceMotion ? undefined : { y: -1 }}
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                  >
                    <Button
                      type="button"
                      onClick={() => onTabChange(item.id)}
                      variant={activeTab === item.id ? "default" : "ghost"}
                      className={cn(
                        "h-12 min-w-[4.25rem] shrink-0 flex-col gap-0.5 rounded-[0.9rem] px-2 text-[9px] shadow-none",
                        activeTab === item.id
                          ? "bg-slate-950 text-white hover:bg-slate-950"
                          : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      )}
                      aria-pressed={activeTab === item.id}
                    >
                      {item.icon}
                      <span className="truncate font-medium">{item.label}</span>
                    </Button>
                  </m.div>
                ))}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => scrollMobileRail("right")}
                className="size-10 shrink-0 rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm hover:bg-slate-100 hover:text-slate-900"
                aria-label="Scroll navigation right"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </Card>
        </m.div>
      </LazyMotion>
    )
  }

  return (
    <LazyMotion features={domAnimation}>
      <m.div
        initial={shouldReduceMotion ? false : "hidden"}
        animate={shouldReduceMotion ? undefined : "visible"}
        variants={fadeUpVariants}
      >
        <Card className="w-[64px] gap-1 rounded-[1.25rem] border border-slate-200 bg-white px-2 py-2 shadow-[0_14px_36px_rgba(15,23,42,0.1)]">
          <div className="mb-1 flex justify-center">
            <div className="rounded-[0.9rem] border border-slate-200 bg-slate-950 p-1.5 shadow-sm">
              <Image
                src="/PackTHC%20Logo%20-%20WHITE.png"
                alt="PackTHC"
                width={36}
                height={36}
                className="h-6 w-6 object-contain"
                priority
              />
            </div>
          </div>

          {sidebarItems.map((item, index) => (
            <m.div
              key={item.id}
              initial={shouldReduceMotion ? false : { opacity: 0, x: -8 }}
              animate={shouldReduceMotion ? undefined : { opacity: 1, x: 0 }}
              transition={shouldReduceMotion ? undefined : { delay: index * 0.03, duration: 0.22 }}
              whileHover={shouldReduceMotion ? undefined : { x: 1 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
            >
              <Button
                type="button"
                onClick={() => onTabChange(item.id)}
                variant={activeTab === item.id ? "default" : "ghost"}
                className={cn(
                  "h-9 w-full flex-col gap-0.5 rounded-[0.9rem] px-1 text-[8px] shadow-none",
                  activeTab === item.id
                    ? "bg-slate-950 text-white hover:bg-slate-950"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                )}
                aria-pressed={activeTab === item.id}
              >
                {item.icon}
                <span className="font-medium">{item.label}</span>
              </Button>
            </m.div>
          ))}

          <Separator className="my-1.5 bg-slate-200" />

          <m.div
            initial={shouldReduceMotion ? false : { opacity: 0, x: -8 }}
            animate={shouldReduceMotion ? undefined : { opacity: 1, x: 0 }}
            transition={shouldReduceMotion ? undefined : { delay: 0.2, duration: 0.22 }}
            whileHover={shouldReduceMotion ? undefined : { x: 1 }}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
          >
            <Button
              type="button"
              variant="ghost"
              onClick={() => onTabChange("ai")}
              className={cn(
                "h-9 w-full flex-col gap-0.5 rounded-[0.9rem] px-1 text-[8px] shadow-none",
                activeTab === "ai"
                  ? "bg-slate-950 text-white hover:bg-slate-950"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              )}
              aria-pressed={activeTab === "ai"}
            >
              <Bot className="size-4" />
              <span className="font-medium">AI</span>
            </Button>
          </m.div>
        </Card>
      </m.div>
    </LazyMotion>
  )
}
