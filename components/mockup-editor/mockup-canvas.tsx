"use client"

import { useRef, useEffect, useState } from "react"
import {
  RotateCcw,
  RotateCw,
  Hand,
  MousePointer2,
  Move3D,
  ZoomIn,
  ZoomOut,
  Maximize2,
} from "lucide-react"
import { Button } from "@/components/ui/button"

interface MockupCanvasProps {
  productColor: string
  labelImage: string | null
}

export function MockupCanvas({ productColor, labelImage }: MockupCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [rotation, setRotation] = useState(0)
  const [zoom, setZoom] = useState(1)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    // Draw perspective grid
    drawPerspectiveGrid(ctx, canvas.width, canvas.height)

    // Draw the product (cylinder/bottle)
    drawProduct(ctx, canvas.width, canvas.height, productColor, rotation, zoom, labelImage)
  }, [productColor, rotation, zoom, labelImage])

  const drawPerspectiveGrid = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number
  ) => {
    const horizonY = height * 0.65
    const vanishingX = width * 0.5

    ctx.strokeStyle = "rgba(200, 200, 200, 0.3)"
    ctx.lineWidth = 1

    // Horizontal lines
    for (let i = 0; i <= 20; i++) {
      const y = horizonY + i * 25
      const spread = (y - horizonY) * 2.5
      ctx.beginPath()
      ctx.moveTo(vanishingX - spread, y)
      ctx.lineTo(vanishingX + spread, y)
      ctx.stroke()
    }

    // Vertical perspective lines
    for (let i = -15; i <= 15; i++) {
      const x = vanishingX + i * 30
      ctx.beginPath()
      ctx.moveTo(vanishingX, horizonY)
      ctx.lineTo(x + i * 50, height)
      ctx.stroke()
    }
  }

  const drawProduct = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    color: string,
    rot: number,
    zoomLevel: number,
    label: string | null
  ) => {
    const centerX = width * 0.55
    const centerY = height * 0.45
    const baseWidth = 120 * zoomLevel
    const baseHeight = 320 * zoomLevel

    ctx.save()
    ctx.translate(centerX, centerY)
    ctx.rotate((rot * Math.PI) / 180)

    // Cap (top ellipse)
    const capHeight = 25 * zoomLevel
    ctx.fillStyle = adjustBrightness(color, 1.2)
    ctx.beginPath()
    ctx.ellipse(0, -baseHeight / 2 - capHeight / 2, baseWidth / 2 + 5, capHeight, 0, 0, Math.PI * 2)
    ctx.fill()

    // Cap ridges
    ctx.strokeStyle = adjustBrightness(color, 0.9)
    ctx.lineWidth = 1
    for (let i = 0; i < 5; i++) {
      const y = -baseHeight / 2 - capHeight + i * 5
      ctx.beginPath()
      ctx.ellipse(0, y, baseWidth / 2 + 3, 8, 0, 0, Math.PI * 2)
      ctx.stroke()
    }

    // Main body gradient
    const gradient = ctx.createLinearGradient(-baseWidth / 2, 0, baseWidth / 2, 0)
    gradient.addColorStop(0, adjustBrightness(color, 0.85))
    gradient.addColorStop(0.3, adjustBrightness(color, 1.1))
    gradient.addColorStop(0.5, adjustBrightness(color, 1.2))
    gradient.addColorStop(0.7, adjustBrightness(color, 1.05))
    gradient.addColorStop(1, adjustBrightness(color, 0.8))

    // Draw cylinder body
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.moveTo(-baseWidth / 2, -baseHeight / 2)
    ctx.lineTo(-baseWidth / 2, baseHeight / 2)
    ctx.quadraticCurveTo(-baseWidth / 2, baseHeight / 2 + 15, 0, baseHeight / 2 + 20)
    ctx.quadraticCurveTo(baseWidth / 2, baseHeight / 2 + 15, baseWidth / 2, baseHeight / 2)
    ctx.lineTo(baseWidth / 2, -baseHeight / 2)
    ctx.closePath()
    ctx.fill()

    // Top ellipse of body
    ctx.fillStyle = adjustBrightness(color, 1.15)
    ctx.beginPath()
    ctx.ellipse(0, -baseHeight / 2, baseWidth / 2, 15 * zoomLevel, 0, 0, Math.PI * 2)
    ctx.fill()

    // Draw label if exists
    if (label) {
      const img = new Image()
      img.crossOrigin = "anonymous"
      img.src = label
      // Label would be drawn here when loaded
    }

    // Reflection highlight
    ctx.fillStyle = "rgba(255, 255, 255, 0.15)"
    ctx.beginPath()
    ctx.ellipse(-baseWidth / 4, 0, baseWidth / 8, baseHeight / 3, 0, 0, Math.PI * 2)
    ctx.fill()

    ctx.restore()
  }

  const adjustBrightness = (color: string, factor: number) => {
    // Convert hex to RGB
    const hex = color.replace("#", "")
    const r = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(0, 2), 16) * factor)))
    const g = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(2, 4), 16) * factor)))
    const b = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(4, 6), 16) * factor)))
    return `rgb(${r}, ${g}, ${b})`
  }

  return (
    <div className="flex-1 relative bg-background overflow-hidden">
      <canvas
        ref={canvasRef}
        width={900}
        height={700}
        className="w-full h-full object-contain"
      />
      
      {/* Right side controls */}
      <div className="absolute right-4 top-1/2 -translate-y-1/2 flex flex-col gap-2">
        <Button variant="ghost" size="icon" className="bg-card shadow-sm">
          <MousePointer2 className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="bg-card shadow-sm">
          <Hand className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="bg-card shadow-sm"
          onClick={() => setRotation((r) => r - 15)}
        >
          <RotateCcw className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="bg-card shadow-sm"
          onClick={() => setRotation((r) => r + 15)}
        >
          <RotateCw className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="bg-card shadow-sm">
          <Move3D className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="bg-card shadow-sm"
          onClick={() => setZoom((z) => Math.min(2, z + 0.1))}
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="bg-card shadow-sm"
          onClick={() => setZoom((z) => Math.max(0.5, z - 0.1))}
        >
          <ZoomOut className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="bg-card shadow-sm"
          onClick={() => {
            setZoom(1)
            setRotation(0)
          }}
        >
          <Maximize2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}
