import type { Budget, BudgetCardThemeId } from "@/types/domain";

export interface WalletCardAppearance {
  id: BudgetCardThemeId;
  label: string;
  /** CSS background gradient (can be overridden when custom card images are added later). */
  background: string;
  swatch: string;
  borderColor: string;
  progressTrack: string;
  progressFill: string;
  /** Reserved hook for future user-supplied card artwork. */
  backgroundImage?: string;
}

export const CARD_THEMES: Record<BudgetCardThemeId, WalletCardAppearance> = {
  obsidian: {
    id: "obsidian",
    label: "Midnight City",
    background: "linear-gradient(135deg, #171A21 0%, #262B36 58%, #1E232D 100%)",
    backgroundImage: "/cards/obsidian.jpg",
    swatch: "#1F232C",
    borderColor: "rgba(255, 255, 255, 0.16)",
    progressTrack: "rgba(255, 255, 255, 0.22)",
    progressFill: "#FFFFFF",
  },
  cobalt: {
    id: "cobalt",
    label: "Evening Coast",
    background: "linear-gradient(135deg, #1B355C 0%, #2B5698 62%, #1E3E70 100%)",
    backgroundImage: "/cards/cobalt.jpg",
    swatch: "#2B5698",
    borderColor: "rgba(255, 255, 255, 0.18)",
    progressTrack: "rgba(255, 255, 255, 0.22)",
    progressFill: "#FFFFFF",
  },
  forest: {
    id: "forest",
    label: "Pine Forest",
    background: "linear-gradient(135deg, #1B3B31 0%, #2A5C4B 60%, #1F473A 100%)",
    backgroundImage: "/cards/forest.jpg",
    swatch: "#2A5C4B",
    borderColor: "rgba(255, 255, 255, 0.18)",
    progressTrack: "rgba(255, 255, 255, 0.22)",
    progressFill: "#D3F2E3",
  },
  ocean: {
    id: "ocean",
    label: "Nordic Fjord",
    background: "linear-gradient(135deg, #183842 0%, #265968 62%, #1C4552 100%)",
    backgroundImage: "/cards/ocean.jpg",
    swatch: "#265968",
    borderColor: "rgba(255, 255, 255, 0.18)",
    progressTrack: "rgba(255, 255, 255, 0.22)",
    progressFill: "#CBEBF7",
  },
  espresso: {
    id: "espresso",
    label: "Desert Dunes",
    background: "linear-gradient(135deg, #322620 0%, #523E34 62%, #3D2E27 100%)",
    backgroundImage: "/cards/espresso.jpg",
    swatch: "#4C3A31",
    borderColor: "rgba(255, 255, 255, 0.18)",
    progressTrack: "rgba(255, 255, 255, 0.22)",
    progressFill: "#FCE3C5",
  },
  plum: {
    id: "plum",
    label: "Dusk Ridge",
    background: "linear-gradient(135deg, #3A2232 0%, #5D364F 62%, #47283C 100%)",
    backgroundImage: "/cards/plum.jpg",
    swatch: "#563249",
    borderColor: "rgba(255, 255, 255, 0.18)",
    progressTrack: "rgba(255, 255, 255, 0.22)",
    progressFill: "#F8D7E8",
  },
};

export const CARD_THEME_LIST: WalletCardAppearance[] = [
  CARD_THEMES.obsidian,
  CARD_THEMES.cobalt,
  CARD_THEMES.forest,
  CARD_THEMES.ocean,
  CARD_THEMES.espresso,
  CARD_THEMES.plum,
];

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Resolves a budget's wallet card appearance.
 * Falls back to a deterministic distinct theme so legacy budgets without `cardTheme`
 * automatically get unique colors.
 */
export function resolveCardTheme(
  budget: Pick<Budget, "id" | "cardTheme">,
  fallbackIndex?: number
): WalletCardAppearance {
  if (budget.cardTheme && CARD_THEMES[budget.cardTheme]) {
    return CARD_THEMES[budget.cardTheme];
  }
  const idx =
    fallbackIndex !== undefined
      ? fallbackIndex % CARD_THEME_LIST.length
      : hashString(budget.id) % CARD_THEME_LIST.length;
  return CARD_THEME_LIST[idx];
}

export function getDefaultThemeForNewBudget(existingCount: number): BudgetCardThemeId {
  return CARD_THEME_LIST[existingCount % CARD_THEME_LIST.length].id;
}
