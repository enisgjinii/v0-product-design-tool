"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"

export const EDITOR_PANEL_FRAME_CLASS =
  "flex max-h-[calc(100vh-3rem)] min-h-0 w-[calc(100vw-1.5rem)] max-w-[26rem] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-950 shadow-[0_18px_48px_rgba(15,23,42,0.12)] sm:h-[min(42rem,calc(100vh-3rem))] sm:w-[min(20rem,calc(100vw-7rem))]"

export const EDITOR_PANEL_SCROLL_CLASS = "min-h-0 flex-1"

interface PanelShellProps {
  title: string
  description?: string
  children: React.ReactNode
  className?: string
  contentClassName?: string
}

export function PanelShell({
  title,
  description,
  children,
  className,
  contentClassName,
}: PanelShellProps) {
  return (
    <Card
      className={cn(
        `${EDITOR_PANEL_FRAME_CLASS} gap-0`,
        className
      )}
    >
      <CardHeader className="space-y-0.5 px-3.5 py-3.5 sm:px-3.5 sm:py-3">
        <CardTitle className="text-[15px] font-semibold text-slate-950">{title}</CardTitle>
        {description ? <CardDescription className="text-slate-500">{description}</CardDescription> : null}
      </CardHeader>
      <Separator className="bg-slate-200" />
      <CardContent className="min-h-0 flex-1 p-0">
        <ScrollArea className={EDITOR_PANEL_SCROLL_CLASS}>
          <div className={cn("space-y-3 px-3.5 py-3.5", contentClassName)}>{children}</div>
        </ScrollArea>
      </CardContent>
    </Card>
  )
}
