"use client"

import { useEffect } from "react"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("Unhandled global error:", error)
  }, [error])

  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-foreground flex items-center justify-center px-6">
        <main className="w-full max-w-lg rounded-2xl border bg-card p-8 shadow-sm text-center space-y-4">
          <p className="text-sm uppercase tracking-wide text-muted-foreground">Application error</p>
          <h1 className="text-2xl font-semibold">Oops — the app had a hiccup.</h1>
          <p className="text-sm text-muted-foreground">
            We couldn&apos;t render this page, but we&apos;re on it. You can retry or return home.
          </p>

          <div className="pt-2 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.href = "/"
              }}
              className="inline-flex h-10 items-center justify-center rounded-md border px-4 text-sm font-medium"
            >
              Home
            </button>
          </div>
        </main>
      </body>
    </html>
  )
}
