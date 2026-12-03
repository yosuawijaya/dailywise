import type { Budget, BudgetCardThemeId } from "@/types/domain";

export interface WalletCardAppearance {
  id: BudgetCardThemeId;
  label: string;
  /** Physical material finish gradient (anodized / brushed metal / matte carbon). */
  background: string;
  /** Subtle radial specular highlight layered over the base finish. */
  sheen: string;
  swatch: string;
  borderColor: string;
  chipTone: "silver" | "gold";
  progressTrack: string;
  progressFill: string;
  /** Optional hook for custom artwork if ever supplied. */
  backgroundImage?: string;
}

export const CARD_THEMES: Record<BudgetCardThemeId, WalletCardAppearance> = {
  obsidian: {
    id: "obsidian",
    label: "Matte Obsidian",
    background: "linear-gradient(135deg, #17191F 0%, #242832 46%, #101217 100%)",
    sheen: "radial-gradient(120% 90% at 15% 0%, rgba(255,255,255,0.10) 0%, transparent 58%)",
    swatch: "#1D2028",
    borderColor: "rgba(255, 255, 255, 0.16)",
    chipTone: "silver",
    progressTrack: "rgba(255, 255, 255, 0.16)",
    progressFill: "#E5E9F0",
  },
  cobalt: {
    id: "cobalt",
    label: "Brushed Sapphire",
    background: "linear-gradient(135deg, #0F213E 0%, #1B3968 48%, #0B172C 100%)",
    sheen: "radial-gradient(120% 90% at 18% 0%, rgba(168,204,255,0.14) 0%, transparent 58%)",
    swatch: "#1B3968",
    borderColor: "rgba(185, 212, 255, 0.20)",
    chipTone: "silver",
    progressTrack: "rgba(255, 255, 255, 0.16)",
    progressFill: "#B9D4FF",
  },
  forest: {
    id: "forest",
    label: "Private Emerald",
    background: "linear-gradient(135deg, #0F261F 0%, #1B4236 48%, #0A1B16 100%)",
    sheen: "radial-gradient(120% 90% at 18% 0%, rgba(182,235,213,0.12) 0%, transparent 58%)",
    swatch: "#1B4236",
    borderColor: "rgba(182, 235, 213, 0.18)",
    chipTone: "gold",
    progressTrack: "rgba(255, 255, 255, 0.16)",
    progressFill: "#BFE8D5",
  },
  ocean: {
    id: "ocean",
    label: "Anodized Slate",
    background: "linear-gradient(135deg, #142630 0%, #223E4D 48%, #0E1B22 100%)",
    sheen: "radial-gradient(120% 90% at 18% 0%, rgba(190,228,242,0.13) 0%, transparent 58%)",
    swatch: "#223E4D",
    borderColor: "rgba(190, 228, 242, 0.18)",
    chipTone: "silver",
    progressTrack: "rgba(255, 255, 255, 0.16)",
    progressFill: "#C4E5F2",
  },
  espresso: {
    id: "espresso",
    label: "Titanium Bronze",
    background: "linear-gradient(135deg, #251D18 0%, #3B2E27 48%, #181310 100%)",
    sheen: "radial-gradient(120% 90% at 18% 0%, rgba(247,221,196,0.12) 0%, transparent 58%)",
    swatch: "#3B2E27",
    borderColor: "rgba(240, 214, 190, 0.18)",
    chipTone: "gold",
    progressTrack: "rgba(255, 255, 255, 0.16)",
    progressFill: "#F2D9BF",
  },
  plum: {
    id: "plum",
    label: "Deep Bordeaux",
    background: "linear-gradient(135deg, #291622 0%, #442439 48%, #1A0E16 100%)",
    sheen: "radial-gradient(120% 90% at 18% 0%, rgba(245,205,228,0.12) 0%, transparent 58%)",
    swatch: "#442439",
    borderColor: "rgba(245, 205, 228, 0.18)",
    chipTone: "gold",
    progressTrack: "rgba(255, 255, 255, 0.16)",
    progressFill: "#F0C9DF",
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
 * Generates a deterministic 4-digit decorative suffix from the account ID
 * for visual bank-card styling (never a real payment card number).
 */
export function getDecorativeCardSuffix(id: string): string {
  const num = (hashString(`card:${id}`) % 9000) + 1000;
  return String(num);
}

/**
 * Resolves a budget's wallet card appearance.
 * Falls back to a deterministic distinct theme so legacy budgets without `cardTheme`
 * automatically get unique finishes.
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
