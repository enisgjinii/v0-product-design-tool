"use client"

import React from "react"
import { LAST_SAVED_AT_STORAGE_KEY } from "./editor-session"

interface Props {
  children: React.ReactNode
  fallback?: React.ReactNode
}

interface State {
  error: Error | null
}

function getLastSavedMessage() {
  if (typeof window === "undefined") return "Your last save is preserved."

  try {
    const rawValue = window.localStorage.getItem(LAST_SAVED_AT_STORAGE_KEY)
    if (!rawValue) return "Your last save is preserved."

    const savedAt = new Date(rawValue)
    if (Number.isNaN(savedAt.getTime())) return "Your last save is preserved."

    const elapsedMs = Date.now() - savedAt.getTime()
    if (elapsedMs < 60_000) return "Your last save is preserved from less than a minute ago."
    if (elapsedMs < 3_600_000) {
      const minutes = Math.max(1, Math.round(elapsedMs / 60_000))
      return `Your last save is preserved from about ${minutes} minute${minutes === 1 ? "" : "s"} ago.`
    }

    return `Your last save is preserved from ${savedAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`
  } catch {
    return "Your last save is preserved."
  }
}

/**
 * Error boundary that wraps the 3D canvas.
 * On crash, shows a recovery UI instead of a blank page (B3-08 / B4-03).
 */
export class CanvasErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[CanvasErrorBoundary] 3D canvas crashed:", error, info.componentStack)
  }

  handleRetry = () => {
    this.setState({ error: null })
  }

  render() {
    if (this.state.error) {
      if (this.props.fallback) return this.props.fallback

      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-slate-50 p-8 text-center">
          <div className="rounded-full bg-rose-100 p-4">
            <svg
              className="size-8 text-rose-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z"
              />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-slate-900">Something went wrong</h3>
          <p className="max-w-sm text-sm text-slate-500">
            {getLastSavedMessage()}
          </p>
          <button
            type="button"
            onClick={this.handleRetry}
            className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white shadow transition hover:bg-slate-800"
          >
            Reload editor
          </button>
        </div>
      )
    }

    return this.props.children
  }
}
