import os
import re

files_to_check = [
    "src/app/page.tsx",
    "src/features/landing/components/Hero.tsx",
    "src/features/landing/components/SavingsCalculator.tsx",
    "src/features/landing/components/FaqSection.tsx",
    "src/features/landing/components/RequestPilot.tsx",
    "src/features/landing/components/SmoothScroll.tsx",
    "src/app/manifest.ts",
    "src/app/layout.tsx",
    "src/lib/email.ts",
    "src/app/install/[id]/page.tsx",
    "src/app/ops/jobs/[id]/page.tsx",
    "src/lib/domain.ts",
    "README.md",
]

terms = [
    ("PWA", r"\bPWA\b"),
    ("offline", r"\boffline\b"),
    ("install to home screen", r"install\s+to\s+home\s+screen"),
    ("subsidy", r"\bsubsid(y|ies)\b"),
    ("warranty", r"\bwarrant(y|ies)\b"),
    ("immutable", r"\bimmutable\b"),
    ("tamper", r"\btamper\b"),
    ("audit", r"\baudit\b"),
    ("geotag", r"\bgeotag\b"),
    ("EXIF", r"\bEXIF\b"),
    ("SHA", r"\bSHA(-256)?\b"),
    ("dual sign-off", r"dual\s+sign-?off"),
    ("industry", r"\bindustr(y|ies)\b"),
]

results = []

for rel_path in files_to_check:
    if not os.path.exists(rel_path):
        continue
    with open(rel_path, "r", encoding="utf-8") as f:
        lines = f.readlines()
    for idx, line in enumerate(lines, 1):
        line_strip = line.strip()
        for term_name, pattern in terms:
            match = re.search(pattern, line_strip, re.IGNORECASE if term_name not in ["SHA", "EXIF", "PWA"] else 0)
            if match:
                results.append({
                    "file": rel_path,
                    "line": idx,
                    "term": term_name,
                    "matched": match.group(0),
                    "text": line_strip
                })

for r in results:
    print(f"{r['file']}:{r['line']} [{r['term']}] -> {r['text']}")
print(f"\nTotal matches: {len(results)}")
