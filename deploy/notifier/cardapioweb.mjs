// Cardápio Web → Controle de Vendas: uma entrada "Vendas" e uma saída de entregadores por dia.
//
// Limites da API, por loja: histórico 5 req/min e detalhe 300 req/3 min. O histórico não traz
// valores, então cada pedido novo (ou alterado) custa uma consulta de detalhe, guardada em
// cardapioweb_pedidos. Com folga: histórico a cada 13 s, detalhe a cada 1 s.
// Nada é apagado por resposta vazia ou com erro: os totais saem sempre dos pedidos guardados.

const API = 'https://integracao.cardapioweb.com/api/partner/v1';
const INTERVALO = { historico: 13_000, detalhe: 1_000 };
const ESPERA_429_MS = 3 * 60 * 1000 + 15_000;
const MAX_DETALHES_POR_RODADA = 2000;
const POR_PAGINA = 100;

const FORMAS = {
  money: 'Dinheiro', credit_card: 'Crédito', debit_card: 'Débito', pix: 'Pix', pix_auto: 'Pix',
  meal_voucher: 'Vale-refeição', food_voucher: 'Vale-alimentação', bank_transfer: 'Transferência',
  bank_slip: 'Boleto', picpay: 'PicPay', debt_book: 'Fiado', online_credit_card: 'Crédito online',
  ifood: 'iFood',
};

const dormir = ms => new Promise(r => setTimeout(r, ms));
const centavos = v => Math.round(Number(v || 0) * 100) / 100;
const brl = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const somarDias = (iso, n) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const diaSP = iso => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

class LimiteRodada extends Error {}
class NaoEncontrado extends Error {}

/**
 * Valor da venda para a loja. No iFood o total é o que o cliente pagou: volta o desconto que
 * o próprio iFood banca e sai a taxa de serviço, que é dele (mesma conta que a Saipos fazia).
 */
export function valorDoPedido(p) {
  const total = Number(p.total) || 0;
  if (p.sales_channel !== 'ifood') return centavos(total);
  const bancado = (p.discounts ?? []).reduce((s, d) => s + (d.sponsorship && d.sponsorship !== 'merchant' ? Number(d.total) || 0 : 0), 0);
  return centavos(total + bancado - (Number(p.additional_fee) || 0));
}

export function pagamentosDoPedido(p, valor) {
  const formas = {};
  let soma = 0;
  for (const pg of p.payments ?? []) {
    if (pg.status === 'canceled') continue;
    const nome = FORMAS[pg.payment_method] ?? 'Outros';
    formas[nome] = centavos((formas[nome] ?? 0) + (Number(pg.total) || 0));
    soma += Number(pg.total) || 0;
  }
  // Acerto do iFood (desconto bancado − taxa): entra no que o iFood repassa
  const resto = centavos(valor - soma);
  if (resto) {
    const nome = p.sales_channel === 'ifood' ? 'iFood' : 'Outros';
    formas[nome] = centavos((formas[nome] ?? 0) + resto);
  }
  return formas;
}

export function criarCardapioWeb({ pool, hojeSP }) {
  const ultimaReq = { historico: 0, detalhe: 0 };
  let pausaAte = 0;
  let reqs = 0;
  let detalhes = 0;
  let rodando = false;

  async function chamar(token, tipo, caminho) {
    for (let tentativa = 1; ; tentativa++) {
      const espera = Math.max(pausaAte, ultimaReq[tipo] + INTERVALO[tipo]) - Date.now();
      if (espera > 0) await dormir(espera);
      ultimaReq[tipo] = Date.now();
      reqs++;
      let resp, corpo;
      try {
        resp = await fetch(`${API}${caminho}`, { headers: { 'X-API-KEY': token, Accept: 'application/json' }, signal: AbortSignal.timeout(60_000) });
        corpo = await resp.text();
      } catch (e) {
        if (tentativa >= 4) throw new Error(`Cardápio Web sem resposta (${e.name})`);
        await dormir(10_000 * tentativa);
        continue;
      }
      if (resp.ok) return JSON.parse(corpo);
      if (resp.status === 404) throw new NaoEncontrado(caminho);
      if (resp.status === 429) {
        pausaAte = Date.now() + ESPERA_429_MS;
        console.warn('[cardapioweb] 429 — pausando as consultas por 3 minutos');
        if (tentativa >= 2) throw new Error('Limite de requisições do Cardápio Web atingido (429)');
        continue;
      }
      if (resp.status >= 500 && tentativa < 4) {
        await dormir(10_000 * tentativa);
        continue;
      }
      throw new Error(`Cardápio Web HTTP ${resp.status}${resp.status === 401 || resp.status === 403 ? ' (token inválido ou cancelado)' : ''}`);
    }
  }

  async function historico(token, inicio, fim) {
    const pedidos = new Map();
    for (let page = 1; ; page++) {
      const q = new URLSearchParams({
        start_date: `${inicio}T00:00:00-03:00`, end_date: `${fim}T23:59:59-03:00`,
        page: String(page), per_page: String(POR_PAGINA),
      });
      const r = await chamar(token, 'historico', `/orders/history?${q}`);
      const lista = Array.isArray(r) ? r : r.orders ?? r.data;
      if (!Array.isArray(lista)) throw new Error('Resposta inesperada do Cardápio Web');
      for (const p of lista) pedidos.set(String(p.id), p);
      if (lista.length < POR_PAGINA) return [...pedidos.values()];
    }
  }

  /** Busca o histórico de [inicio, fim], guarda os pedidos novos/alterados e refaz os totais. */
  async function sincronizarPeriodo(c, inicio, fim) {
    const lista = await historico(c.token, inicio, fim);
    const { rows } = await pool.query(
      'select pedido_id::text as id, status, atualizado_em from public.cardapioweb_pedidos where user_id = $1 and pedido_id = any($2::bigint[])',
      [c.user_id, lista.map(p => p.id)]);
    const guardados = new Map(rows.map(r => [r.id, r]));
    const dias = new Set();
    let interrompido = null;
    for (const p of lista) {
      dias.add(diaSP(p.created_at));
      const g = guardados.get(String(p.id));
      if (g && g.status === p.status && g.atualizado_em === String(p.updated_at ?? '')) continue;
      let d = { ...p, total: 0, payments: [], discounts: [], driver_fee: 0 };
      if (p.status === 'closed') { // só o concluído conta; o resto não precisa do detalhe
        if (detalhes >= MAX_DETALHES_POR_RODADA) { interrompido = new LimiteRodada(); break; }
        detalhes++;
        try {
          d = await chamar(c.token, 'detalhe', `/orders/${p.id}`);
        } catch (e) {
          if (e instanceof NaoEncontrado) { console.warn('[cardapioweb] pedido sem detalhe', p.id); continue; }
          interrompido = e; // grava o que já veio antes de parar
          break;
        }
      }
      const status = d.status ?? p.status;
      const valor = status === 'closed' ? valorDoPedido(d) : 0;
      await pool.query(
        `insert into public.cardapioweb_pedidos (user_id, pedido_id, dia, status, canal, valor, taxa_entrega, pagamentos, atualizado_em)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         on conflict (user_id, pedido_id) do update set dia = excluded.dia, status = excluded.status, canal = excluded.canal,
           valor = excluded.valor, taxa_entrega = excluded.taxa_entrega, pagamentos = excluded.pagamentos, atualizado_em = excluded.atualizado_em`,
        [c.user_id, p.id, diaSP(p.created_at), p.status, p.sales_channel ?? '', valor,
          status === 'closed' ? centavos(d.driver_fee) : 0, JSON.stringify(pagamentosDoPedido(d, valor)), String(p.updated_at ?? '')]);
    }
    await gravarDias(c, [...dias].filter(d => d >= c.sincronizar_desde).sort());
    if (interrompido) throw interrompido;
  }

  async function gravarDias(c, dias) {
    for (const dia of dias) {
      const { rows } = await pool.query(
        `select canal, valor::float8 as valor, taxa_entrega::float8 as taxa, pagamentos
           from public.cardapioweb_pedidos where user_id = $1 and dia = $2 and status = 'closed'`, [c.user_id, dia]);
      const vendas = rows.filter(p => !(c.ignorar_ifood_ate && dia <= c.ignorar_ifood_ate && p.canal === 'ifood'));
      const total = centavos(vendas.reduce((s, p) => s + p.valor, 0));
      const formas = new Map();
      for (const p of vendas) for (const [f, v] of Object.entries(p.pagamentos)) formas.set(f, centavos((formas.get(f) ?? 0) + v));
      const texto = [...formas].filter(([, v]) => v).sort((a, b) => b[1] - a[1]).map(([f, v]) => `${f} ${brl(v)}`).join(' · ');
      await gravar(c.user_id, dia, 'entrada', 'Vendas', 'Vendas do dia (Cardápio Web)', total,
        `${vendas.length} vendas · ${texto}`, `cardapioweb:vendas:${dia}`);

      if (!c.saidas_desde || dia < c.saidas_desde) continue;
      const entregas = rows.filter(p => p.taxa > 0);
      const taxas = centavos(entregas.reduce((s, p) => s + p.taxa, 0));
      // Pagamento do entregador já lançado nesse dia (Contas a Pagar ou à mão): vale o lançado
      const { rows: [ja] } = await pool.query(
        `select 1 from public.lancamentos where user_id = $1 and tipo = 'saida' and origem <> 'cardapioweb'
           and descricao ~* $2 and data = $3 limit 1`,
        [c.user_id, c.entregador_nomes, dia]);
      await gravar(c.user_id, dia, 'saida', 'Custo Variável', 'Entregadores (Cardápio Web)', ja ? 0 : taxas,
        `${entregas.length} entregas · taxa do entregador`, `cardapioweb:entregas:${dia}`);
    }
  }

  async function gravar(userId, dia, tipo, categoria, descricao, valor, observacao, chave) {
    if (!(valor > 0)) {
      await pool.query(`delete from public.lancamentos where user_id = $1 and chave_externa = $2 and origem = 'cardapioweb'`, [userId, chave]);
      return;
    }
    // Categoria só na criação: se foi trocada na tela, fica a da tela
    await pool.query(
      `insert into public.lancamentos (user_id, tipo, data, categoria, descricao, valor, observacao, origem, chave_externa)
       values ($1, $2, $3, $4, $5, $6, $7, 'cardapioweb', $8)
       on conflict (user_id, chave_externa) where chave_externa is not null
       do update set valor = excluded.valor, observacao = excluded.observacao`,
      [userId, tipo, dia, categoria, descricao, valor, observacao, chave]);
  }

  const marcar = (userId, extra = '', valores = []) =>
    pool.query(`update public.cardapioweb_integracao set ultima_sync = now(), ultimo_erro = null${extra} where user_id = $1`, [userId, ...valores]);

  async function sincronizarConta(c, hoje, hora) {
    const maior = (a, b) => (a > b ? a : b);
    // 1) Carga inicial, um dia por vez, até ontem
    let ate = c.backfill_ate ?? somarDias(c.sincronizar_desde, -1);
    while (ate < somarDias(hoje, -1)) {
      const dia = somarDias(ate, 1);
      await sincronizarPeriodo(c, dia, dia);
      ate = dia;
      await marcar(c.user_id, ', backfill_ate = $2', [ate]);
    }
    // 2) Uma vez por dia, depois das 5h: os últimos 7 dias (cancelamentos e acertos)
    if (hora >= 5 && c.revisao_em !== hoje) {
      await sincronizarPeriodo(c, maior(somarDias(hoje, -7), c.sincronizar_desde), hoje);
      await marcar(c.user_id, ', revisao_em = $2', [hoje]);
      return;
    }
    // 3) A cada rodada, das 6h à meia-noite: ontem e hoje
    if (hora >= 6) {
      await sincronizarPeriodo(c, maior(somarDias(hoje, -1), c.sincronizar_desde), hoje);
      await marcar(c.user_id);
    }
  }

  async function rodar() {
    if (rodando) return;
    rodando = true;
    reqs = detalhes = 0;
    try {
      const { data: hoje, hora } = hojeSP();
      const { rows } = await pool.query(
        `select user_id, token, entregador_nomes, sincronizar_desde::text, saidas_desde::text, ignorar_ifood_ate::text,
                backfill_ate::text, revisao_em::text
           from public.cardapioweb_integracao where ativo order by ultima_sync nulls first`);
      for (const c of rows) {
        try {
          await pool.query('update public.cardapioweb_integracao set ultima_tentativa = now() where user_id = $1', [c.user_id]);
          await sincronizarConta(c, hoje, hora);
        } catch (e) {
          if (e instanceof LimiteRodada) break; // continua na próxima rodada
          console.error('[cardapioweb]', c.user_id, e.message);
          await pool.query('update public.cardapioweb_integracao set ultimo_erro = $2 where user_id = $1', [c.user_id, e.message.slice(0, 500)]);
        }
      }
    } catch (e) {
      console.error('[cardapioweb] rodada', e);
    } finally {
      if (reqs) console.log(`[cardapioweb] rodada com ${reqs} requisições (${detalhes} pedidos)`);
      rodando = false;
    }
  }

  return { rodar };
}
