function normalizeMeshName(name) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
}
console.log(normalizeMeshName("CGAB1-10MLV3002"))
console.log(normalizeMeshName("CGAB1-10MLV3.002"))
