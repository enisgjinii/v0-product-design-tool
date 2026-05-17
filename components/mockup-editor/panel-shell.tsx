"use client"

import { LazyMotion, domAnimation, m, useReducedMotion } from "motion/react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { fadeUpVariants } from "@/lib/motion"
import { cn } from "@/lib/utils"

export const EDITOR_PANEL_FRAME_CLASS =
  "flex h-full min-h-0 min-w-0 w-full max-w-none flex-col overflow-hidden rounded-[1.1rem] border border-slate-200 bg-white text-slate-950 shadow-[0_14px_36px_rgba(15,23,42,0.1)] md:h-[min(38rem,calc(100svh-2.5rem))] md:w-[clamp(17rem,22vw,23rem)] md:max-h-[calc(100svh-2.5rem)] md:rounded-[1.25rem] xl:w-[clamp(18rem,20vw,24rem)]"

export const EDITOR_PANEL_SCROLL_CLASS = "min-h-0 min-w-0 flex-1 overflow-x-hidden"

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
  const shouldReduceMotion = useReducedMotion()

  return (
    <LazyMotion features={domAnimation}>
      <m.div
        initial={shouldReduceMotion ? false : "hidden"}
        animate={shouldReduceMotion ? undefined : "visible"}
        exit={shouldReduceMotion ? undefined : "exit"}
        variants={fadeUpVariants}
        className="h-full"
      >
        <Card className={cn(`${EDITOR_PANEL_FRAME_CLASS} gap-0`, className)}>
          <CardHeader className="space-y-0 px-3 py-2.5 sm:px-3 sm:py-2.5">
            <CardTitle className="text-[14px] font-semibold text-slate-950">{title}</CardTitle>
            {description ? <CardDescription className="hidden text-xs text-slate-500">{description}</CardDescription> : null}
          </CardHeader>
          <Separator className="bg-slate-200" />
          <CardContent className="min-h-0 flex-1 p-0">
            <ScrollArea className={EDITOR_PANEL_SCROLL_CLASS}>
              <div className={cn("space-y-2.5 px-3 py-3", contentClassName)}>{children}</div>
            </ScrollArea>
          </CardContent>
        </Card>
      </m.div>
    </LazyMotion>
  )
}
