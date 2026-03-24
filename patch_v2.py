with open('components/mockup-editor/upload-design-sheet.tsx', 'r') as f:
    text = f.read()

old_markup = """  return (
    <div
      className={cn(
        "relative mt-4 overflow-hidden rounded-[1.6rem] border border-slate-200 bg-[linear-gradient(180deg,#f5f6f8_0%,#eef1f5_100%)] shadow-[0_14px_36px_rgba(15,23,42,0.08)] transition-all duration-200",
        isExpanded ? "xl:scale-[1.03]" : ""
      )}
    >
      <div className={cn("w-full transition-all duration-200", isExpanded ? "aspect-[1.18]" : "aspect-square")}>"""

new_markup = """  return (
    <div className="relative h-full w-full bg-[linear-gradient(180deg,#f5f6f8_0%,#eef1f5_100%)]">
      <div className="h-full w-full">"""

text = text.replace(old_markup, new_markup)

with open('components/mockup-editor/upload-design-sheet.tsx', 'w') as f:
    f.write(text)
