// O restaurante fictício das imagens da ajuda. Nada aqui é real: as imagens ficam públicas.
export const AGORA = '2026-11-18T10:20:00-03:00';
export const API = 'https://demo.invalid';
const HOJE = '2026-11-18';
const dia = n => { const d = new Date(`${HOJE}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export const USUARIOS = {
  cliente: { id: '00000000-0000-4000-8000-000000000001', email: 'voce@exemplo.com.br', nome: 'Cantina Modelo', role: 'cliente' },
  admin: { id: '00000000-0000-4000-8000-0000000000aa', email: 'admin@exemplo.com.br', nome: 'Mafra Ads', role: 'admin' },
};

// ---------- cadastros ----------
const ins = (id, nome, quantidadeComprada, unidade, precoPago, percentualPerda = 0) =>
  ({ id, nome, quantidadeComprada, unidade, precoPago, percentualPerda, quantidadeReal: 0, precoReal: 0, custoPorUnidade: 0 });
const insumos = [
  ins('i-blend', 'Blend bovino', 1000, 'g', 34.9, 5), ins('i-pao', 'Pão brioche', 1, 'un', 1.8), ins('i-queijo', 'Queijo mussarela', 1000, 'g', 38, 2),
  ins('i-bacon', 'Bacon fatiado', 1000, 'g', 42, 8), ins('i-alface', 'Alface', 300, 'g', 4.5, 20), ins('i-tomate', 'Tomate', 1000, 'g', 8.9, 12),
  ins('i-batata', 'Batata palito congelada', 2000, 'g', 27.8), ins('i-oleo', 'Óleo de algodão', 900, 'ml', 8.4), ins('i-farinha', 'Farinha de trigo', 1000, 'g', 5.2),
  ins('i-molho', 'Molho de tomate', 1000, 'g', 8.5), ins('i-ovo', 'Ovo', 30, 'un', 21), ins('i-leite', 'Leite condensado', 395, 'g', 6.9),
  ins('i-laranja', 'Laranja', 1000, 'g', 4.2, 45), ins('i-refri', 'Refrigerante lata 350 ml', 1, 'un', 2.89), ins('i-caixa', 'Caixa para hambúrguer', 1, 'un', 0.65),
  ins('i-caixapizza', 'Caixa para pizza', 1, 'un', 1.9), ins('i-copo', 'Copo 300 ml com tampa', 1, 'un', 0.38),
];
const receitas = [
  { id: 'r-maionese', nome: 'Maionese da casa', quantidadeProduzida: 500, unidade: 'g', custoTotal: 0, custoPorUnidade: 0, ingredientes: [{ id: 'ri1', insumoId: 'i-oleo', quantidade: 400 }, { id: 'ri2', insumoId: 'i-ovo', quantidade: 3 }] },
  { id: 'r-massa', nome: 'Massa de pizza', quantidadeProduzida: 1500, unidade: 'g', custoTotal: 0, custoPorUnidade: 0, ingredientes: [{ id: 'ri3', insumoId: 'i-farinha', quantidade: 1000 }, { id: 'ri4', insumoId: 'i-oleo', quantidade: 60 }] },
];
let n = 0;
const it = (tipo, referenciaId, quantidade) => ({ id: `pi${++n}`, tipo, referenciaId, quantidade });
const prod = (id, nome, ...ingredientes) => ({ id, nome, ingredientes, custoEmbalagem: 0, cmv: 0 });
const produtos = [
  prod('p-classico', 'Hambúrguer clássico', it('insumo', 'i-pao', 1), it('insumo', 'i-blend', 130), it('insumo', 'i-queijo', 30), it('insumo', 'i-alface', 15), it('insumo', 'i-tomate', 25), it('receita', 'r-maionese', 20), it('insumo', 'i-caixa', 1)),
  prod('p-bacon', 'Hambúrguer com bacon', it('insumo', 'i-pao', 1), it('insumo', 'i-blend', 150), it('insumo', 'i-queijo', 40), it('insumo', 'i-bacon', 50), it('receita', 'r-maionese', 20), it('insumo', 'i-caixa', 1)),
  prod('p-batata', 'Batata frita', it('insumo', 'i-batata', 250), it('insumo', 'i-oleo', 60)),
  prod('p-pizza', 'Pizza marguerita', it('receita', 'r-massa', 350), it('insumo', 'i-molho', 120), it('insumo', 'i-queijo', 250), it('insumo', 'i-tomate', 80), it('insumo', 'i-caixapizza', 1)),
  prod('p-pudim', 'Pudim', it('insumo', 'i-leite', 90), it('insumo', 'i-ovo', 1), it('insumo', 'i-copo', 1)),
  prod('p-refri', 'Refrigerante lata', it('insumo', 'i-refri', 1)),
  prod('p-suco', 'Suco de laranja 300 ml', it('insumo', 'i-laranja', 300), it('insumo', 'i-copo', 1)),
];
const custoIns = i => i.precoPago / (i.quantidadeComprada * (1 - i.percentualPerda / 100));
const ci = id => custoIns(insumos.find(x => x.id === id));
const cr = id => { const r = receitas.find(x => x.id === id); return r.ingredientes.reduce((s, g) => s + ci(g.insumoId) * g.quantidade, 0) / r.quantidadeProduzida; };
const CMV = Object.fromEntries(produtos.map(p => [p.id, p.ingredientes.reduce((s, g) => s + (g.tipo === 'insumo' ? ci : cr)(g.referenciaId) * g.quantidade, 0)]));
const NOMES = Object.fromEntries(produtos.map(p => [p.id, p.nome]));

// ---------- financeiro ----------
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const FAT = [0, 0, 0, 0, 0, 0, 0, 58200, 61400, 63900, 0, 0];
const despesas = [['Aluguel', 3800], ['Energia', 1450], ['Água', 320], ['Internet e sistema', 390], ['Contabilidade', 620], ['Pró-labore', 4500], ['Tráfego e agência', 1800], ['Gás', 680]];
const DNA = 39.02;

// ---------- vendas ----------
const PRECO = { 'p-classico': 22.9, 'p-bacon': 27.9, 'p-batata': 13.9, 'p-pizza': 49.9, 'p-pudim': 9.9, 'p-refri': 6.9, 'p-suco': 9.9 };
const venda = (i, d, produtoId, quantidade, canal) => {
  const precoUnitario = PRECO[produtoId], cmvUnitario = CMV[produtoId], cv = precoUnitario * DNA / 100, l = precoUnitario - cmvUnitario - cv;
  return { id: `v${i}`, data: d, produtoId, nomeProduto: NOMES[produtoId], canal, quantidade, precoUnitario, cmvUnitario, dnaPercent: DNA, faturamentoBruto: quantidade * precoUnitario, custoTotalProduto: quantidade * cmvUnitario, custoVariavelUnitario: cv, custoVariavelTotal: quantidade * cv, lucroUnitario: l, lucroTotal: quantidade * l };
};
const vendas = [];
[['p-classico', 14], ['p-bacon', 9], ['p-batata', 11], ['p-refri', 16], ['p-pizza', 4], ['p-suco', 3], ['p-pudim', 2]].forEach(([p, q], k) => {
  for (let d = 0; d > -24; d -= 3) vendas.push(venda(vendas.length, dia(d), p, Math.max(1, q + ((k + d) % 4)), ['balcao', 'delivery', 'ifood'][(k - d) % 3 | 0] || 'balcao'));
});

// ---------- DRE ----------
const serie = (base, v = 0.06) => Array.from({ length: 12 }, (_, i) => (i > 9 ? 0 : Math.round(base * (1 + v * Math.sin(i * 1.7)))));
const dre = { valores: { fatBruto: serie(60000), impostos: serie(4500), ingredientes: serie(19800), salariosProd: serie(6900, 0), proLabore: serie(4500, 0), bebidasRevenda: serie(2100), aluguel: serie(3800, 0), aguaLuz: serie(1770), outrosInfra: serie(680), honorariosAgencia: serie(900, 0), midiaSocial: serie(900), marketing: serie(300), contabilidade: serie(620, 0), limpezaEscritorio: serie(240), outrosAdmin: serie(390, 0), reformas: serie(0), emprestimos: serie(800, 0), taxaMaquininha: serie(1500), reservaCaixa: serie(1000, 0) } };

export const ESTADO = {
  insumos, receitas, produtos, dre, vendas,
  itensCardapio: [...produtos.map(p => ({ id: `c-${p.id}`, nome: p.nome })), { id: 'c-novo', nome: 'Salada da casa' }],
  itensManipulados: [...receitas.map(r => ({ id: `m-${r.id}`, nome: r.nome })), { id: 'm-novo', nome: 'Molho barbecue' }],
  despesasFixas: [7, 8, 9].flatMap(m => despesas.map(([descricao, valor], i) => ({ id: `d${m}-${i}`, mes: MESES[m], descricao, valor: i === 1 ? valor + (m - 7) * 60 : valor }))),
  faturamento: MESES.map((mes, i) => ({ id: String(i + 1), mes, valor: FAT[i] })),
  dnaEmpresa: { custoFixoPercent: 0, composicaoMargem: 0, taxaDebito: 1.6, taxaCredito: 3.4, mediaCartao: 2.5, impostos: 0, voucher: 1, franquia: 0, isFranquia: false },
  simplesNacional: { anexo: 'I', rbt12Manual: 0, modoSimulacao: true, regime: 'SIMPLES', dasMensal: 0 },
  custosInvisiveis: {
    iptuAnual: 1800, depreciacaoInventario: 42000,
    funcionarios: [{ id: 'f1', nome: 'Ana Exemplo', cargo: 'Cozinha', salarioBase: 1850 }],
    valeTransporte: { valorPassagem: 4.5, passagensPorDia: 2, diasTrabalhados: 22, qtdFuncionarios: 1 },
    brindes: { qtdPorSemana: 4, cmvUnitario: 2.5, entregaUnitaria: 0, fatorMensal: 4 },
    veiculos: [], alimentacao: { qtdFuncionarios: 2, custoDiario: 8, diasTrabalhados: 22 },
  },
  precosProdutos: [['p-classico', 15], ['p-bacon', 18], ['p-batata', 22], ['p-pizza', 16], ['p-pudim', 20], ['p-refri', 12]].map(([produtoId, lucroEstimado], i) => ({ produtoId, lucroEstimado, precoVenda: CMV[produtoId] / (1 - DNA / 100 - lucroEstimado / 100), precoIfood: null, precoFantasma: null, precoIfoodFantasma: null, ...(i < 2 ? { ifoodPct: 23, entrega: 5, cupom: 2 } : {}), ...(i === 0 ? { lucroFantasmaInput: 25, cupomFantasma: 3 } : {}) })),
  lucrosAtuais: [['p-classico', 24.9, 23], ['p-bacon', 27.9, 23], ['p-batata', 13.9], ['p-pizza', 29.9], ['p-pudim', 5.9], ['p-suco', 9.9], ['p-refri', 7.5]].map(([produtoId, vendaAtual, ifoodPct]) => ({ produtoId, vendaAtual, ...(ifoodPct ? { ifoodPct } : {}) })),
  combos: [{ id: 'cb1', nome: 'Combo clássico + batata + refri', produtos: [{ produtoId: 'p-classico', quantidade: 1 }, { produtoId: 'p-batata', quantidade: 1 }, { produtoId: 'p-refri', quantidade: 1 }], lucroEst: 12, taxaIfood: 23, entrega: 5, cupom: 0, cmvTotal: 0 }],
  fechamentos: [-5, -4, -3, -2, -1].map((d, i) => ({ id: `fc${i}`, data: dia(d), dinheiroPix: 780 + i * 45, debito: 420 + i * 30, taxaDebito: 1.6, credito: 510 + i * 25, taxaCredito: 3.4, ifood: 640 + i * 20, taxaIfood: 23, motoboyDiaria: 80, motoboyEntregas: 45, comprasCMV: 310 + i * 15 })),
  diagnosticoRespostas: [['1', 'Pela ficha técnica e CMV'], ['2', 'Sim'], ['3', 'Não olho'], ['4', '53'], ['5', 'Às vezes'], ['7', 'Não'], ['10', '5%']].map(([id, resposta]) => ({ id, resposta })),
  quadrantesOfertas: { maisVendidos: ['p-classico', 'p-batata', 'p-refri'], menosVendidos: ['p-pudim', 'p-pizza'], maisLucrativos: ['p-batata', 'p-classico', 'p-pudim'], menosLucrativos: ['p-refri', 'p-pizza'] },
  calculadoraMarketplace: { produto: { nome: 'Hambúrguer clássico', precoBalcao: 32, embalagem: 1.2, outrosCustos: 0, arredondamento: '90' }, plataforma: 'ifood', modalidade: { ifood: 'propria', keeta: 'propria', '99food': 'parceira' }, configs: { 'ifood:propria': { taxas: { comissao: 12, pagamento: 3.2, antecipacao: 0, outros: 0 }, avancado: false, bases: { comissao: 'anunciado', pagamento: 'anunciado', antecipacao: 'anunciado', outros: 'anunciado' }, incluirCampanha: true, incluirFrete: true, acumular: true, campanhaLoja: 4, campanhaOutras: 0, descontoAvancado: { pct: 0, limitePedido: null, financiamento: 'loja', tetoLojaPedido: 0, manualLojaPct: 100 }, entrega: { modo: 'liquido', liquido: 8, bruto: 0, subsidio: 0, contribuicao: 0, ticket: 70, distribuicao: 'proporcional', qtdMedia: 1 }, simulador: { valorElegivel: 70, pct: 20, limite: 10, financiamento: 'teto', tetoLoja: 4, manualLoja: 0, manualPlataforma: 0 } }, 'keeta:propria': { taxas: { comissao: 9, pagamento: 2.5, antecipacao: 0, outros: 0 }, avancado: false, bases: { comissao: 'anunciado', pagamento: 'anunciado', antecipacao: 'anunciado', outros: 'anunciado' }, incluirCampanha: false, incluirFrete: true, acumular: true, campanhaLoja: 4, campanhaOutras: 0, descontoAvancado: { pct: 0, limitePedido: null, financiamento: 'loja', tetoLojaPedido: 0, manualLojaPct: 100 }, entrega: { modo: 'liquido', liquido: 8, bruto: 0, subsidio: 0, contribuicao: 0, ticket: 70, distribuicao: 'proporcional', qtdMedia: 1 }, simulador: { valorElegivel: 70, pct: 20, limite: 10, financiamento: 'teto', tetoLoja: 4, manualLoja: 0, manualPlataforma: 0 } }, '99food:parceira': { taxas: { comissao: 15, pagamento: 3, antecipacao: 0, outros: 0 }, avancado: false, bases: { comissao: 'anunciado', pagamento: 'anunciado', antecipacao: 'anunciado', outros: 'anunciado' }, incluirCampanha: false, incluirFrete: true, acumular: true, campanhaLoja: 4, campanhaOutras: 0, descontoAvancado: { pct: 0, limitePedido: null, financiamento: 'loja', tetoLojaPedido: 0, manualLojaPct: 100 }, entrega: { modo: 'liquido', liquido: 8, bruto: 0, subsidio: 0, contribuicao: 0, ticket: 70, distribuicao: 'proporcional', qtdMedia: 1 }, simulador: { valorElegivel: 70, pct: 20, limite: 10, financiamento: 'teto', tetoLoja: 4, manualLoja: 0, manualPlataforma: 0 } } } },
  ofertas: [{ id: 'of1', tipo: 'normal', nome: 'Clássico + Batata', produtoIds: ['p-classico', 'p-batata'], nomesProdutos: ['Hambúrguer clássico', 'Batata frita'], somaPrecoNormal: 46.2, precoOferta: 39.9, cmvTotal: CMV['p-classico'] + CMV['p-batata'], dnaPercent: DNA, lucroPercent: 14, lucroDinheiro: 5.58, objetivoEstrategico: 'Combinar dois produtos fortes com margem garantida', status: 'ativa', criadoEm: '2026-11-10T12:00:00Z' }, { id: 'of2', tipo: 'escala_vendas', nome: 'Pizza + Refrigerante', produtoIds: ['p-pizza', 'p-refri'], nomesProdutos: ['Pizza marguerita', 'Refrigerante lata'], somaPrecoNormal: 58, precoOferta: 52.9, cmvTotal: CMV['p-pizza'] + CMV['p-refri'], dnaPercent: DNA, lucroPercent: 11, lucroDinheiro: 5.8, objetivoEstrategico: 'Escalar volume de vendas com margem de segurança', status: 'teste', criadoEm: '2026-11-14T12:00:00Z' }],
};

// ---------- tabelas próprias ----------
const U = USUARIOS.cliente.id;
const conta = (i, d, fornecedor, descricao, categoria, valor, pago = null, forma = 'Boleto', codigo = '') => ({ id: `cp${i}`, user_id: U, fornecedor, descricao, categoria, valor, vencimento: dia(d), pago_em: pago === null ? null : dia(pago), forma_pagamento: forma, codigo_barras: codigo, observacao: '', criado_em: `${dia(-20)}T12:00:00Z` });
const contas = [
  conta(1, -14, 'Distribuidora Exemplo', 'Nota 1021', 'Insumos', 1284.5, -14), conta(2, -9, 'Imobiliária Modelo', 'Aluguel', 'Custo Fixo', 3800, -9, 'Pix'),
  conta(3, -3, 'Hortifruti Fictício', 'Semana 46', 'Verduras/Frutas', 318.4), conta(4, 0, 'Bebidas Demonstração', 'Pedido 88', 'Insumos', 742.9, null, 'Boleto', '00190000090000000000000000000000100000000074290'),
  conta(5, 2, 'Energia Modelo', 'Conta de luz', 'Custo Fixo', 1510), conta(6, 5, 'Embalagens Exemplo', 'Caixas e copos', 'Descartáveis', 486.2), conta(7, 9, 'Contabilidade Modelo', '', 'Custo Fixo', 620), conta(8, 11, 'Limpeza Fictícia', 'Material do mês', 'Produtos de Limpeza', 214.7),
];
let lid = 0;
const lanc = (data, tipo, categoria, descricao, valor, origem = 'manual', observacao = '') => ({ id: `l${++lid}`, user_id: U, tipo, data, categoria, descricao, valor, observacao, origem, chave_externa: origem === 'manual' ? null : `k${lid}`, criado_em: `${data}T12:00:00Z` });
const lancamentos = [
  ...['2026-08', '2026-09', '2026-10'].flatMap((m, i) => [
    lanc(`${m}-28`, 'entrada', 'Vendas', 'Total vendido no mês', [58200, 61400, 63900][i]), lanc(`${m}-28`, 'saida', 'Insumos', 'Compras do mês', [18900, 19700, 20300][i]),
    lanc(`${m}-10`, 'saida', 'Custo Fixo', 'Aluguel', 3800), lanc(`${m}-28`, 'saida', 'Custo Variável', 'Entregas', [2100, 2350, 2280][i]), lanc(`${m}-20`, 'saida', 'Verduras/Frutas', 'Hortifruti', [1180, 1240, 1310][i]),
    lanc(`${m}-15`, 'saida', 'Descartáveis', 'Caixas e copos', [780, 820, 910][i]), lanc(`${m}-28`, 'saida', 'Despesa Extra', 'Manutenção da chapa', [350, 290, 620][i]),
  ]),
  ...Array.from({ length: 10 }, (_, i) => lanc(dia(-1 - i), 'entrada', 'Vendas', 'Vendas do dia (Saipos)', 2010 + ((i * 137) % 700), 'saipos', `${70 + i} vendas · Pix R$ 820,00 · Débito R$ 610,00 · Crédito R$ 480,00`)),
  lanc(dia(-9), 'saida', 'Custo Fixo', 'Imobiliária Modelo — Aluguel', 3800, 'contas_pagar', 'Contas a Pagar · pago em 09/11 · Pix'), lanc(dia(-14), 'saida', 'Insumos', 'Distribuidora Exemplo — Nota 1021', 1284.5, 'contas_pagar', 'Contas a Pagar · pago em 04/11 · Boleto'),
  lanc(dia(-3), 'saida', 'Verduras/Frutas', 'Hortifruti Fictício — Semana 46', 318.4, 'contas_pagar', 'Contas a Pagar · em aberto · Boleto'), lanc(dia(-2), 'saida', 'Custo Variável', 'Entregador', 120, 'saipos', 'Saipos: Motoboy'), lanc(dia(-5), 'saida', 'Insumos', 'Ovos', 180), lanc(dia(-4), 'entrada', 'Outras entradas', 'Venda de óleo usado', 60),
];
const perfil = (id, nome_restaurante, role, ativo, criado_em, ultimo_acesso) => ({ id, nome_restaurante, role, ativo, criado_em, ultimo_acesso, dono: role === 'admin', contas_no_controle_desde: null });
export const EQUIPE = { equipe: [
  { id: USUARIOS.admin.id, nome: 'Mafra Ads', email: 'admin@exemplo.com.br', ativo: true, dono: true, criado_em: '2026-06-20T12:00:00Z', ultimo_acesso: '2026-11-18T12:00:00Z' },
  { id: '00000000-0000-4000-8000-0000000000ab', nome: 'Bruno Exemplo', email: 'bruno@exemplo.com.br', ativo: true, dono: false, criado_em: '2026-10-01T12:00:00Z', ultimo_acesso: '2026-11-17T18:30:00Z' },
  { id: '00000000-0000-4000-8000-0000000000ac', nome: 'Carla Fictícia', email: 'carla@exemplo.com.br', ativo: false, dono: false, criado_em: '2026-09-01T12:00:00Z', ultimo_acesso: '2026-10-30T17:00:00Z' },
] };
export const TABELAS = {
  profiles: [
    perfil(U, 'Cantina Modelo', 'cliente', true, '2026-07-02T12:00:00Z', '2026-11-18T11:00:00Z'), perfil(USUARIOS.admin.id, 'Mafra Ads', 'admin', true, '2026-06-20T12:00:00Z', '2026-11-18T12:00:00Z'),
    perfil('00000000-0000-4000-8000-000000000002', 'Pizzaria Exemplo', 'cliente', true, '2026-08-11T12:00:00Z', '2026-11-16T12:00:00Z'), perfil('00000000-0000-4000-8000-000000000003', 'Lanchonete Fictícia', 'cliente', false, '2026-11-17T12:00:00Z', null), perfil('00000000-0000-4000-8000-000000000004', 'Doceria Demonstração', 'cliente', false, '2026-05-03T12:00:00Z', '2026-09-01T12:00:00Z'),
  ],
  contas_pagar: contas, lancamentos,
  contas_pagar_alerta_config: [{ user_id: U, telefone: '35900000000', ativo: true, dias_antes: 3, avisar_no_dia: true, avisar_vencidas: true, atualizado_em: `${HOJE}T12:00:00Z` }],
  contas_pagar_envios: [{ id: 1, user_id: U, telefone: '5535900000000', mensagem: 'Contas a pagar', ok: true, erro: null, teste: false, remetente: 'Cantina Modelo', criado_em: `${dia(-1)}T11:02:00Z` }, { id: 2, user_id: U, telefone: '5535900000000', mensagem: 'Mensagem de teste', ok: true, erro: null, teste: true, remetente: 'Cantina Modelo', criado_em: `${dia(-6)}T14:30:00Z` }],
  cardapioweb_integracao: [],
  saipos_integracao: [{ user_id: U, ativo: true, sincronizar_desde: '2026-11-01', ultima_sync: '2026-11-18T12:05:00Z', ultima_tentativa: '2026-11-18T12:05:00Z', ultimo_erro: null }],
};
