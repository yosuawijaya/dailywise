"use client";

import * as React from "react";
import {
  Briefcase,
  Car,
  Coffee,
  CreditCard,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Plane,
  Receipt,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Utensils,
  Wallet,
  Zap,
} from "lucide-react";

export interface CategoryVisual {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  bg: string;
  fg: string;
}

const CATEGORY_VISUALS: Array<{ match: RegExp; visual: CategoryVisual }> = [
  {
    match: /food|dining|restaurant|meal|eat/i,
    visual: { icon: Utensils, bg: "bg-[#60A5FA]/15", fg: "text-[#93C5FD]" },
  },
  {
    match: /coffee|cafe|drink|snack/i,
    visual: { icon: Coffee, bg: "bg-[#FBBF24]/15", fg: "text-[#FCD34D]" },
  },
  {
    match: /grocer|market|supermarket/i,
    visual: { icon: ShoppingBag, bg: "bg-[#34D399]/15", fg: "text-[#6EE7B7]" },
  },
  {
    match: /shop|cloth|fashion|apparel|retail/i,
    visual: { icon: ShoppingBag, bg: "bg-[#A78BFA]/18", fg: "text-[#C4B5FD]" },
  },
  {
    match: /transport|transit|commute|fuel|gas|car|uber|taxi/i,
    visual: { icon: Car, bg: "bg-[#34D399]/15", fg: "text-[#6EE7B7]" },
  },
  {
    match: /hous|rent|home|mortgage|household/i,
    visual: { icon: Home, bg: "bg-[#A78BFA]/18", fg: "text-[#C4B5FD]" },
  },
  {
    match: /bill|utilit|electric|internet|phone|subscri|recharge/i,
    visual: { icon: Zap, bg: "bg-[#FBBF24]/15", fg: "text-[#FCD34D]" },
  },
  {
    match: /health|medical|pharmacy|fitness|gym/i,
    visual: { icon: HeartPulse, bg: "bg-[#FB7185]/15", fg: "text-[#FDA4AF]" },
  },
  {
    match: /entertain|movie|game|music|fun|leisure/i,
    visual: { icon: Film, bg: "bg-[#60A5FA]/15", fg: "text-[#93C5FD]" },
  },
  {
    match: /travel|flight|hotel|trip|vacation/i,
    visual: { icon: Plane, bg: "bg-[#60A5FA]/15", fg: "text-[#93C5FD]" },
  },
  {
    match: /edu|school|tuition|book|course|study/i,
    visual: { icon: GraduationCap, bg: "bg-[#A78BFA]/18", fg: "text-[#C4B5FD]" },
  },
  {
    match: /salary|payroll|wage|freelance|work|client/i,
    visual: { icon: Briefcase, bg: "bg-[#C4F82A]/16", fg: "text-[#D9FF66]" },
  },
  {
    match: /bonus|reward|cashback/i,
    visual: { icon: Sparkles, bg: "bg-[#C4F82A]/16", fg: "text-[#D9FF66]" },
  },
  {
    match: /gift|family|allowance/i,
    visual: { icon: Gift, bg: "bg-[#34D399]/15", fg: "text-[#6EE7B7]" },
  },
  {
    match: /invest|dividend|interest|saving/i,
    visual: { icon: TrendingUp, bg: "bg-[#34D399]/15", fg: "text-[#6EE7B7]" },
  },
  {
    match: /card|credit|bank|fee/i,
    visual: { icon: CreditCard, bg: "bg-[#A78BFA]/18", fg: "text-[#C4B5FD]" },
  },
];

export function getCategoryVisual(category: string, isIncome = false): CategoryVisual {
  for (const entry of CATEGORY_VISUALS) {
    if (entry.match.test(category)) {
      return entry.visual;
    }
  }
  if (isIncome) {
    return { icon: Wallet, bg: "bg-[#C4F82A]/16", fg: "text-[#D9FF66]" };
  }
  return { icon: Receipt, bg: "bg-[#A78BFA]/16", fg: "text-[#C4B5FD]" };
}
