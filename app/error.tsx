"use client"

import { useEffect } from "react"

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("Unhandled route error:", error)
  }, [error])

  return (
    <main className="min-h-screen bg-background text-foreground flex items-center justify-center px-6">
      <section className="w-full max-w-lg rounded-2xl border bg-card p-8 shadow-sm text-center space-y-4">
        <p className="text-sm uppercase tracking-wide text-muted-foreground">Something went wrong</p>
        <h1 className="text-2xl font-semibold">We hit a snag, but you&apos;re not stuck.</h1>
        <p className="text-sm text-muted-foreground">
          Please try again. If this keeps happening, refresh the page.
        </p>

        <div className="pt-2 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            Try again
          </button>
          <button
            type="button"
            onClick={() => {
              window.location.href = "/"
            }}
            className="inline-flex h-10 items-center justify-center rounded-md border px-4 text-sm font-medium"
          >
            Go home
          </button>
        </div>
      </section>
    </main>
  )
}
