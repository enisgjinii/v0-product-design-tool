import re

with open('components/mockup-editor/upload-design-sheet.tsx', 'r') as f:
    lines = f.readlines()

new_lines = []
skip = False
for i, line in enumerate(lines):
    if line.strip() == '<div className="absolute bottom-3 left-3 z-10">':
        skip = True
    
    # After we see the matching </div> for this block, we can stop skipping
    # To keep it simple, I'll identify the line 453 which is `      </div>` explicitly.
    if skip and '        </div>' in line and lines[i+1].strip() == '</div>':
        # wait, let's just do line numbers.
        continue

# Better yet, regex.
