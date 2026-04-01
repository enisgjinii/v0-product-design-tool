export type ModelOption = {
  id: string
  name: string
  category: string
  path: string
}

export const MODEL_OPTIONS: ModelOption[] = [
  // DRAM Bottles - Small sizes
  {
    id: "dram-6-black",
    name: "6 DRAM Black",
    category: "DRAM Bottles",
    path: "/models/6-dram/6 DRAM BLACK.glb",
  },
  {
    id: "dram-6-white",
    name: "6 DRAM White",
    category: "DRAM Bottles", 
    path: "/models/6-dram/6 DRAM WHITE.glb",
  },
  {
    id: "dram-13-black",
    name: "13 DRAM Black",
    category: "DRAM Bottles",
    path: "/models/13-dram/13 DRAM BLACK.glb",
  },
  {
    id: "dram-13-white",
    name: "13 DRAM White",
    category: "DRAM Bottles",
    path: "/models/13-dram/13 DRAM WHITE.glb", 
  },
  {
    id: "dram-19-black",
    name: "19 DRAM Black",
    category: "DRAM Bottles",
    path: "/models/19-dram/19 DRAM BLACK.glb",
  },
  {
    id: "dram-19-white",
    name: "19 DRAM White",
    category: "DRAM Bottles",
    path: "/models/19-dram/19 DRAM WHITE.glb",
  },
  // DRAM Bottles - Medium sizes
  {
    id: "dram-30-black",
    name: "30 DRAM Black",
    category: "DRAM Bottles",
    path: "/models/30-dram/30 DRAM BLACK.glb",
  },
  {
    id: "dram-30-white", 
    name: "30 DRAM White",
    category: "DRAM Bottles",
    path: "/models/30-dram/30 DRAM WHITE.glb",
  },
  {
    id: "dram-60-black",
    name: "60 DRAM Black",
    category: "DRAM Bottles",
    path: "/models/60-dram/60 DRAM BLACK.glb",
  },
  {
    id: "dram-60-white",
    name: "60 DRAM White",
    category: "DRAM Bottles",
    path: "/models/60-dram/60 DRAM  WHITE.glb",
  },
  // DRAM Bottles - Large sizes
  {
    id: "dram-90-black",
    name: "90 DRAM Black",
    category: "DRAM Bottles",
    path: "/models/90-dram/90 DRAM BLACK.glb",
  },
  {
    id: "dram-90-white",
    name: "90 DRAM White", 
    category: "DRAM Bottles",
    path: "/models/90-dram/90 DRAM WHITE.glb",
  },
  // PET Jars - Various sizes
  {
    id: "pet-jar-16oz-clear",
    name: "16 OZ PET Jar (Clear)",
    category: "PET Jars",
    path: "/models/pet-jars/16OZ GALLON CLEAR PET ROUND WIDE- MOUTH PLASTIC JAR - CLEAR WITH WHITE LID.glb",
  },
  {
    id: "pet-jar-32oz-clear-white",
    name: "32 OZ PET Jar (Clear / White Lid)",
    category: "PET Jars",
    path: "/models/pet-jars/32 OZ GALLON CLEAR PET ROUND WIDE- MOUTH PLASTIC JAR - CLEAR WITH WHITE LID.glb",
  },
  {
    id: "pet-jar-64oz-clear",
    name: "64 OZ PET Jar (Clear)",
    category: "PET Jars",
    path: "/models/pet-jars/1 GALLON CLEAR PET ROUND WIDE- MOUTH PLASTIC JAR - CLEAR WITH WHITE LID.glb",
  },
  // Mylar Bags - Different weights
  {
    id: "mylar-8g-black",
    name: "8g Black Mylar Bag",
    category: "Mylar Bags",
    path: "/models/mylar-bags/7 Grams Black Mylar Bags Fresh-Lock Pouch - 14 oz - Smell Proof Bag.glb",
  },
  {
    id: "mylar-16g-black",
    name: "16g Black Mylar Bag",
    category: "Mylar Bags",
    path: "/models/mylar-bags/16 Grams Black Mylar Bags Fresh-Lock Pouch - 1-2 oz - Smell Proof Bag.glb",
  },
  {
    id: "mylar-28g-black",
    name: "28g Black Mylar Bag",
    category: "Mylar Bags",
    path: "/models/mylar-bags/28 Grams Black Mylar Bags Fresh-Lock Pouch – 1 oz – Smell Proof Bag.glb",
  },
  // Pre-roll Tubes
  {
    id: "poptop-78-black",
    name: "Pre-roll Pop-top Tube 78mm (Black)",
    category: "Pop-top Tubes",
    path: "/models/pop-top tubes/PRE-ROLL POP-TOP TUBE 78MM - BLACK.glb",
  },
  {
    id: "poptop-78-white",
    name: "Pre-roll Pop-top Tube 78mm (White)",
    category: "Pop-top Tubes",
    path: "/models/pop-top tubes/PRE-ROLL POP-TOP TUBE 78MM - WHITE.glb",
  },
  {
    id: "poptop-98-black",
    name: "Pre-roll Pop-top Tube 98mm (Black)",
    category: "Pop-top Tubes", 
    path: "/models/pop-top tubes/TOP TUBE 98MM-WHITE.glb",
  },
  // Blunt Tubes
  {
    id: "blunt-king-black",
    name: "King Size Blunt & Lighter Tube (Black)",
    category: "Blunt Tubes",
    path: "/models/blunt-tubes/KING SIZE BLUNT & LIGHTER POPTOP TUBE BLACK.glb",
  },
  {
    id: "blunt-king-white",
    name: "King Size Blunt & Lighter Tube (White)",
    category: "Blunt Tubes",
    path: "/models/blunt-tubes/KING SIZE BLUNT & LIGHTER POPTOP TUBE WHITE.glb",
  },
  // Bottles - Various styles
  {
    id: "aviator-30-clear-black",
    name: "Aviator Bottle 30ML (Clear / Black)",
    category: "Aviator Bottles",
    path: "/models/aviator bottle/30ML AVIATOR CR BOTTLE CLEAR WITH BLACK .glb",
  },
  {
    id: "aviator-60-clear-black",
    name: "Aviator Bottle 60ML (Clear / Black)",
    category: "Aviator Bottles",
    path: "/models/aviator bottle/60ML AVIATOR CR BOTTLE CLEAR WITH BLACK.glb",
  },
  {
    id: "spiral-30-clear-black",
    name: "Spiral Bottle 30ML (Clear / Black)",
    category: "Spiral Bottles",
    path: "/models/sprial bottles/30MLS SPIRAL CR BOTTLE clear with black.glb",
  },
  {
    id: "spiral-60-clear-black",
    name: "Spiral Bottle 60ML (Clear / Black)",
    category: "Spiral Bottles",
    path: "/models/sprial bottles/60ML SPIRAL CR BOTTLE clear with black.glb",
  },
  // Grinders
  {
    id: "grinder-small-black",
    name: "Small Grinder (Black)",
    category: "Grinders",
    path: "/models/grinders/GRINDER WITH 4OZ STORAGE JAR - MATTE BLACK.glb",
  },
  {
    id: "grinder-large-silver",
    name: "Large Grinder (Silver)",
    category: "Grinders", 
    path: "/models/grinders/GRINDER WITH 4OZ STORAGE JAR - MATTALIC SILVER .glb",
  },
]

export const MODEL_CATEGORIES = Array.from(
  new Set(MODEL_OPTIONS.map((model) => model.category))
)
