export type ModelOption = {
  id: string
  name: string
  category: string
  path: string
}

export const MODEL_OPTIONS: ModelOption[] = [
  {
    id: "dram-6-black",
    name: "6 DRAM Black",
    category: "DRAM Bottles",
    path: "/models/6-dram/6 DRAM BLACK.glb",
  },
  {
    id: "dram-19-black",
    name: "19 DRAM Black",
    category: "DRAM Bottles",
    path: "/models/19-dram/19 DRAM BLACK.glb",
  },
  {
    id: "dram-30-black",
    name: "30 DRAM Black",
    category: "DRAM Bottles",
    path: "/models/30-dram/30 DRAM BLACK.glb",
  },
  {
    id: "dram-60-black",
    name: "60 DRAM Black",
    category: "DRAM Bottles",
    path: "/models/60-dram/60 DRAM BLACK.glb",
  },
  {
    id: "pet-jar-32oz-clear-white",
    name: "32 OZ PET Jar (Clear / White Lid)",
    category: "PET Jars",
    path: "/models/pet-jars/32 OZ GALLON CLEAR PET ROUND WIDE- MOUTH PLASTIC JAR - CLEAR WITH WHITE LID.glb",
  },
  {
    id: "mylar-16g-black",
    name: "16g Black Mylar Bag",
    category: "Mylar Bags",
    path: "/models/mylar-bags/16 Grams Black Mylar Bags Fresh-Lock Pouch - 1-2 oz - Smell Proof Bag.glb",
  },
  {
    id: "poptop-78-black",
    name: "Pre-roll Pop-top Tube 78mm (Black)",
    category: "Pop-top Tubes",
    path: "/models/pop-top tubes/PRE-ROLL POP-TOP TUBE 78MM - BLACK.glb",
  },
  {
    id: "blunt-king-black",
    name: "King Size Blunt & Lighter Tube (Black)",
    category: "Blunt Tubes",
    path: "/models/blunt-tubes/KING SIZE BLUNT & LIGHTER POPTOP TUBE BLACK.glb",
  },
  {
    id: "aviator-60-clear-black",
    name: "Aviator Bottle 60ML (Clear / Black)",
    category: "Aviator Bottles",
    path: "/models/aviator bottle/60ML AVIATOR CR BOTTLE CLEAR WITH BLACK.glb",
  },
  {
    id: "spiral-60-clear-black",
    name: "Spiral Bottle 60ML (Clear / Black)",
    category: "Spiral Bottles",
    path: "/models/sprial bottles/60ML SPIRAL CR BOTTLE clear with black.glb",
  },
]

export const MODEL_CATEGORIES = Array.from(
  new Set(MODEL_OPTIONS.map((model) => model.category))
)
