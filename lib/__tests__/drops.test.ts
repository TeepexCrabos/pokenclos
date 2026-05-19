import { describe, it, expect } from 'vitest';
import { DROP_QUANTITY_BY_RARITY, DROP_BASE_MINUTES_BY_RARITY } from '../data';

// ── Reproductions locales des fonctions (pas exportées depuis game-context) ──

function getDropQuantityModifier(bonheur: number): number {
  if (bonheur >= 0.8) return 1.5;
  if (bonheur >= 0.5) return 1.0;
  if (bonheur >= 0.2) return 0.6;
  return 0.2;
}

function getDropTimeModifier(bonheur: number): number {
  if (bonheur >= 1.0) return 1.0;
  if (bonheur >= 0.5) return 1.5;
  if (bonheur >  0.0) return 2.5;
  return 3.0;
}

function finalQty(rarity: keyof typeof DROP_QUANTITY_BY_RARITY, bonheur: number): number {
  return Math.max(1, Math.floor(DROP_QUANTITY_BY_RARITY[rarity] * getDropQuantityModifier(bonheur)));
}

function dropMinutes(rarity: keyof typeof DROP_BASE_MINUTES_BY_RARITY, bonheur: number, sante: number): number {
  const sickPenalty = sante === 0 ? 10 : 1;
  return DROP_BASE_MINUTES_BY_RARITY[rarity] * getDropTimeModifier(bonheur) * sickPenalty;
}

// ── Condition/Roll (copié depuis game-context pour les tests) ─────────

type SecondaryDropCondition =
  | { type: 'primary_resource'; resource: string }
  | { type: 'biome'; biomes: string[] }
  | { type: 'rarity_min'; rarity: 'very_common' | 'common' | 'uncommon' | 'rare' | 'very_rare' | 'legendary' }
  | { type: 'and'; conditions: SecondaryDropCondition[] }
  | { type: 'or'; conditions: SecondaryDropCondition[] };

const RARITY_ORDER = ['very_common', 'common', 'uncommon', 'rare', 'very_rare', 'legendary'];

const SECONDARY_DROPS: Array<{ resource: string; probability: number; condition: SecondaryDropCondition }> = [
  { resource: 'nut',    probability: 0.20, condition: { type: 'or', conditions: [{ type: 'primary_resource', resource: 'leaf' }, { type: 'primary_resource', resource: 'mushroom' }] } },
  { resource: 'oran',   probability: 0.15, condition: { type: 'or', conditions: [{ type: 'primary_resource', resource: 'leaf' }, { type: 'biome', biomes: ['forest', 'prairie'] }] } },
  { resource: 'peche',  probability: 0.12, condition: { type: 'primary_resource', resource: 'nectar' } },
  { resource: 'kika',   probability: 0.10, condition: { type: 'primary_resource', resource: 'ember' } },
  { resource: 'pamtre', probability: 0.08, condition: { type: 'and', conditions: [{ type: 'primary_resource', resource: 'water' }, { type: 'biome', biomes: ['swamp'] }] } },
  { resource: 'sitrus', probability: 0.08, condition: { type: 'or', conditions: [
    { type: 'and', conditions: [{ type: 'primary_resource', resource: 'leaf' }, { type: 'rarity_min', rarity: 'rare' }] },
    { type: 'biome', biomes: ['volcano'] },
  ]}},
];

function evalCond(cond: SecondaryDropCondition, primary: string, biome: string, rarity: string): boolean {
  switch (cond.type) {
    case 'primary_resource': return primary === cond.resource;
    case 'biome':            return cond.biomes.includes(biome);
    case 'rarity_min':       return RARITY_ORDER.indexOf(rarity) >= RARITY_ORDER.indexOf(cond.rarity);
    case 'and':              return cond.conditions.every(c => evalCond(c, primary, biome, rarity));
    case 'or':               return cond.conditions.some(c => evalCond(c, primary, biome, rarity));
  }
}

function eligibleSecondaries(primary: string, biome: string, rarity: string): string[] {
  return SECONDARY_DROPS.filter(d => evalCond(d.condition, primary, biome, rarity)).map(d => d.resource);
}

function rollCapped(eligible: typeof SECONDARY_DROPS): string[] {
  const succeeded = eligible.filter(() => true); // force all to succeed
  return succeeded.sort((a, b) => a.probability - b.probability).slice(0, 3).map(d => d.resource);
}

// ── Tests ─────────────────────────────────────────────────────────────

describe('Tâche 1 — quantité minimale', () => {
  it('very_common bonheur=0 produit au moins 1', () => {
    expect(finalQty('very_common', 0)).toBe(1); // Math.max(1, floor(1 * 0.2)) = Math.max(1, 0) = 1
  });
  it('common bonheur=0 produit au moins 1', () => {
    expect(finalQty('common', 0)).toBe(1);
  });
  it('uncommon bonheur=0.8 produit 3', () => {
    expect(finalQty('uncommon', 0.8)).toBe(3); // floor(2 * 1.5) = 3
  });
  it('legendary bonheur=1.0 produit 7 (floor(5*1.5))', () => {
    expect(finalQty('legendary', 1.0)).toBe(7); // floor(5 * 1.5) = 7
  });
});

describe('Tâche 2 — cohérence des temps', () => {
  it('very_common bonheur=1.0 sain → 5 min', () => {
    expect(dropMinutes('very_common', 1.0, 1)).toBe(5);
  });
  it('very_common bonheur=0.0 sain → 15 min (×3)', () => {
    expect(dropMinutes('very_common', 0.0, 1)).toBe(15);
  });
  it('very_common bonheur=1.0 sante=0 → 50 min (×10)', () => {
    expect(dropMinutes('very_common', 1.0, 0)).toBe(50);
  });
  it('legendary bonheur=1.0 sain → 15 min', () => {
    expect(dropMinutes('legendary', 1.0, 1)).toBe(15);
  });
  it('legendary bonheur=0.0 sante=0 → 450 min (×3 ×10)', () => {
    expect(dropMinutes('legendary', 0.0, 0)).toBe(450);
  });
});

describe('Tâche 3 — éligibilité drops secondaires Bulbizarre', () => {
  // Bulbizarre : leaf, forest, uncommon
  const eligible = eligibleSecondaries('leaf', 'forest', 'uncommon');

  it('éligible à nut (leaf)', ()  => expect(eligible).toContain('nut'));
  it('éligible à oran (leaf OU forest)', () => expect(eligible).toContain('oran'));
  it('NON éligible à sitrus (leaf OUI mais rarity_min rare, uncommon < rare)', () => {
    expect(eligible).not.toContain('sitrus');
  });
  it('NON éligible à peche (pas nectar)', () => expect(eligible).not.toContain('peche'));
  it('NON éligible à kika (pas ember)',   () => expect(eligible).not.toContain('kika'));
  it('NON éligible à pamtre (pas water)', () => expect(eligible).not.toContain('pamtre'));
});

describe('Tâche 3 — plafond de 3 drops secondaires', () => {
  it('garde max 3 même si 4+ réussissent', () => {
    // Créer 4 drops éligibles forcément réussis
    const fakePool: typeof SECONDARY_DROPS = [
      { resource: 'a', probability: 1.0, condition: { type: 'primary_resource', resource: 'X' } },
      { resource: 'b', probability: 0.9, condition: { type: 'primary_resource', resource: 'X' } },
      { resource: 'c', probability: 0.5, condition: { type: 'primary_resource', resource: 'X' } },
      { resource: 'd', probability: 0.3, condition: { type: 'primary_resource', resource: 'X' } },
    ];
    const result = rollCapped(fakePool);
    expect(result).toHaveLength(3);
    // Les 3 gardés doivent être les moins probables (d, c, b dans l'ordre probabilité croissante)
    expect(result[0]).toBe('d'); // 0.3
    expect(result[1]).toBe('c'); // 0.5
    expect(result[2]).toBe('b'); // 0.9
  });
});
