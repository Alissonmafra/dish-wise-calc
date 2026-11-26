/**
 * Preço de venda sugerido pela fórmula da tela PV: CMV / (1 − DNA − margem).
 * O precoVenda salvo só é atualizado quando a tela PV é aberta; recalcular com o CMV e o
 * DNA de agora evita mostrar um preço velho. null quando DNA + margem ≥ 100%.
 */
export function pvAtualizado(cmv: number, dnaTotal: number, margem: number): number | null {
  const divisor = 1 - dnaTotal / 100 - margem / 100;
  return divisor > 0 ? cmv / divisor : null;
}

/** Preço do combo a partir da soma dos avulsos, e o que sobra nele depois do custo e do DNA. */
export function precoCombo(de: number, por: number, cmv: number, dnaTotal: number) {
  const lucro = por * (1 - dnaTotal / 100) - cmv;
  return {
    economia: de - por,
    economiaPct: de > 0 ? (1 - por / de) * 100 : 0,
    lucro,
    lucroPct: por > 0 ? (lucro / por) * 100 : 0,
  };
}

/** Menor preço que paga o custo e o DNA (lucro zero); null quando o DNA é ≥ 100%. */
export function precoMinimo(cmv: number, dnaTotal: number): number | null {
  return pvAtualizado(cmv, dnaTotal, 0);
}
