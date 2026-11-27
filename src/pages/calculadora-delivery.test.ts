import { describe, expect, it } from 'vitest';
import { roundTo } from './CalculadoraMarketplace';

describe('Calculadora Delivery: arredondamento ,50 / ,90', () => {
  it('exemplo da tela: R$ 50 + entrega R$ 6,25 no plano Básico (16,69%)', () => {
    const preco = Math.ceil(((50 + 6.25) / (1 - 16.69 / 100)) * 100 - 1e-7) / 100;
    expect(preco).toBe(67.52);
    expect(roundTo(preco, 90)).toBe(67.9);
    expect(roundTo(preco, 50)).toBe(68.5); // o original dava 67,50: abaixo do preço calculado
  });

  it('nunca fica abaixo do valor', () => {
    for (let c = 1; c < 30000; c += 3) {
      const v = c / 100;
      for (const fim of [50, 90]) {
        const r = roundTo(v, fim);
        expect(r).toBeGreaterThanOrEqual(v);
        expect(r - v).toBeLessThan(1);
        expect(Math.round(r * 100) % 100).toBe(fim);
      }
    }
  });
});
