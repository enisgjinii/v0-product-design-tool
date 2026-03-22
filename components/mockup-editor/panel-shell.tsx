"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"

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
        "w-[calc(100vw-1.5rem)] max-w-[26rem] gap-0 overflow-hidden rounded-2xl border border-border/60 bg-card/96 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-card/92 sm:w-[min(17.5rem,calc(100vw-7.5rem))] sm:rounded-xl",
        className
      )}
    >
      <CardHeader className="space-y-0.5 px-3.5 py-3.5 sm:px-3.5 sm:py-3">
        <CardTitle className="text-[15px]">{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <Separator />
      <CardContent className="p-0">
        <ScrollArea className="max-h-[calc(100vh-8.25rem)] sm:max-h-[calc(100vh-2.25rem)]">
          <div className={cn("space-y-3 px-3.5 py-3.5", contentClassName)}>{children}</div>
        </ScrollArea>
      </CardContent>
    </Card>
  )
}
