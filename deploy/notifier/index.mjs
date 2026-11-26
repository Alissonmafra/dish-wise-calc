// Avisos de vencimento das contas a pagar por WhatsApp (Evolution API).
//
// - A cada 5 minutos, a partir de HORA_ENVIO (horário de Brasília), procura contas
//   em aberto que precisam de aviso e manda UMA mensagem por restaurante com tudo
//   junto. Cada conta recebe no máximo um aviso de cada tipo (contas_pagar_avisos).
// - POST /api/alertas/teste  (Authorization: Bearer <JWT do usuário>)  manda uma
//   mensagem de teste para o número configurado; o admin pode passar {user_id}.
// - Cada restaurante pode conectar o próprio WhatsApp (instância própria na
//   Evolution, /api/alertas/whatsapp/*). Os avisos saem por ela; se não estiver
//   conectada ou o envio falhar, saem pela instância padrão (EVOLUTION_INSTANCE).
// - Também sincroniza as vendas da Saipos e do Cardápio Web nas contas integradas (saipos.mjs, cardapioweb.mjs).
import http from 'node:http';
import crypto from 'node:crypto';
import pg from 'pg';
import { criarSaipos } from './saipos.mjs';
import { criarCardapioWeb } from './cardapioweb.mjs';
import { criarEquipe } from './equipe.mjs';

const {
  DATABASE_URL, JWT_SECRET,
  EVOLUTION_URL = 'http://evolution:8080', EVOLUTION_INSTANCE, EVOLUTION_APIKEY,
  HORA_ENVIO = '8', PORT = '3000',
} = process.env;

const pool = new pg.Pool({ connectionString: DATABASE_URL, max: 3 });
const TZ = 'America/Sao_Paulo';

const brl = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const ddmm = d => { const [, m, day] = String(d).slice(0, 10).split('-'); return `${day}/${m}`; };

function hojeSP() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false })
    .formatToParts(new Date()).map(x => [x.type, x.value]));
  return { data: `${p.year}-${p.month}-${p.day}`, hora: Number(p.hour) % 24 };
}

export function normalizarTelefone(t) {
  let d = String(t || '').replace(/\D/g, '');
  if (d.length === 10 || d.length === 11) d = '55' + d;
  return d.length >= 12 && d.length <= 13 ? d : null;
}

async function evolution(caminho, opcoes = {}) {
  const r = await fetch(`${EVOLUTION_URL}${caminho}`, {
    ...opcoes,
    headers: { 'content-type': 'application/json', apikey: EVOLUTION_APIKEY },
    signal: AbortSignal.timeout(20000),
  });
  const texto = await r.text();
  let data = null;
  try { data = JSON.parse(texto); } catch {}
  return { ok: r.ok, status: r.status, data, texto };
}

async function enviarWhatsApp(numero, texto, instancia = EVOLUTION_INSTANCE) {
  const r = await evolution(`/message/sendText/${encodeURIComponent(instancia)}`, {
    method: 'POST', body: JSON.stringify({ number: numero, text: texto }),
  });
  if (!r.ok) throw new Error(`Evolution ${r.status}: ${r.texto.slice(0, 300)}`);
}

// Tenta pelo WhatsApp do próprio restaurante; se não houver ou falhar, usa o padrão.
async function enviarParaUsuario(userId, numero, texto) {
  const { rows } = await pool.query(
    'select instance_name from public.contas_pagar_whatsapp where user_id=$1 and conectado', [userId]);
  if (rows.length) {
    try {
      await enviarWhatsApp(numero, texto, rows[0].instance_name);
      return 'restaurante';
    } catch (e) {
      console.error(`falha pela instância do restaurante (${rows[0].instance_name}), usando a padrão:`, e.message);
    }
  }
  await enviarWhatsApp(numero, texto);
  return 'padrao';
}

async function registrarEnvio(userId, telefone, mensagem, ok, erro, teste, remetente = null) {
  await pool.query(
    'insert into public.contas_pagar_envios (user_id, telefone, mensagem, ok, erro, teste, remetente) values ($1,$2,$3,$4,$5,$6,$7)',
    [userId, telefone, mensagem, ok, erro, teste, remetente]);
}

function montarMensagem(restaurante, grupos) {
  const linha = c => `• ${ddmm(c.vencimento)} — ${c.fornecedor}${c.descricao ? ` (${c.descricao})` : ''} — *${brl(c.valor)}*`;
  const partes = [`🔔 *Contas a pagar${restaurante ? ` — ${restaurante}` : ''}*`];
  if (grupos.vencida.length) partes.push(`⚠️ *Vencidas e ainda não pagas:*\n${grupos.vencida.map(linha).join('\n')}`);
  if (grupos.dia.length) partes.push(`📌 *Vencem hoje:*\n${grupos.dia.map(linha).join('\n')}`);
  if (grupos.antecedencia.length) partes.push(`🗓️ *Vencem nos próximos dias:*\n${grupos.antecedencia.map(linha).join('\n')}`);
  const todas = [...grupos.vencida, ...grupos.dia, ...grupos.antecedencia];
  partes.push(`Total: *${brl(todas.reduce((s, c) => s + Number(c.valor), 0))}*`);
  partes.push('_Aviso automático do sistema de precificação._');
  return partes.join('\n\n');
}

// Falhas recentes não são reenviadas a cada 5 min: espera 1 h entre tentativas.
async function falhouRecentemente(userId) {
  const { rows } = await pool.query(
    "select 1 from public.contas_pagar_envios where user_id=$1 and not ok and not teste and criado_em > now() - interval '1 hour' limit 1", [userId]);
  return rows.length > 0;
}

let rodando = false;
async function rodarAvisos() {
  if (rodando) return;
  const { data: hoje, hora } = hojeSP();
  if (hora < Number(HORA_ENVIO)) return;
  rodando = true;
  try {
    const { rows } = await pool.query(`
      select c.id, c.user_id, c.fornecedor, c.descricao, c.valor, c.vencimento::text as vencimento,
             cfg.telefone, p.nome_restaurante,
             case
               when c.vencimento < $1::date and cfg.avisar_vencidas then 'vencida'
               when c.vencimento = $1::date and cfg.avisar_no_dia then 'dia'
               when c.vencimento > $1::date and c.vencimento <= $1::date + cfg.dias_antes then 'antecedencia'
             end as tipo
        from public.contas_pagar c
        join public.contas_pagar_alerta_config cfg on cfg.user_id = c.user_id and cfg.ativo and cfg.telefone <> ''
        join public.profiles p on p.id = c.user_id and p.ativo
       where c.pago_em is null
         and c.vencimento >= $1::date - 60
         and c.vencimento <= $1::date + cfg.dias_antes
       order by c.vencimento, c.fornecedor`, [hoje]);

    const porUsuario = new Map();
    for (const c of rows) {
      if (!c.tipo) continue;
      if (!porUsuario.has(c.user_id)) porUsuario.set(c.user_id, []);
      porUsuario.get(c.user_id).push(c);
    }

    for (const [userId, contas] of porUsuario) {
      const { rows: jaAvisadas } = await pool.query(
        'select conta_id, tipo from public.contas_pagar_avisos where conta_id = any($1::uuid[])', [contas.map(c => c.id)]);
      const feito = new Set(jaAvisadas.map(a => `${a.conta_id}:${a.tipo}`));
      const pendentes = contas.filter(c => !feito.has(`${c.id}:${c.tipo}`));
      if (!pendentes.length || await falhouRecentemente(userId)) continue;

      const grupos = { vencida: [], dia: [], antecedencia: [] };
      for (const c of pendentes) grupos[c.tipo].push(c);
      const mensagem = montarMensagem(pendentes[0].nome_restaurante, grupos);
      const numero = normalizarTelefone(pendentes[0].telefone);
      try {
        if (!numero) throw new Error('Número de WhatsApp inválido');
        const remetente = await enviarParaUsuario(userId, numero, mensagem);
        await pool.query(
          'insert into public.contas_pagar_avisos (conta_id, tipo) select * from unnest($1::uuid[], $2::text[]) on conflict do nothing',
          [pendentes.map(c => c.id), pendentes.map(c => c.tipo)]);
        await registrarEnvio(userId, pendentes[0].telefone, mensagem, true, null, false, remetente);
        console.log(`aviso enviado: user=${userId} contas=${pendentes.length}`);
      } catch (e) {
        await registrarEnvio(userId, pendentes[0].telefone, mensagem, false, String(e.message || e), false);
        console.error(`falha no aviso: user=${userId}`, e.message);
      }
    }
  } catch (e) {
    console.error('erro na rodada de avisos', e);
  } finally {
    rodando = false;
  }
}

// --- HTTP: envio de teste -------------------------------------------------

function verificarJwt(token) {
  const [h, p, s] = String(token || '').split('.');
  if (!h || !p || !s) return null;
  const esperado = crypto.createHmac('sha256', JWT_SECRET).update(`${h}.${p}`).digest('base64url');
  if (esperado.length !== s.length || !crypto.timingSafeEqual(Buffer.from(esperado), Buffer.from(s))) return null;
  const payload = JSON.parse(Buffer.from(p, 'base64url').toString());
  if (!payload.sub || payload.role !== 'authenticated' || payload.exp * 1000 < Date.now()) return null;
  return payload;
}

const json = (res, status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };

async function lerCorpo(req) {
  try {
    return JSON.parse(await new Promise(r => {
      let d = '';
      req.on('data', c => { d += c; if (d.length > 10000) req.destroy(); });
      req.on('end', () => r(d || '{}'));
    }));
  } catch { return {}; }
}

// Dono da conta, ou admin agindo em nome de um cliente ({user_id}).
async function resolverAlvo(req, res) {
  const jwt = verificarJwt((req.headers.authorization || '').replace(/^Bearer /i, ''));
  if (!jwt) { json(res, 401, { error: 'Sessão inválida. Entre de novo.' }); return null; }
  const body = await lerCorpo(req);
  if (body.user_id && body.user_id !== jwt.sub) {
    const { rows } = await pool.query("select 1 from public.profiles where id=$1 and role='admin' and ativo", [jwt.sub]);
    if (!rows.length) { json(res, 403, { error: 'Sem permissão.' }); return null; }
    return body.user_id;
  }
  return jwt.sub;
}

async function enviarTeste(req, res) {
  const alvo = await resolverAlvo(req, res);
  if (!alvo) return;
  const { rows } = await pool.query(
    'select cfg.telefone, p.nome_restaurante from public.contas_pagar_alerta_config cfg join public.profiles p on p.id=cfg.user_id where cfg.user_id=$1', [alvo]);
  const telefone = rows[0]?.telefone || '';
  const numero = normalizarTelefone(telefone);
  if (!numero) return json(res, 400, { error: 'Salve um número de WhatsApp válido antes de testar (DDD + número).' });

  const mensagem = `✅ *Teste de aviso${rows[0].nome_restaurante ? ` — ${rows[0].nome_restaurante}` : ''}*\n\nEste número vai receber os lembretes de vencimento das contas a pagar.\n\n_Aviso automático do sistema de precificação._`;
  try {
    const remetente = await enviarParaUsuario(alvo, numero, mensagem);
    await registrarEnvio(alvo, telefone, mensagem, true, null, true, remetente);
    json(res, 200, { ok: true, remetente });
  } catch (e) {
    await registrarEnvio(alvo, telefone, mensagem, false, String(e.message || e), true);
    json(res, 502, { error: 'Não foi possível enviar pelo WhatsApp agora.' });
  }
}

// --- WhatsApp próprio do restaurante (instância na Evolution) ---------------

const nomeInstancia = userId => `precificacao-${userId}`;

function extrairNumero(item) {
  const jid = item?.ownerJid || item?.owner || item?.instance?.owner || '';
  const d = String(jid).split('@')[0].replace(/\D/g, '');
  return d || null;
}

async function statusWhatsApp(alvo) {
  const { rows } = await pool.query('select * from public.contas_pagar_whatsapp where user_id=$1', [alvo]);
  if (!rows.length) return { existe: false, conectado: false, numero: null, estado: null };
  const nome = rows[0].instance_name;
  const r = await evolution(`/instance/connectionState/${encodeURIComponent(nome)}`);
  if (r.status === 404) {
    await pool.query('delete from public.contas_pagar_whatsapp where user_id=$1', [alvo]);
    return { existe: false, conectado: false, numero: null, estado: null };
  }
  if (!r.ok) throw new Error(`Evolution ${r.status}`);
  const estado = r.data?.instance?.state ?? r.data?.state ?? null;
  const conectado = estado === 'open';
  let numero = conectado ? rows[0].numero : null;
  if (conectado && !numero) {
    const fi = await evolution(`/instance/fetchInstances?instanceName=${encodeURIComponent(nome)}`);
    const lista = Array.isArray(fi.data) ? fi.data : [fi.data];
    numero = lista.map(extrairNumero).find(Boolean) || null;
  }
  await pool.query(
    'update public.contas_pagar_whatsapp set conectado=$2, numero=$3, atualizado_em=now() where user_id=$1',
    [alvo, conectado, numero]);
  return { existe: true, conectado, numero, estado };
}

async function conectarWhatsApp(alvo) {
  const nome = nomeInstancia(alvo);
  await pool.query(
    'insert into public.contas_pagar_whatsapp (user_id, instance_name) values ($1,$2) on conflict (user_id) do nothing',
    [alvo, nome]);
  const estado = await evolution(`/instance/connectionState/${encodeURIComponent(nome)}`);
  let qr = null;
  if (estado.status === 404) {
    const c = await evolution('/instance/create', {
      method: 'POST',
      body: JSON.stringify({ instanceName: nome, qrcode: true, integration: 'WHATSAPP-BAILEYS' }),
    });
    if (!c.ok) throw new Error(`Evolution ${c.status}: ${c.texto.slice(0, 200)}`);
    qr = c.data?.qrcode?.base64 ?? c.data?.base64 ?? null;
  } else if ((estado.data?.instance?.state ?? estado.data?.state) === 'open') {
    return { conectado: true, qrcode: null };
  }
  if (!qr) {
    const c = await evolution(`/instance/connect/${encodeURIComponent(nome)}`);
    if (!c.ok) throw new Error(`Evolution ${c.status}: ${c.texto.slice(0, 200)}`);
    qr = c.data?.base64 ?? c.data?.qrcode?.base64 ?? null;
  }
  return { conectado: false, qrcode: qr };
}

async function desconectarWhatsApp(alvo) {
  const { rows } = await pool.query('select instance_name from public.contas_pagar_whatsapp where user_id=$1', [alvo]);
  if (rows.length) {
    const nome = encodeURIComponent(rows[0].instance_name);
    await evolution(`/instance/logout/${nome}`, { method: 'DELETE' });
    await evolution(`/instance/delete/${nome}`, { method: 'DELETE' });
    await pool.query('delete from public.contas_pagar_whatsapp where user_id=$1', [alvo]);
  }
}

async function rotaWhatsApp(acao, req, res) {
  const alvo = await resolverAlvo(req, res);
  if (!alvo) return;
  try {
    if (acao === 'status') return json(res, 200, await statusWhatsApp(alvo));
    if (acao === 'conectar') return json(res, 200, await conectarWhatsApp(alvo));
    if (acao === 'desconectar') { await desconectarWhatsApp(alvo); return json(res, 200, { ok: true }); }
    json(res, 404, { error: 'not found' });
  } catch (e) {
    console.error(`whatsapp/${acao}:`, e.message);
    json(res, 502, { error: 'Não foi possível falar com o WhatsApp agora. Tente de novo em instantes.' });
  }
}

// Funcionários da Mafra Ads (ver equipe.mjs)
const rotaEquipe = criarEquipe({ pool, jwtSecret: JWT_SECRET, verificarJwt, lerCorpo, json });

http.createServer((req, res) => {
  const rotaWa = req.method === 'POST' && req.url.match(/^\/api\/alertas\/whatsapp\/(status|conectar|desconectar)$/);
  if (req.method === 'POST' && req.url === '/api/alertas/teste') {
    enviarTeste(req, res).catch(e => { console.error(e); json(res, 500, { error: 'Erro interno' }); });
  } else if (rotaWa) {
    rotaWhatsApp(rotaWa[1], req, res).catch(e => { console.error(e); json(res, 500, { error: 'Erro interno' }); });
  } else if (req.url.startsWith('/api/equipe/')) {
    rotaEquipe(req, res).catch(e => { console.error(e); json(res, 500, { error: 'Erro interno' }); });
  } else if (req.url === '/api/alertas/health') {
    json(res, 200, { ok: true });
  } else {
    json(res, 404, { error: 'not found' });
  }
}).listen(Number(PORT), () => console.log(`notifier na porta ${PORT}, envio a partir das ${HORA_ENVIO}h`));

setInterval(rodarAvisos, 5 * 60 * 1000);
setTimeout(rodarAvisos, 10 * 1000);

// Vendas da Saipos → Controle de Vendas (ver saipos.mjs)
const saipos = criarSaipos({ pool, hojeSP });
setInterval(saipos.rodar, 30 * 60 * 1000);
setTimeout(saipos.rodar, 60 * 1000);

// Vendas e entregadores do Cardápio Web → Controle de Vendas (ver cardapioweb.mjs)
const cardapioWeb = criarCardapioWeb({ pool, hojeSP });
setInterval(cardapioWeb.rodar, 30 * 60 * 1000);
setTimeout(cardapioWeb.rodar, 90 * 1000);
