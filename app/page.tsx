"use client"

import dynamic from "next/dynamic"

const MockupEditor = dynamic(
  () => import("@/components/mockup-editor/mockup-editor").then((mod) => mod.MockupEditor),
  { ssr: false }
)

export default function Page() {
  return <MockupEditor />
}
