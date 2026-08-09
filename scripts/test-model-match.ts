import modelsManifest from "../public/models-manifest.json"
import {
  findBestModelMatch,
  normalizeModelSearchText,
  type ManifestModel,
} from "../lib/model-match"

const models = (modelsManifest.models as ManifestModel[]).filter((model) => typeof model.path === "string")

const cases = [
  {
    name: "10oz 300cc Spiral Wide Mouth (should NOT match)",
    query:
      "10oz-300cc-spiral-wide-mouth-container-with-integrated-liner-tamper-evident-break-off-band-opaque-white-container-with-opaque-white-closure-120-count 10OZ (300CC) SPIRAL WIDE MOUTH CONTAINER CGSC1-10OZWM-OWH-OWH",
    expectMatched: false,
  },
  {
    name: "10oz 220cc Spiral XL clear white (should match exact)",
    query: "10oz 220cc spiral cr xl container clear with white lid",
    expectMatched: true,
    expectPathIncludes: "10OZ (220CC) SPIRAL CR XL CONTAINER clear with white lid",
  },
  {
    name: "16oz PET jar (should match)",
    query: "16oz gallon clear pet round wide mouth plastic jar clear with white lid",
    expectMatched: true,
    expectPathIncludes: "16OZ GALLON CLEAR PET ROUND",
  },
  {
    name: "13 dram black (should match)",
    query: "13 dram black child resistant",
    expectMatched: true,
    expectPathIncludes: "13 DRAM",
  },
] as const

let failed = 0

for (const testCase of cases) {
  const result = findBestModelMatch(normalizeModelSearchText(testCase.query), models)
  const path = result.model?.path ?? ""
  const pathOk = "expectPathIncludes" in testCase ? path.includes(testCase.expectPathIncludes) : true
  const ok = result.matched === testCase.expectMatched && pathOk

  if (!ok) failed += 1

  console.log(
    `${ok ? "PASS" : "FAIL"} | ${testCase.name} | matched=${result.matched} score=${result.score} path=${path || "(none)"}`
  )
}

if (failed > 0) {
  console.error(`\n${failed} case(s) failed`)
  process.exit(1)
}

console.log("\nAll model-match cases passed")
