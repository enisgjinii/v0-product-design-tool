"use client"

import dynamic from "next/dynamic"

const MockupEditor = dynamic(
  () => import("@/components/mockup-editor/mockup-editor").then((mod) => mod.MockupEditor),
  {
    loading: () => (
      <main className="grid min-h-[100svh] place-items-center bg-slate-50 px-4">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_18px_48px_rgba(15,23,42,0.08)]">
          <div className="h-3 w-28 rounded-full bg-slate-200" />
          <div className="mt-4 aspect-[1.35] rounded-xl bg-slate-100" />
          <div className="mt-4 grid grid-cols-4 gap-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-10 rounded-xl bg-slate-100" />
            ))}
          </div>
        </div>
      </main>
    ),
    ssr: false,
  }
)

export default function Page() {
  return <MockupEditor />
}
