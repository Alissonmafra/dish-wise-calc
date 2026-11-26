/**
 * Calculadora de preço para marketplaces (iFood, Keeta, 99Food): que preço anunciar para que,
 * depois das taxas e dos custos adicionais do delivery, sobre o mesmo valor do balcão.
 *
 * Funções puras, sem tela. Não entram custos de produção: o resultado é o "saldo após taxas e
 * custos adicionais", não lucro. Nenhuma taxa vem preenchida: tudo é configuração do usuário.
 */

export type PlataformaId = 'ifood' | 'keeta' | '99food';
export type Modalidade = 'propria' | 'parceira';
export type ChaveTaxa = 'comissao' | 'pagamento' | 'antecipacao' | 'outros';
/** Sobre o que a taxa incide (modo avançado). */
export type BaseTaxa = 'anunciado' | 'aposDescontoLoja' | 'aposDescontoTotal';
export type Arredondamento = 'nenhum' | '50' | '90';
export type Financiamento = 'loja' | 'plataforma' | 'teto' | 'manual';

export const PLATAFORMAS: { id: PlataformaId; nome: string }[] = [
  { id: 'ifood', nome: 'iFood' }, { id: 'keeta', nome: 'Keeta' }, { id: '99food', nome: '99Food' },
];
export const MODALIDADES: { id: Modalidade; nome: string }[] = [
  { id: 'propria', nome: 'Entrega própria' }, { id: 'parceira', nome: 'Entrega parceira da plataforma' },
];
export const TAXAS: { id: ChaveTaxa; nome: string; opcional?: boolean }[] = [
  { id: 'comissao', nome: 'Comissão da plataforma' }, { id: 'pagamento', nome: 'Pagamento online' },
  { id: 'antecipacao', nome: 'Antecipação de repasse', opcional: true }, { id: 'outros', nome: 'Outros percentuais', opcional: true },
];
export const BASES: { id: BaseTaxa; nome: string; d: string }[] = [
  { id: 'anunciado', nome: 'Preço anunciado', d: 'o preço do cardápio, antes de qualquer desconto' },
  { id: 'aposDescontoLoja', nome: 'Após o desconto da loja', d: 'preço anunciado menos a parte do desconto que a loja paga' },
  { id: 'aposDescontoTotal', nome: 'Após todo o desconto', d: 'o que o cliente paga: preço anunciado menos o desconto inteiro' },
];

export interface ConfigEntrega {
  /** liquido: o usuário informa o que a loja paga de fato; detalhado: bruto − subsídio − contribuição */
  modo: 'liquido' | 'detalhado';
  liquido: number;
  bruto: number;
  subsidio: number;
  contribuicao: number;
  /** Ticket médio dos produtos por pedido, antes de descontos e sem frete (na base do balcão) */
  ticket: number;
  distribuicao: 'proporcional' | 'quantidade';
  qtdMedia: number;
}

export interface ConfigSimulador {
  valorElegivel: number;
  pct: number;
  limite: number | null;
  financiamento: Financiamento;
  tetoLoja: number;
  manualLoja: number;
  manualPlataforma: number;
}

/** Desconto ao cliente sobre o próprio preço (modo avançado). Valores em R$ são por pedido. */
export interface ConfigDescontoAvancado {
  pct: number;
  limitePedido: number | null;
  financiamento: Exclude<Financiamento, 'manual'> | 'manual';
  tetoLojaPedido: number;
  /** Na divisão manual do modo avançado: % do desconto que a loja paga */
  manualLojaPct: number;
}

export interface ConfigPlataforma {
  taxas: Record<ChaveTaxa, number>;
  avancado: boolean;
  bases: Record<ChaveTaxa, BaseTaxa>;
  incluirCampanha: boolean;
  incluirFrete: boolean;
  acumular: boolean;
  /** Provisão de campanha em R$ por pedido (modo padrão) */
  campanhaLoja: number;
  campanhaOutras: number;
  descontoAvancado: ConfigDescontoAvancado;
  entrega: ConfigEntrega;
  simulador: ConfigSimulador;
}

export interface ProdutoCalc {
  nome: string;
  precoBalcao: number;
  embalagem: number;
  outrosCustos: number;
  arredondamento: Arredondamento;
}

export interface CalcMarketplaceState {
  produto: ProdutoCalc;
  plataforma: PlataformaId;
  modalidade: Record<PlataformaId, Modalidade>;
  /** Chave `${plataforma}:${modalidade}` */
  configs: Partial<Record<string, ConfigPlataforma>>;
}

/**
 * Taxas públicas de referência (pesquisa de 26/11/2026). Não são o contrato de cada loja:
 * a tela mostra a fonte e pede para conferir. A Keeta não publica taxas (proposta caso a caso).
 */
export interface Referencia { taxas: Partial<Record<ChaveTaxa, number>>; nota: string }
export const REFERENCIA_DATA = '26/11/2026';
export const TAXAS_REFERENCIA: Partial<Record<string, Referencia>> = {
  'ifood:propria': { taxas: { comissao: 12, pagamento: 3.2 }, nota: 'Plano Básico do iFood: comissão de 12% e 3,2% de pagamento online. Há também mensalidade (não entra no preço do item).' },
  'ifood:parceira': { taxas: { comissao: 23, pagamento: 3.2 }, nota: 'Plano Entrega do iFood: comissão de 23% e 3,2% de pagamento online. Há também mensalidade (não entra no preço do item).' },
  '99food:propria': { taxas: { comissao: 10.9, pagamento: 3.2 }, nota: '99Food com entrega própria: comissão de 10,9% e 3,2% de pagamento online (guias de mercado; a 99 não publica a taxa de pagamento).' },
  '99food:parceira': { taxas: { comissao: 8.9, pagamento: 3.2 }, nota: '99Food com entrega da 99: comissão de 8,9% e 3,2% de pagamento online. A taxa de entrega por quilômetro não é percentual: informe-a em Entrega grátis.' },
};
export const SEM_REFERENCIA: Partial<Record<PlataformaId, string>> = {
  keeta: 'A Keeta não publica comissão nem taxas: as condições vêm na proposta para cada loja. Preencha com os valores do seu contrato.',
};

export const chaveConfig = (p: PlataformaId, m: Modalidade) => `${p}:${m}`;

export const configVazia = (): ConfigPlataforma => ({
  taxas: { comissao: 0, pagamento: 0, antecipacao: 0, outros: 0 },
  avancado: false,
  bases: { comissao: 'anunciado', pagamento: 'anunciado', antecipacao: 'anunciado', outros: 'anunciado' },
  incluirCampanha: false, incluirFrete: false, acumular: true,
  campanhaLoja: 0, campanhaOutras: 0,
  descontoAvancado: { pct: 0, limitePedido: null, financiamento: 'loja', tetoLojaPedido: 0, manualLojaPct: 100 },
  entrega: { modo: 'liquido', liquido: 0, bruto: 0, subsidio: 0, contribuicao: 0, ticket: 0, distribuicao: 'proporcional', qtdMedia: 1 },
  simulador: { valorElegivel: 0, pct: 0, limite: null, financiamento: 'loja', tetoLoja: 0, manualLoja: 0, manualPlataforma: 0 },
});

export const estadoInicial = (): CalcMarketplaceState => ({
  produto: { nome: '', precoBalcao: 0, embalagem: 0, outrosCustos: 0, arredondamento: '90' },
  plataforma: 'ifood',
  modalidade: { ifood: 'propria', keeta: 'propria', '99food': 'propria' },
  configs: {},
});

/** Config salva, completada com os campos que faltarem (configs gravadas por versões antigas). */
export function lerConfig(s: CalcMarketplaceState, p: PlataformaId, m: Modalidade): ConfigPlataforma {
  const v = configVazia(), c = s.configs[chaveConfig(p, m)];
  // Sem nenhuma taxa preenchida, começa pelas taxas de referência da plataforma
  const ref = TAXAS_REFERENCIA[chaveConfig(p, m)];
  const semTaxas = !c?.taxas || Object.values(c.taxas).every(t => !(t > 0));
  if (ref && semTaxas) v.taxas = { ...v.taxas, ...ref.taxas };
  if (!c) return v;
  return {
    ...v, ...c,
    taxas: semTaxas ? v.taxas : { ...v.taxas, ...c.taxas }, bases: { ...v.bases, ...c.bases },
    descontoAvancado: { ...v.descontoAvancado, ...c.descontoAvancado },
    entrega: { ...v.entrega, ...c.entrega }, simulador: { ...v.simulador, ...c.simulador },
  };
}

/** Altera só a configuração de uma plataforma + modalidade. */
export function atualizarConfig(s: CalcMarketplaceState, p: PlataformaId, m: Modalidade, mudar: (c: ConfigPlataforma) => ConfigPlataforma): CalcMarketplaceState {
  return { ...s, configs: { ...s.configs, [chaveConfig(p, m)]: mudar(lerConfig(s, p, m)) } };
}

/** Sem nenhuma taxa preenchida: a configuração ainda não foi feita. */
export const configPendente = (s: CalcMarketplaceState, p: PlataformaId, m: Modalidade) =>
  Object.values(lerConfig(s, p, m).taxas).every(t => !(t > 0));

/** As taxas em uso são exatamente as de referência (ninguém ajustou ainda). */
export function usandoReferencia(s: CalcMarketplaceState, p: PlataformaId, m: Modalidade): Referencia | null {
  const ref = TAXAS_REFERENCIA[chaveConfig(p, m)];
  if (!ref) return null;
  const t = lerConfig(s, p, m).taxas;
  return TAXAS.every(x => (t[x.id] || 0) === (ref.taxas[x.id] || 0)) ? ref : null;
}

// ---------- dinheiro ----------

const EPS = 1e-9;
/** Converte "1.234,56", "60,00", "60.5" ou "R$ 60" em número; vazio ou inválido → null. */
export function lerNumero(texto: string): number | null {
  let t = String(texto ?? '').trim().replace(/[R$\s%]/g, '');
  if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
const centavos = (v: number) => Math.round(v * 100);
/** Arredonda para cima ao centavo (sem cair no centavo de cima por erro de ponto flutuante). */
export const paraCimaCentavo = (v: number) => Math.ceil(v * 100 - 1e-7) / 100;
export const arredondar2 = (v: number) => Math.round(v * 100) / 100;

/** Próximo preço comercial igual ou acima do mínimo. */
export function precoComercial(minimo: number, tipo: Arredondamento): number {
  if (tipo === 'nenhum') return minimo;
  const final = tipo === '50' ? 50 : 90;
  const c = centavos(minimo), reais = Math.floor(c / 100);
  const candidato = reais * 100 + final;
  return (candidato >= c ? candidato : candidato + 100) / 100;
}

// ---------- rateio de custos por pedido ----------

/** Fração de um pedido atribuída a uma unidade do produto, ou null se não der para calcular. */
export function pesoDoProduto(precoBalcao: number, e: ConfigEntrega): number | null {
  if (e.distribuicao === 'quantidade') return e.qtdMedia > 0 ? 1 / e.qtdMedia : null;
  return e.ticket > 0 ? precoBalcao / e.ticket : null;
}

export function freteLiquido(e: ConfigEntrega): number {
  return e.modo === 'detalhado' ? Math.max(0, e.bruto - e.subsidio - e.contribuicao) : Math.max(0, e.liquido);
}

// ---------- simulador do benefício ao cliente ----------

export interface ResultadoBeneficio { descontoTotal: number; parteLoja: number; partePlataforma: number; erro?: string }

export function simularBeneficio(s: ConfigSimulador): ResultadoBeneficio {
  if (s.pct < 0 || s.pct > 100) return { descontoTotal: 0, parteLoja: 0, partePlataforma: 0, erro: 'O desconto deve ficar entre 0% e 100%.' };
  let total = Math.max(0, s.valorElegivel) * s.pct / 100;
  if (s.limite != null && s.limite >= 0) total = Math.min(total, s.limite);
  total = arredondar2(total);
  if (s.financiamento === 'loja') return { descontoTotal: total, parteLoja: total, partePlataforma: 0 };
  if (s.financiamento === 'plataforma') return { descontoTotal: total, parteLoja: 0, partePlataforma: total };
  if (s.financiamento === 'teto') {
    const loja = arredondar2(Math.min(total, Math.max(0, s.tetoLoja)));
    return { descontoTotal: total, parteLoja: loja, partePlataforma: arredondar2(total - loja) };
  }
  const r = { descontoTotal: total, parteLoja: arredondar2(s.manualLoja), partePlataforma: arredondar2(s.manualPlataforma) };
  if (r.parteLoja < 0 || r.partePlataforma < 0) return { ...r, erro: 'As participações não podem ser negativas.' };
  if (Math.abs(r.parteLoja + r.partePlataforma - total) > 0.005) {
    return { ...r, erro: `As participações somam ${(r.parteLoja + r.partePlataforma).toFixed(2).replace('.', ',')}, mas o desconto é ${total.toFixed(2).replace('.', ',')}.` };
  }
  return r;
}

// ---------- cálculo do preço ----------

export interface Deducoes {
  preco: number;
  taxas: number;
  /** Parte da loja nas campanhas (provisão fixa ou desconto do modo avançado) */
  campanha: number;
  frete: number;
  custosAdicionais: number;
  saldo: number;
  /** Modo avançado: desconto total ao cliente e parte paga pela plataforma */
  descontoCliente: number;
  descontoPlataforma: number;
}

export interface ResultadoPreco {
  ok: boolean;
  erro?: string;
  avisos: string[];
  minimo: number;
  sugerido: number;
  noMinimo: Deducoes;
  noSugerido: Deducoes;
  taxaTotalPct: number;
  /** Rateio por unidade: frete e campanha, antes de aplicar a regra de acúmulo */
  fretePorUnidade: number;
  campanhaPorUnidade: number;
  aumentoPct: number;
  cenario: string;
}

const vazioDeducoes = (preco = 0): Deducoes => ({ preco, taxas: 0, campanha: 0, frete: 0, custosAdicionais: 0, saldo: 0, descontoCliente: 0, descontoPlataforma: 0 });
const falha = (erro: string, avisos: string[] = []): ResultadoPreco => ({
  ok: false, erro, avisos, minimo: 0, sugerido: 0, noMinimo: vazioDeducoes(), noSugerido: vazioDeducoes(),
  taxaTotalPct: 0, fretePorUnidade: 0, campanhaPorUnidade: 0, aumentoPct: 0, cenario: '',
});

/** Valores de entrada que não podem ser negativos. */
function negativos(produto: ProdutoCalc, c: ConfigPlataforma): string | null {
  const e = c.entrega, d = c.descontoAvancado;
  const campos: [string, number | null][] = [
    ['embalagem', produto.embalagem], ['outros custos', produto.outrosCustos], ['participação da loja', c.campanhaLoja],
    ['outras campanhas', c.campanhaOutras], ['custo de entrega', e.liquido], ['custo bruto da entrega', e.bruto],
    ['subsídio da plataforma', e.subsidio], ['contribuição do cliente', e.contribuicao], ['ticket médio', e.ticket],
    ['limite do desconto', d.limitePedido], ['teto da loja', d.tetoLojaPedido],
    ...TAXAS.map(t => [t.nome, c.taxas[t.id]] as [string, number]),
  ];
  const ruim = campos.find(([, v]) => v != null && (!Number.isFinite(v) || v < 0));
  return ruim ? `O campo ${ruim[0]} não pode ser negativo.` : null;
}

export function calcularPreco(produto: ProdutoCalc, c: ConfigPlataforma): ResultadoPreco {
  const avisos: string[] = [];
  if (!(produto.precoBalcao > 0)) return falha('Informe o preço do balcão/salão.');
  const neg = negativos(produto, c);
  if (neg) return falha(neg);

  const taxaTotalPct = TAXAS.reduce((s, t) => s + (c.taxas[t.id] || 0), 0);
  if (taxaTotalPct >= 100) return falha('A soma das taxas precisa ser menor que 100%.');

  // Rateio por unidade do que é cobrado por pedido
  const usaFrete = c.incluirFrete, usaCampanhaFixa = c.incluirCampanha && !c.avancado;
  const d0 = c.descontoAvancado;
  const rateiaDesconto = c.avancado && c.incluirCampanha && (d0.limitePedido != null || d0.financiamento === 'teto');
  const peso = usaFrete || usaCampanhaFixa || rateiaDesconto ? pesoDoProduto(produto.precoBalcao, c.entrega) : 1;
  if (peso == null) {
    return falha(c.entrega.distribuicao === 'quantidade'
      ? 'Informe a quantidade média de unidades por pedido para ratear frete e campanha.'
      : 'Informe o ticket médio por pedido para ratear frete e campanha.');
  }
  if (c.entrega.distribuicao === 'proporcional' && peso > 1 && (usaFrete || c.incluirCampanha)) {
    avisos.push('O preço do produto é maior que o ticket médio de referência: o rateio atribui a ele mais de um pedido inteiro.');
  }
  const fretePorUnidade = freteLiquido(c.entrega) * peso;
  const campanhaPorUnidade = (c.campanhaLoja + c.campanhaOutras) * peso;

  // Pedido com campanha e frete grátis ao mesmo tempo, ou uma coisa ou outra
  let frete = usaFrete ? fretePorUnidade : 0;
  let campanhaFixa = usaCampanhaFixa ? campanhaPorUnidade : 0;
  if (usaFrete && usaCampanhaFixa && !c.acumular) {
    if (frete >= campanhaFixa) campanhaFixa = 0; else frete = 0;
    avisos.push('Campanha e frete grátis não acumulam: entra só o maior dos dois por pedido.');
  }
  const custosAdicionais = produto.embalagem + produto.outrosCustos;
  const cenario = !c.incluirCampanha && !usaFrete ? 'Sem campanha'
    : c.incluirCampanha && usaFrete ? (c.acumular ? 'Campanha + frete' : 'Campanha ou frete (o maior)')
    : c.incluirCampanha ? 'Somente campanha' : 'Somente frete';

  const deducoes = (preco: number): Deducoes => {
    if (!c.avancado) {
      const taxas = preco * taxaTotalPct / 100;
      return { preco, taxas, campanha: campanhaFixa, frete, custosAdicionais, saldo: preco - taxas - campanhaFixa - frete - custosAdicionais, descontoCliente: 0, descontoPlataforma: 0 };
    }
    // Modo avançado: a campanha é um desconto sobre o preço; a parte da plataforma financia o
    // desconto (não é custo da loja), a parte da loja sai do que a loja recebe.
    const d = c.descontoAvancado;
    let total = c.incluirCampanha ? preco * Math.min(Math.max(d.pct, 0), 100) / 100 : 0;
    if (c.incluirCampanha && d.limitePedido != null) total = Math.min(total, d.limitePedido * peso);
    const loja = d.financiamento === 'loja' ? total : d.financiamento === 'plataforma' ? 0
      : d.financiamento === 'teto' ? Math.min(total, d.tetoLojaPedido * peso)
      : total * Math.min(Math.max(d.manualLojaPct, 0), 100) / 100;
    const base: Record<BaseTaxa, number> = { anunciado: preco, aposDescontoLoja: preco - loja, aposDescontoTotal: preco - total };
    const taxas = TAXAS.reduce((s, t) => s + base[c.bases[t.id]] * (c.taxas[t.id] || 0) / 100, 0);
    return {
      preco, taxas, campanha: loja, frete, custosAdicionais,
      saldo: preco - loja - taxas - frete - custosAdicionais, descontoCliente: total, descontoPlataforma: total - loja,
    };
  };

  const alvo = produto.precoBalcao;
  let minimoExato: number;
  if (!c.avancado) {
    // Custos fixos entram ANTES da divisão: também pagam taxa
    minimoExato = (alvo + frete + campanhaFixa + custosAdicionais) / (1 - taxaTotalPct / 100);
  } else {
    const r = resolverNumericamente(p => deducoes(p).saldo, alvo);
    if (r == null) return falha('Com essas taxas e esse desconto, nenhum preço deixa o saldo desejado. Reduza o desconto, a participação da loja ou as taxas.', avisos);
    minimoExato = r;
  }
  if (!Number.isFinite(minimoExato) || minimoExato <= 0) return falha('Não foi possível calcular com esses valores.', avisos);

  let minimo = paraCimaCentavo(minimoExato);
  // Garantia depois de arredondar (ponto flutuante e descontos com teto)
  for (let i = 0; i < 100 && deducoes(minimo).saldo < alvo - EPS; i++) minimo = arredondar2(minimo + 0.01);
  if (deducoes(minimo).saldo < alvo - EPS) return falha('Não foi possível achar um preço que preserve o valor do balcão.', avisos);

  let sugerido = precoComercial(minimo, produto.arredondamento);
  for (let i = 0; i < 100 && deducoes(sugerido).saldo < alvo - EPS; i++) sugerido = precoComercial(arredondar2(sugerido + 0.01), produto.arredondamento);

  return {
    ok: true, avisos, minimo, sugerido,
    noMinimo: deducoes(minimo), noSugerido: deducoes(sugerido),
    taxaTotalPct, fretePorUnidade, campanhaPorUnidade,
    aumentoPct: (sugerido / alvo - 1) * 100, cenario,
  };
}

/** Menor preço com saldo(preço) ≥ alvo, por bisseção; null se nenhum preço chega lá. */
export function resolverNumericamente(saldo: (p: number) => number, alvo: number): number | null {
  let baixo = 0, alto = Math.max(1, alvo);
  for (let i = 0; saldo(alto) < alvo; i++) {
    if (i >= 60 || !Number.isFinite(saldo(alto))) return null; // até ~1e18 vezes o alvo: inviável
    baixo = alto; alto *= 2;
  }
  for (let i = 0; i < 200 && alto - baixo > 1e-7; i++) {
    const meio = (baixo + alto) / 2;
    if (saldo(meio) >= alvo) alto = meio; else baixo = meio;
  }
  return alto;
}
