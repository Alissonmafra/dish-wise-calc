// Sincronização das vendas com a API de Dados da Saipos (https://saipos-data-api.readme.io).
//
// Para cada conta em saipos_integracao, grava em lancamentos:
// - UMA entrada "Vendas" por dia (shift_date, a "data do turno" que os relatórios da Saipos
//   usam), com o total pago das vendas não canceladas e o resumo por forma de pagamento;
// - a partir de saidas_desde, uma saída por despesa paga do financeiro da Saipos (lançamento
//   com valor negativo fora de "Frente de Caixa" — na prática, pagamentos com dinheiro do
//   caixa). A categoria vem do histórico da própria conta (como aquele nome foi classificado
//   nos lançamentos manuais) ou da categoria da Saipos; trocada na tela, não é mais sobrescrita.
//   Despesas que também foram lançadas no Contas a Pagar ficam só como a conta (sem duplicar).
//
// Limites da Saipos: no máximo 15 dias por consulta e 500 requisições a cada 5 minutos
// por IP (estourou → HTTP 429 por 5 minutos). Ficamos bem abaixo: uma requisição por vez,
// no mínimo REQ_INTERVALO_MS entre elas, páginas de 200, janelas de 7 dias (páginas de
// 500 em 15 dias davam 504) e no máximo MAX_REQ_POR_RODADA por rodada.
//
// Agenda (a cada 30 min): carga inicial aos poucos (sincronizar_desde → hoje); vendas dos
// últimos 4 dias a cada 2 h, das 6h às 23h; e uma revisão dos últimos 8 dias por dia, após
// as 5h — a Saipos avisa que, em horário de pico, os dados podem chegar só no D+1.

const API = 'https://data.saipos.io/v1';
const REQ_INTERVALO_MS = 1500;
const POR_PAGINA = 200;
const JANELA_DIAS = 7;
const MAX_REQ_POR_RODADA = 80;
const ESPERA_429_MS = 5 * 60 * 1000 + 15_000;

const dormir = ms => new Promise(r => setTimeout(r, ms));
const somarDias = (iso, n) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const brl = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

class LimiteRodada extends Error {}

// Categoria da Saipos → categoria do Controle de Vendas, quando o nome não tem histórico
const CATEGORIA_SAIPOS = {
  fornecedores: 'Insumos', ovo: 'Insumos', alimentos: 'Insumos', 'coxinha/enroladinho': 'Insumos',
  motoboy: 'Custo Variável', padaria: 'Custo Variável', gas: 'Custo Variável',
  cemig: 'Custo Fixo', aluguel: 'Custo Fixo', agua: 'Custo Fixo', internet: 'Custo Fixo',
};
const normalizar = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const capitalizar = t => { const x = String(t || '').trim(); return x.charAt(0).toUpperCase() + x.slice(1); };

export function criarSaipos({ pool, hojeSP }) {
  let ultimaReq = 0;
  let pausaAte = 0; // após um 429, ninguém chama a API até passar a punição
  let reqRodada = 0;
  let rodando = false;

  async function chamar(token, endpoint, params) {
    const url = `${API}/${endpoint}?${new URLSearchParams(params)}`;
    for (let tentativa = 1; ; tentativa++) {
      if (reqRodada >= MAX_REQ_POR_RODADA) throw new LimiteRodada();
      const espera = Math.max(pausaAte, ultimaReq + REQ_INTERVALO_MS) - Date.now();
      if (espera > 0) await dormir(espera);
      ultimaReq = Date.now();
      reqRodada++;
      let resp;
      try {
        resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(90_000) });
      } catch (e) {
        if (tentativa >= 4) throw new Error(`Saipos sem resposta (${e.name})`);
        await dormir(10_000 * tentativa);
        continue;
      }
      if (resp.ok) return resp.json();
      if (resp.status === 429) {
        pausaAte = Date.now() + ESPERA_429_MS;
        console.warn('[saipos] 429 — pausando as consultas por 5 minutos');
        if (tentativa >= 2) throw new Error('Limite de requisições da Saipos atingido (429)');
        continue;
      }
      if (resp.status >= 500 && tentativa < 4) {
        await dormir(10_000 * tentativa);
        continue;
      }
      const corpo = (await resp.text()).slice(0, 200);
      throw new Error(`Saipos HTTP ${resp.status}${resp.status === 401 || resp.status === 403 ? ' (token inválido ou cancelado)' : ''}: ${corpo}`);
    }
  }

  async function buscarPeriodo(token, endpoint, coluna, inicio, fim) {
    const vendas = [];
    for (let offset = 0; ; offset += POR_PAGINA) {
      const pagina = await chamar(token, endpoint, {
        p_date_column_filter: coluna,
        p_filter_date_start: `${inicio}T00:00:00`,
        p_filter_date_end: `${fim}T23:59:59`,
        p_limit: String(POR_PAGINA),
        p_offset: String(offset),
      });
      if (pagina === null) return vendas; // período sem vendas: a Saipos responde null, não []
      if (!Array.isArray(pagina)) throw new Error('Resposta inesperada da Saipos');
      vendas.push(...pagina);
      if (pagina.length < POR_PAGINA) return vendas;
    }
  }

  /** Despesas pagas de [inicio, fim] (data do pagamento), com a categoria já resolvida. */
  async function despesasDoPeriodo(userId, token, inicio, fim) {
    const lancs = await buscarPeriodo(token, 'search_financial_transactions', 'payment_date', inicio, fim);
    const { rows: hist } = await pool.query(
      `select lower(trim(descricao)) as nome, categoria, count(*) as n from public.lancamentos
        where user_id = $1 and tipo = 'saida' and origem = 'manual' group by 1, 2 order by 3 desc`, [userId]);
    const porNome = new Map();
    for (const h of hist) { const k = normalizar(h.nome); if (!porNome.has(k)) porNome.set(k, h.categoria); }
    const despesas = [];
    for (const l of lancs) {
      const valor = -Number(l.amount);
      const dia = String(l.payment_date || l.date || '').slice(0, 10);
      if (l.paid !== 'Y' || !(valor > 0) || l.desc_store_category_financial === 'Frente de Caixa') continue;
      if (dia < inicio || dia > fim) continue;
      const nome = (l.desc_store_fin_transaction || '').trim() || l.desc_store_category_financial || 'Despesa';
      const categoriaSaipos = l.desc_store_category_financial || '';
      despesas.push({
        chave: `saipos:fin:${l.id_store_fin_transaction}`,
        dia,
        valor: Math.round(valor * 100) / 100,
        descricao: capitalizar(nome),
        categoria: porNome.get(normalizar(nome)) ?? CATEGORIA_SAIPOS[normalizar(categoriaSaipos)] ?? 'Despesa Extra',
        observacao: [`Saipos: ${categoriaSaipos || 'sem categoria'}`, l.provider_trade_name, l.notes].filter(Boolean).join(' · '),
      });
    }
    return despesas;
  }

  /**
   * Tira as despesas que já estão no Contas a Pagar (que vai para o Controle de Vendas por
   * conta própria — migração contas_no_controle): conta de mesmo valor (±R$ 0,10) com até 4 dias
   * de diferença. Cada conta cobre uma despesa só; os pares mais próximos na data primeiro.
   */
  async function semAsDoContasPagar(userId, despesas, inicio, fim) {
    if (!despesas.length) return despesas;
    const { rows: contas } = await pool.query(
      `select c.id, c.valor::float8 as valor, c.vencimento::text as dia
         from public.contas_pagar c join public.profiles p on p.id = c.user_id
        where c.user_id = $1 and p.contas_no_controle_desde is not null
          and c.vencimento >= p.contas_no_controle_desde
          and c.vencimento between $2::date - 4 and $3::date + 4`, [userId, inicio, fim]);
    const dias = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;
    const pares = [];
    despesas.forEach((d, i) => contas.forEach((c, j) => {
      if (Math.abs(c.valor - d.valor) <= 0.105 && dias(c.dia, d.dia) <= 4) pares.push({ i, j, dist: dias(c.dia, d.dia) + Math.abs(c.valor - d.valor) });
    }));
    pares.sort((a, b) => a.dist - b.dist);
    const cobertas = new Set(), usadas = new Set();
    for (const p of pares) {
      if (cobertas.has(p.i) || usadas.has(p.j)) continue;
      cobertas.add(p.i); usadas.add(p.j);
    }
    return despesas.filter((_, i) => !cobertas.has(i));
  }

  /**
   * Reimporta [inicio, fim]: um lançamento de venda por dia e as despesas pagas (a partir de
   * saidasDesde); apaga os da Saipos que sumiram (dia que ficou sem venda, despesa excluída).
   */
  async function sincronizarPeriodo(userId, token, inicio, fim, saidasDesde = null) {
    const vendas = await buscarPeriodo(token, 'search_sales', 'shift_date', inicio, fim);
    const inicioSaidas = saidasDesde && saidasDesde > inicio ? saidasDesde : inicio;
    const despesas = saidasDesde && inicioSaidas <= fim
      ? await semAsDoContasPagar(userId, await despesasDoPeriodo(userId, token, inicioSaidas, fim), inicioSaidas, fim)
      : null;
    const dias = new Map();
    for (const v of vendas) {
      if (v.canceled === 'Y' || !v.shift_date) continue;
      const dia = v.shift_date.slice(0, 10);
      if (dia < inicio || dia > fim) continue;
      const d = dias.get(dia) ?? { total: 0, qtd: 0, formas: new Map() };
      d.total += Number(v.total_amount) || 0;
      d.qtd += 1;
      for (const p of v.payments ?? []) {
        const forma = p.desc_store_payment_type || 'Outros';
        d.formas.set(forma, (d.formas.get(forma) ?? 0) + (Number(p.payment_amount) || 0));
      }
      dias.set(dia, d);
    }

    const client = await pool.connect();
    try {
      await client.query('begin');
      for (const [dia, d] of dias) {
        const formas = [...d.formas].sort((a, b) => b[1] - a[1]).map(([f, v]) => `${f} ${brl(v)}`).join(' · ');
        await client.query(
          `insert into public.lancamentos (user_id, tipo, data, categoria, descricao, valor, observacao, origem, chave_externa)
           values ($1, 'entrada', $2, 'Vendas', 'Vendas do dia (Saipos)', $3, $4, 'saipos', $5)
           on conflict (user_id, chave_externa) where chave_externa is not null
           do update set valor = excluded.valor, observacao = excluded.observacao, data = excluded.data`,
          [userId, dia, Math.round(d.total * 100) / 100, `${d.qtd} vendas · ${formas}`, `saipos:vendas:${dia}`],
        );
      }
      await client.query(
        `delete from public.lancamentos
          where user_id = $1 and origem = 'saipos' and tipo = 'entrada' and data between $2 and $3
            and not (data = any($4::date[]))`,
        [userId, inicio, fim, [...dias.keys()]],
      );
      if (despesas) {
        for (const d of despesas) {
          // Categoria só na criação: se foi trocada na tela, fica a da tela
          await client.query(
            `insert into public.lancamentos (user_id, tipo, data, categoria, descricao, valor, observacao, origem, chave_externa)
             values ($1, 'saida', $2, $3, $4, $5, $6, 'saipos', $7)
             on conflict (user_id, chave_externa) where chave_externa is not null
             do update set data = excluded.data, descricao = excluded.descricao, valor = excluded.valor, observacao = excluded.observacao`,
            [userId, d.dia, d.categoria, d.descricao, d.valor, d.observacao, d.chave],
          );
        }
        await client.query(
          `delete from public.lancamentos
            where user_id = $1 and origem = 'saipos' and tipo = 'saida' and data between $2 and $3
              and not (chave_externa = any($4::text[]))`,
          [userId, inicioSaidas, fim, despesas.map(d => d.chave)],
        );
      }
      await client.query('commit');
    } catch (e) {
      await client.query('rollback');
      throw e;
    } finally {
      client.release();
    }
    return dias.size;
  }

  async function sincronizarConta(c, hoje, hora) {
    const desde = c.sincronizar_desde;
    // 1) Carga inicial, uma janela por vez, até ontem
    let ate = c.backfill_ate ?? somarDias(desde, -1);
    while (ate < somarDias(hoje, -1)) {
      const inicio = somarDias(ate, 1);
      const fim = [somarDias(inicio, JANELA_DIAS - 1), somarDias(hoje, -1)].sort()[0];
      await sincronizarPeriodo(c.user_id, c.token, inicio, fim, c.saidas_desde);
      ate = fim;
      await pool.query('update public.saipos_integracao set backfill_ate=$2, ultima_sync=now(), ultimo_erro=null where user_id=$1', [c.user_id, ate]);
    }
    // 2) Revisão diária dos últimos 8 dias, depois das 5h
    const revisadoHoje = c.revisao_em === hoje;
    if (hora >= 5 && !revisadoHoje) {
      const inicio = [somarDias(hoje, -8), desde].sort()[1];
      await sincronizarPeriodo(c.user_id, c.token, inicio, somarDias(hoje, -1), c.saidas_desde);
      await pool.query('update public.saipos_integracao set revisao_em=$2, ultima_sync=now(), ultimo_erro=null where user_id=$1', [c.user_id, hoje]);
    }
    // 3) Vendas recentes (inclui hoje) a cada 2 h, das 6h às 23h
    const ultima = c.ultima_sync ? c.ultima_sync.getTime() : 0;
    if (hora >= 6 && Date.now() - ultima >= 2 * 60 * 60 * 1000 - 60_000) {
      const inicio = [somarDias(hoje, -3), desde].sort()[1];
      await sincronizarPeriodo(c.user_id, c.token, inicio, hoje, c.saidas_desde);
      await pool.query('update public.saipos_integracao set ultima_sync=now(), ultimo_erro=null where user_id=$1', [c.user_id]);
    }
  }

  async function rodar() {
    if (rodando) return;
    rodando = true;
    reqRodada = 0;
    try {
      const { data: hoje, hora } = hojeSP();
      const { rows } = await pool.query(`select user_id, token, ultima_sync, sincronizar_desde::text, saidas_desde::text, backfill_ate::text, revisao_em::text
         from public.saipos_integracao where ativo order by ultima_sync nulls first`);
      for (const c of rows) {
        try {
          await pool.query('update public.saipos_integracao set ultima_tentativa=now() where user_id=$1', [c.user_id]);
          await sincronizarConta(c, hoje, hora);
        } catch (e) {
          if (e instanceof LimiteRodada) break; // continua na próxima rodada
          console.error('[saipos]', c.user_id, e.message);
          await pool.query('update public.saipos_integracao set ultimo_erro=$2 where user_id=$1', [c.user_id, e.message.slice(0, 500)]);
        }
      }
    } catch (e) {
      console.error('[saipos] rodada', e);
    } finally {
      if (reqRodada) console.log(`[saipos] rodada com ${reqRodada} requisições`);
      rodando = false;
    }
  }

  return { rodar };
}
