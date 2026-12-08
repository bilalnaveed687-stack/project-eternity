export interface GemMaterialDef {
  id: string;
  name: string;
  color: string;
  realmHint: string;
}

export const GEM_MATERIALS: GemMaterialDef[] = [
  { id: "sapphire-star", name: "Aurelith Sapphire", color: "#4da3ff", realmHint: "Found in Aurelith Crystal Caverns" },
  { id: "amber-dawn", name: "Everlight Amber", color: "#ffbf47", realmHint: "Gathered in Elysium" },
  { id: "amethyst-bloom", name: "Animora Amethyst", color: "#b67dff", realmHint: "Found near Animora Mushrooms" },
  { id: "pearl-melody", name: "Celestial Pearl", color: "#f6efe4", realmHint: "Resonates in Melodia" },
];

export interface JewelryRecipeDef {
  id: string;
  name: string;
  kind: "necklace" | "ring" | "crown" | "bracelet";
  materials: string[];
  starId: string;
  description: string;
  lore: string;
}

export const JEWELRY_RECIPES: JewelryRecipeDef[] = [
  {
    id: "everlight-pendant",
    name: "Everlight Pendant",
    kind: "necklace",
    materials: ["amber-dawn", "sapphire-star"],
    starId: "aurelith-everlight-pendant",
    description: "A brushed-gold crescent cradle holding a luminous sapphire heart.",
    lore: "The signature heirloom of Project Eternity—warm as dawn over Elysium.",
  },
  {
    id: "celestial-bloom-ring",
    name: "Celestial Bloom Ring",
    kind: "ring",
    materials: ["amethyst-bloom", "amber-dawn"],
    starId: "aurelith-everlight-pendant",
    description: "Delicate filigree petals wrapped around an amethyst drop.",
    lore: "Crafted when flowers of Animora meet the golden light of Aurelith.",
  },
  {
    id: "aurora-crown",
    name: "Aurora Crown",
    kind: "crown",
    materials: ["sapphire-star", "pearl-melody", "amber-dawn"],
    starId: "aurelith-aurora-crown",
    description: "A slender celestial circlet crowned with twin sapphire stars.",
    lore: "Each star in the circlet mirrors the two connected stars overhead.",
  },
  {
    id: "starlight-bracelet",
    name: "Starlight Bracelet",
    kind: "bracelet",
    materials: ["pearl-melody", "amethyst-bloom"],
    starId: "aurelith-aurora-crown",
    description: "Braided gold wire threaded with luminous pearls.",
    lore: "Chiming softly whenever Angela extends her hand to a Lumin.",
  },
];

export interface OutfitPaletteDef {
  id: string;
  name: string;
  robeColor: string;
  sashColor: string;
  trimColor: string;
}

export const OUTFIT_PALETTES: OutfitPaletteDef[] = [
  { id: "classic-ivory", name: "Elysium Dawn (Canonical)", robeColor: "#f1eadc", sashColor: "#174e52", trimColor: "#e7bd66" },
  { id: "sapphire-velvet", name: "Aurelith Midnight", robeColor: "#e7ecf8", sashColor: "#1f3d7a", trimColor: "#f0c96d" },
  { id: "sakura-wander", name: "Wanderia Blossom", robeColor: "#f8ebf0", sashColor: "#6d3b5c", trimColor: "#f2c679" },
  { id: "forest-sage", name: "Animora Glade", robeColor: "#eef5ed", sashColor: "#265947", trimColor: "#e8c468" },
];

export interface SanctuaryItemDef {
  id: string;
  name: string;
  description: string;
}

export const SANCTUARY_ITEMS: SanctuaryItemDef[] = [
  { id: "lotus-lantern", name: "Floating Lotus Lantern", description: "Casts a gentle champagne glow beside your Sanctuary table." },
  { id: "crystal-vase", name: "Aurelith Crystal Vase", description: "Holds luminous Animora blossoms in sapphire crystal." },
  { id: "star-music-box", name: "Melodia Music Box", description: "Plays your composed melody whenever you visit home." },
  { id: "constellation-globe", name: "Celestial Astrolabe", description: "Rotates slowly, mirroring every constellation you've lit." },
];
