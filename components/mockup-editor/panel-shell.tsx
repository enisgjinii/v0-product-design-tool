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
        "w-[min(21rem,calc(100vw-7rem))] gap-0 overflow-hidden rounded-xl border-border/70 bg-card/95 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-card/90",
        className
      )}
    >
      <CardHeader className="space-y-1 px-5 py-4">
        <CardTitle className="text-base">{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <Separator />
      <CardContent className="p-0">
        <ScrollArea className="max-h-[calc(100vh-3rem)]">
          <div className={cn("space-y-4 px-5 py-4", contentClassName)}>{children}</div>
        </ScrollArea>
      </CardContent>
    </Card>
  )
}
