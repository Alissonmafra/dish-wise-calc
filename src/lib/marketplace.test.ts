import { describe, expect, it } from 'vitest';
import {
  atualizarConfig, calcularPreco, configPendente, configVazia, usandoReferencia, estadoInicial, freteLiquido, lerConfig, lerNumero,
  pesoDoProduto, precoComercial, simularBeneficio, type ConfigPlataforma, type ProdutoCalc,
} from './marketplace';

const produto = (precoBalcao: number, extra: Partial<ProdutoCalc> = {}): ProdutoCalc =>
  ({ nome: '', precoBalcao, embalagem: 0, outrosCustos: 0, arredondamento: 'nenhum', ...extra });

/** 26,2% de taxas; campanha e frete inteiros numa unidade (1 unidade por pedido). */
function cenario60(mudar: Partial<ConfigPlataforma> = {}): ConfigPlataforma {
  const c = configVazia();
  return {
    ...c,
    taxas: { comissao: 23, pagamento: 3.2, antecipacao: 0, outros: 0 },
    entrega: { ...c.entrega, distribuicao: 'quantidade', qtdMedia: 1 },
    ...mudar,
  };
}

describe('preço mínimo no modo padrão', () => {
  it('1. balcão 60, taxas 26,2%, campanha R$ 5 → 88,08', () => {
    const r = calcularPreco(produto(60), cenario60({ incluirCampanha: true, campanhaLoja: 5 }));
    expect(r.ok).toBe(true);
    expect(r.minimo).toBe(88.08);
    expect(r.noMinimo.saldo).toBeGreaterThanOrEqual(60);
  });

  it('2. mesmo cenário + R$ 5 de frete → 94,86', () => {
    const c = cenario60({ incluirCampanha: true, campanhaLoja: 5, incluirFrete: true, acumular: true });
    c.entrega.liquido = 5;
    expect(calcularPreco(produto(60), c).minimo).toBe(94.86);
  });

  it('3. campanha R$ 5 + frete R$ 9,99 → 101,62', () => {
    const c = cenario60({ incluirCampanha: true, campanhaLoja: 5, incluirFrete: true, acumular: true });
    c.entrega.liquido = 9.99;
    const r = calcularPreco(produto(60), c);
    expect(r.minimo).toBe(101.62);
    // as taxas incidem também sobre o valor que cobre frete e campanha
    expect(r.noMinimo.taxas).toBeCloseTo(101.62 * 0.262, 6);
  });

  it('o saldo no preço mínimo nunca fica abaixo do balcão', () => {
    for (const balcao of [0.01, 1, 9.99, 33.33, 60, 127.45, 999.99]) {
      for (const t of [0, 5.5, 26.2, 49.99, 99]) {
        const c = cenario60({ taxas: { comissao: t, pagamento: 0, antecipacao: 0, outros: 0 } });
        const r = calcularPreco(produto(balcao, { embalagem: 1.37 }), c);
        expect(r.noMinimo.saldo).toBeGreaterThanOrEqual(balcao - 1e-9);
        expect(r.noMinimo.saldo - 0.01 * (1 - t / 100)).toBeLessThan(balcao); // e é o menor centavo possível
      }
    }
  });
});

describe('rateio de frete', () => {
  it('4. produto R$ 50, ticket R$ 80, frete líquido R$ 10 → R$ 6,25 por unidade', () => {
    const c = configVazia();
    c.entrega = { ...c.entrega, liquido: 10, ticket: 80, distribuicao: 'proporcional' };
    expect(freteLiquido(c.entrega) * pesoDoProduto(50, c.entrega)!).toBeCloseTo(6.25, 10);
    c.incluirFrete = true;
    expect(calcularPreco(produto(50), c).noMinimo.frete).toBeCloseTo(6.25, 10);
  });

  it('modo detalhado: bruto − subsídio − contribuição, nunca negativo', () => {
    const e = { ...configVazia().entrega, modo: 'detalhado' as const, bruto: 12, subsidio: 3, contribuicao: 2, liquido: 99 };
    expect(freteLiquido(e)).toBe(7);
    expect(freteLiquido({ ...e, subsidio: 20 })).toBe(0);
  });

  it('por quantidade: divide pelo nº médio de unidades, não cobra o pedido inteiro de cada item', () => {
    const c = configVazia();
    c.incluirFrete = true;
    c.entrega = { ...c.entrega, liquido: 10, distribuicao: 'quantidade', qtdMedia: 4 };
    expect(calcularPreco(produto(20), c).noMinimo.frete).toBe(2.5);
  });

  it('avisa quando o produto vale mais que o ticket médio', () => {
    const c = configVazia();
    c.incluirFrete = true;
    c.entrega = { ...c.entrega, liquido: 10, ticket: 40 };
    expect(calcularPreco(produto(50), c).avisos.join(' ')).toMatch(/maior que o ticket/);
  });
});

describe('simulador do benefício', () => {
  it('5. R$ 90 com 50%, loja paga até R$ 5 → 45 / 5 / 40', () => {
    const r = simularBeneficio({ valorElegivel: 90, pct: 50, limite: null, financiamento: 'teto', tetoLoja: 5, manualLoja: 0, manualPlataforma: 0 });
    expect(r).toEqual({ descontoTotal: 45, parteLoja: 5, partePlataforma: 40 });
  });

  it('respeita o limite do desconto', () => {
    const r = simularBeneficio({ valorElegivel: 90, pct: 50, limite: 20, financiamento: 'loja', tetoLoja: 0, manualLoja: 0, manualPlataforma: 0 });
    expect(r.descontoTotal).toBe(20);
    expect(r.parteLoja).toBe(20);
  });

  it('divisão manual precisa somar o desconto', () => {
    const base = { valorElegivel: 100, pct: 10, limite: null, financiamento: 'manual' as const, tetoLoja: 0 };
    expect(simularBeneficio({ ...base, manualLoja: 4, manualPlataforma: 5 }).erro).toBeTruthy();
    expect(simularBeneficio({ ...base, manualLoja: 4, manualPlataforma: 6 }).erro).toBeUndefined();
  });

  it('percentual fora de 0–100% é recusado', () => {
    expect(simularBeneficio({ valorElegivel: 100, pct: 120, limite: null, financiamento: 'loja', tetoLoja: 0, manualLoja: 0, manualPlataforma: 0 }).erro).toBeTruthy();
  });
});

describe('arredondamento comercial', () => {
  it('6. nunca abaixo do mínimo', () => {
    expect(precoComercial(67.5, '50')).toBe(67.5);
    expect(precoComercial(67.51, '50')).toBe(68.5);
    expect(precoComercial(67.9, '90')).toBe(67.9);
    expect(precoComercial(67.91, '90')).toBe(68.9);
    expect(precoComercial(67.12, '90')).toBe(67.9);
    for (let c = 1; c < 20000; c += 7) {
      const v = c / 100;
      expect(precoComercial(v, '50')).toBeGreaterThanOrEqual(v);
      expect(precoComercial(v, '90')).toBeGreaterThanOrEqual(v);
    }
  });

  it('recalcula as deduções no preço comercial', () => {
    const r = calcularPreco(produto(60, { arredondamento: '90' }), cenario60({ incluirCampanha: true, campanhaLoja: 5 }));
    expect(r.sugerido).toBe(88.9);
    expect(r.noSugerido.taxas).toBeCloseTo(88.9 * 0.262, 8);
    expect(r.noSugerido.saldo).toBeCloseTo(88.9 - 88.9 * 0.262 - 5, 8);
  });
});

describe('sem contar duas vezes', () => {
  it('7a. campanha e frete que não acumulam: entra só o maior', () => {
    const c = cenario60({ incluirCampanha: true, campanhaLoja: 5, incluirFrete: true, acumular: false });
    c.entrega.liquido = 9.99;
    const r = calcularPreco(produto(60), c);
    expect(r.noMinimo.campanha + r.noMinimo.frete).toBe(9.99);
    expect(r.minimo).toBe(94.84); // (60 + 9,99) / 0,738
  });

  it('7b. modo avançado não soma a provisão fixa de campanha ao desconto', () => {
    const c = cenario60({ avancado: true, incluirCampanha: true, campanhaLoja: 5 });
    c.descontoAvancado = { ...c.descontoAvancado, pct: 0 };
    const r = calcularPreco(produto(60), c);
    expect(r.noMinimo.campanha).toBe(0);
    expect(r.minimo).toBe(81.31); // 60 / 0,738: sem os R$ 5 fixos
  });

  it('avançado sem desconto e tudo sobre o preço anunciado = modo padrão', () => {
    const p = produto(47.3, { embalagem: 1.2 });
    const padrao = calcularPreco(p, cenario60());
    const avancado = calcularPreco(p, cenario60({ avancado: true }));
    expect(avancado.minimo).toBe(padrao.minimo);
  });

  it('desconto da loja sem teto, taxas após o desconto: fórmula fechada', () => {
    const c = cenario60({ avancado: true, incluirCampanha: true });
    c.bases = { comissao: 'aposDescontoTotal', pagamento: 'aposDescontoTotal', antecipacao: 'aposDescontoTotal', outros: 'aposDescontoTotal' };
    c.descontoAvancado = { ...c.descontoAvancado, pct: 10, financiamento: 'loja' };
    const r = calcularPreco(produto(60, { embalagem: 2 }), c);
    const exato = 62 / ((1 - 0.1) * (1 - 0.262));
    expect(r.minimo).toBe(Math.ceil(exato * 100 - 1e-7) / 100);
    expect(r.noMinimo.saldo).toBeGreaterThanOrEqual(60);
  });

  it('parte da plataforma no desconto não é custo da loja', () => {
    const c = cenario60({ avancado: true, incluirCampanha: true });
    c.descontoAvancado = { ...c.descontoAvancado, pct: 20, financiamento: 'plataforma' };
    const r = calcularPreco(produto(60), c);
    expect(r.noMinimo.campanha).toBe(0);
    expect(r.noMinimo.descontoPlataforma).toBeCloseTo(r.noMinimo.descontoCliente, 10);
    expect(r.minimo).toBe(81.31);
  });

  it('combinação inviável é recusada, sem preço errado', () => {
    const c = cenario60({ avancado: true, incluirCampanha: true });
    c.taxas = { comissao: 60, pagamento: 0, antecipacao: 0, outros: 0 };
    c.descontoAvancado = { ...c.descontoAvancado, pct: 50, financiamento: 'loja' };
    const r = calcularPreco(produto(60), c);
    expect(r.ok).toBe(false);
    expect(r.erro).toMatch(/nenhum preço/);
  });
});

describe('validações', () => {
  it('taxas somando 100% ou mais', () => {
    expect(calcularPreco(produto(60), cenario60({ taxas: { comissao: 70, pagamento: 30, antecipacao: 0, outros: 0 } })).ok).toBe(false);
  });
  it('preço do balcão zerado e valores negativos', () => {
    expect(calcularPreco(produto(0), cenario60()).ok).toBe(false);
    expect(calcularPreco(produto(10, { embalagem: -1 }), cenario60()).ok).toBe(false);
  });
  it('rateio sem ticket médio pede o dado em vez de dividir por zero', () => {
    const c = configVazia();
    c.incluirFrete = true;
    c.entrega.liquido = 10;
    const r = calcularPreco(produto(50), c);
    expect(r.ok).toBe(false);
    expect([r.minimo, r.sugerido, r.noMinimo.saldo].every(Number.isFinite)).toBe(true);
  });
  it('entrada no formato brasileiro', () => {
    expect(lerNumero('60,00')).toBe(60);
    expect(lerNumero('1.234,56')).toBe(1234.56);
    expect(lerNumero('R$ 67,90')).toBe(67.9);
    expect(lerNumero('1.500')).toBe(1500);
    expect(lerNumero('26.2')).toBe(26.2);
    expect(lerNumero('')).toBeNull();
    expect(lerNumero('abc')).toBeNull();
  });
});

describe('configurações', () => {
  it('8. independentes por plataforma e modalidade', () => {
    let s = estadoInicial();
    s = atualizarConfig(s, 'ifood', 'propria', c => ({ ...c, taxas: { ...c.taxas, comissao: 12 } }));
    s = atualizarConfig(s, 'ifood', 'parceira', c => ({ ...c, taxas: { ...c.taxas, comissao: 23 } }));
    s = atualizarConfig(s, 'keeta', 'propria', c => ({ ...c, campanhaLoja: 4 }));
    expect(lerConfig(s, 'ifood', 'propria').taxas.comissao).toBe(12);
    expect(lerConfig(s, 'ifood', 'parceira').taxas.comissao).toBe(23);
    expect(lerConfig(s, 'keeta', 'propria').taxas.comissao).toBe(0);
    expect(lerConfig(s, 'keeta', 'propria').campanhaLoja).toBe(4);
    expect(lerConfig(s, 'ifood', 'propria').campanhaLoja).toBe(0);
    expect(lerConfig(s, '99food', 'parceira').campanhaLoja).toBe(0);
  });

  it('sem taxas preenchidas, usa as de referência; a Keeta fica pendente', () => {
    let s = estadoInicial();
    expect(lerConfig(s, 'ifood', 'propria').taxas).toMatchObject({ comissao: 12, pagamento: 3.2 });
    expect(lerConfig(s, 'ifood', 'parceira').taxas).toMatchObject({ comissao: 23, pagamento: 3.2 });
    expect(lerConfig(s, '99food', 'parceira').taxas.comissao).toBe(8.9);
    expect(configPendente(s, 'keeta', 'propria')).toBe(true);
    expect(usandoReferencia(s, 'ifood', 'propria')).not.toBeNull();
    // ajuste do usuário prevalece e não volta para a referência
    s = atualizarConfig(s, 'ifood', 'propria', c => ({ ...c, taxas: { ...c.taxas, comissao: 14 } }));
    expect(lerConfig(s, 'ifood', 'propria').taxas).toMatchObject({ comissao: 14, pagamento: 3.2 });
    expect(usandoReferencia(s, 'ifood', 'propria')).toBeNull();
    // mudar outra coisa não apaga a referência
    s = atualizarConfig(s, 'ifood', 'parceira', c => ({ ...c, campanhaLoja: 3 }));
    expect(lerConfig(s, 'ifood', 'parceira').taxas.comissao).toBe(23);
  });
});
