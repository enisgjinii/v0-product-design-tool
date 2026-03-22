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
        "w-[min(22rem,calc(100vw-7rem))] gap-0 overflow-hidden rounded-[1.75rem] border-border/70 bg-card/95 shadow-xl backdrop-blur supports-[backdrop-filter]:bg-card/88",
        className
      )}
    >
      <CardHeader className="space-y-1 px-5 py-4">
        <CardTitle className="text-base">{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <Separator />
      <CardContent className="p-0">
        <ScrollArea className="h-[min(60vh,34rem)]">
          <div className={cn("space-y-5 px-5 py-4", contentClassName)}>{children}</div>
        </ScrollArea>
      </CardContent>
    </Card>
  )
}
