export type RealmId =
  | "elysium"
  | "animora"
  | "aurelith"
  | "melodia"
  | "wanderia"
  | "memoria"
  | "infinity";

export interface RealmMetadata {
  id: RealmId;
  name: string;
  title: string;
  subtitle: string;
  artUrl: string;
  palette: [string, string];
  skyColors: {
    nadir: string;
    horizon: string;
    mid: string;
    zenith: string;
    fog: string;
    fogDensity: number;
    sunColor: string;
  };
  constellation: string;
  unlockRequirementStars: number;
  spawn: [number, number, number];
}

export const SEVEN_REALMS: RealmMetadata[] = [
  {
    id: "elysium",
    name: "Elysium",
    title: "The Elysium Realm",
    subtitle: "Heart of the Everlight",
    artUrl: "/art/realm-elysium.jpg",
    palette: ["#f6d58e", "#2d6a64"],
    skyColors: {
      nadir: "#0d162e",
      horizon: "#ebb086",
      mid: "#423970",
      zenith: "#0a112b",
      fog: "#2a274a",
      fogDensity: 0.0095,
      sunColor: "#ffe0a8",
    },
    constellation: "The Two Stars",
    unlockRequirementStars: 0,
    spawn: [0, 0, 12.8],
  },
  {
    id: "animora",
    name: "Animora",
    title: "The Animora Realm",
    subtitle: "Sanctuary of the Lumins",
    artUrl: "/art/realm-animora.jpg",
    palette: ["#48b878", "#8f6ae8"],
    skyColors: {
      nadir: "#0c221d",
      horizon: "#4a9278",
      mid: "#3b2c68",
      zenith: "#0a1126",
      fog: "#1b3634",
      fogDensity: 0.013,
      sunColor: "#c8ffd8",
    },
    constellation: "The Little Paw",
    unlockRequirementStars: 0,
    spawn: [0, 0, 12.0],
  },
  {
    id: "aurelith",
    name: "Aurelith",
    title: "The Aurelith Realm",
    subtitle: "Atelier of Stars & Gems",
    artUrl: "/art/realm-aurelith.jpg",
    palette: ["#e5be64", "#2858c8"],
    skyColors: {
      nadir: "#070d20",
      horizon: "#2b4f8c",
      mid: "#1b285c",
      zenith: "#040814",
      fog: "#101b3b",
      fogDensity: 0.011,
      sunColor: "#9bd6ff",
    },
    constellation: "The Celestial Crown",
    unlockRequirementStars: 0,
    spawn: [0, 0, 11.5],
  },
  {
    id: "melodia",
    name: "Melodia",
    title: "The Melodia Realm",
    subtitle: "Wind Harps & Aurora Hall",
    artUrl: "/art/realm-melodia.jpg",
    palette: ["#6ec4ff", "#f3ce7b"],
    skyColors: {
      nadir: "#1a2848",
      horizon: "#f2d6a2",
      mid: "#5986c4",
      zenith: "#14244d",
      fog: "#435c88",
      fogDensity: 0.0085,
      sunColor: "#fff1c8",
    },
    constellation: "The Melody Weaver",
    unlockRequirementStars: 2,
    spawn: [0, 0, 11.5],
  },
  {
    id: "wanderia",
    name: "Wanderia",
    title: "The Wanderia Realm",
    subtitle: "Pathways Across Seasons",
    artUrl: "/art/realm-wanderia.png",
    palette: ["#f2a6c4", "#5aa8b8"],
    skyColors: {
      nadir: "#1b2c3c",
      horizon: "#f6c9b8",
      mid: "#6e90bd",
      zenith: "#1b355c",
      fog: "#5b6d88",
      fogDensity: 0.0075,
      sunColor: "#ffe9c6",
    },
    constellation: "The Wanderer's Compass",
    unlockRequirementStars: 3,
    spawn: [0, 0, 12.5],
  },
  {
    id: "memoria",
    name: "Memoria",
    title: "The Memoria Realm",
    subtitle: "The Starry Archive",
    artUrl: "/art/realm-memoria.jpg",
    palette: ["#1e3268", "#f1cb7d"],
    skyColors: {
      nadir: "#040714",
      horizon: "#1d2c58",
      mid: "#0d1738",
      zenith: "#02040d",
      fog: "#0b122b",
      fogDensity: 0.0105,
      sunColor: "#f8d88a",
    },
    constellation: "The Memory Tree",
    unlockRequirementStars: 4,
    spawn: [0, 0, 11.5],
  },
  {
    id: "infinity",
    name: "Infinity",
    title: "The Infinity Realm",
    subtitle: "Everspring Clockwork Vault",
    artUrl: "/art/realm-infinity.png",
    palette: ["#0c1328", "#e8bf68"],
    skyColors: {
      nadir: "#020309",
      horizon: "#1c2246",
      mid: "#0a0e24",
      zenith: "#010207",
      fog: "#070b1d",
      fogDensity: 0.008,
      sunColor: "#ffd476",
    },
    constellation: "The Eternal Flame",
    unlockRequirementStars: 6,
    spawn: [0, 0, 13.0],
  },
];

export function getRealmMeta(id: RealmId): RealmMetadata {
  return SEVEN_REALMS.find((r) => r.id === id) ?? SEVEN_REALMS[0];
}
