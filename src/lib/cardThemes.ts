import type { Budget, BudgetCardThemeId } from "@/types/domain";

export interface WalletCardAppearance {
  id: BudgetCardThemeId;
  label: string;
  background: string;
  sheen: string;
  swatch: string;
  borderColor: string;
  chipTone: "silver" | "gold";
  progressTrack: string;
  progressFill: string;
  backgroundImage?: string;
}

export const CARD_THEMES: Record<BudgetCardThemeId, WalletCardAppearance> = {
  obsidian: {
    id: "obsidian",
    label: "Midnight Lavender",
    background: "linear-gradient(135deg, #171624 0%, #272340 48%, #12111C 100%)",
    sheen: "radial-gradient(120% 90% at 15% 0%, rgba(196,181,253,0.18) 0%, transparent 58%)",
    swatch: "#24203B",
    borderColor: "rgba(196, 181, 253, 0.24)",
    chipTone: "silver",
    progressTrack: "rgba(255, 255, 255, 0.15)",
    progressFill: "#C4B5FD",
  },
  cobalt: {
    id: "cobalt",
    label: "Electric Indigo",
    background: "linear-gradient(135deg, #101D3D 0%, #1F3B82 48%, #0C1530 100%)",
    sheen: "radial-gradient(120% 90% at 18% 0%, rgba(147,197,253,0.22) 0%, transparent 58%)",
    swatch: "#1F3B82",
    borderColor: "rgba(147, 197, 253, 0.26)",
    chipTone: "silver",
    progressTrack: "rgba(255, 255, 255, 0.16)",
    progressFill: "#93C5FD",
  },
  forest: {
    id: "forest",
    label: "Mint Noir",
    background: "linear-gradient(135deg, #0D2620 0%, #16483B 48%, #091B16 100%)",
    sheen: "radial-gradient(120% 90% at 18% 0%, rgba(110,231,183,0.20) 0%, transparent 58%)",
    swatch: "#16483B",
    borderColor: "rgba(110, 231, 183, 0.24)",
    chipTone: "gold",
    progressTrack: "rgba(255, 255, 255, 0.16)",
    progressFill: "#6EE7B7",
  },
  ocean: {
    id: "ocean",
    label: "Cyber Slate",
    background: "linear-gradient(135deg, #112632 0%, #1C4559 48%, #0C1B24 100%)",
    sheen: "radial-gradient(120% 90% at 18% 0%, rgba(165,243,252,0.18) 0%, transparent 58%)",
    swatch: "#1C4559",
    borderColor: "rgba(165, 243, 252, 0.22)",
    chipTone: "silver",
    progressTrack: "rgba(255, 255, 255, 0.16)",
    progressFill: "#A5F3FC",
  },
  espresso: {
    id: "espresso",
    label: "Warm Sand",
    background: "linear-gradient(135deg, #271E19 0%, #443328 48%, #1B1511 100%)",
    sheen: "radial-gradient(120% 90% at 18% 0%, rgba(253,230,138,0.16) 0%, transparent 58%)",
    swatch: "#443328",
    borderColor: "rgba(253, 230, 138, 0.22)",
    chipTone: "gold",
    progressTrack: "rgba(255, 255, 255, 0.16)",
    progressFill: "#FDE68A",
  },
  plum: {
    id: "plum",
    label: "Velvet Berry",
    background: "linear-gradient(135deg, #2B1528 0%, #4D2448 48%, #1C0D1A 100%)",
    sheen: "radial-gradient(120% 90% at 18% 0%, rgba(249,168,212,0.18) 0%, transparent 58%)",
    swatch: "#4D2448",
    borderColor: "rgba(249, 168, 212, 0.24)",
    chipTone: "gold",
    progressTrack: "rgba(255, 255, 255, 0.16)",
    progressFill: "#F9A8D4",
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

export function getDecorativeCardSuffix(id: string): string {
  const num = (hashString(`card:${id}`) % 9000) + 1000;
  return String(num);
}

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
