with open('components/mockup-editor/upload-design-sheet.tsx', 'r') as f:
    text = f.read()

import re

old1 = 'className="relative w-full shrink-0 overflow-hidden rounded-[1.5rem] border border-slate-200 bg-white shadow-sm xl:w-[400px]"'
new1 = 'className="relative w-full shrink-0 overflow-hidden rounded-[1.5rem] border border-slate-200 bg-white shadow-sm xl:w-[55%]"'

text = text.replace(old1, new1)

with open('components/mockup-editor/upload-design-sheet.tsx', 'w') as f:
    f.write(text)
