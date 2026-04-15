import type { Plan } from '@prisma/client';

export type PlanConfig = {
  amountCents: number;
  currency: string;
  maxStyles: number;
  outputCount: number;
};

export const PLAN_CONFIG: Record<Plan, PlanConfig> = {
  TESTE: { amountCents: 990, currency: 'BRL', maxStyles: 1, outputCount: 5 },
  PADRAO: { amountCents: 2990, currency: 'BRL', maxStyles: 2, outputCount: 20 },
  PREMIUM: { amountCents: 5990, currency: 'BRL', maxStyles: 5, outputCount: 50 },
};

