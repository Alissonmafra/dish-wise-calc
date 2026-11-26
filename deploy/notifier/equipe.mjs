// Equipe da Mafra Ads (tela /equipe): POST /api/equipe/{listar,criar,nome,senha,situacao,excluir}.
// Só o dono (profiles.dono) usa. Logins são criados no GoTrue com um JWT service_role de curta
// duração; o funcionário vira admin por SQL (o app não consegue mudar papel).
import crypto from 'node:crypto';

const AUTH_URL = process.env.AUTH_URL || 'http://dwc_auth:9999';
const UUID = /^[0-9a-f-]{36}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

class Erro extends Error { constructor(status, msg) { super(msg); this.status = status; } }

export function criarEquipe({ pool, jwtSecret, verificarJwt, lerCorpo, json }) {
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  function tokenServico() {
    const agora = Math.floor(Date.now() / 1000);
    const corpo = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ role: 'service_role', iss: 'supabase', iat: agora, exp: agora + 60 })}`;
    return `${corpo}.${crypto.createHmac('sha256', jwtSecret).update(corpo).digest('base64url')}`;
  }
  async function auth(metodo, caminho, corpo) {
    const r = await fetch(`${AUTH_URL}/admin/users${caminho}`, {
      method: metodo,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${tokenServico()}` },
      body: corpo ? JSON.stringify(corpo) : undefined,
      signal: AbortSignal.timeout(15000),
    });
    const texto = await r.text();
    let data = null;
    try { data = JSON.parse(texto); } catch { /* resposta vazia */ }
    if (r.ok) return data;
    if (r.status === 422 && /already|exists/i.test(texto)) throw new Erro(409, 'Este e-mail já tem cadastro no sistema.');
    if (r.status === 422 && /password/i.test(texto)) throw new Erro(400, 'Senha recusada: use uma senha mais forte.');
    console.error(`[equipe] auth ${metodo} ${r.status}`, texto.slice(0, 200));
    throw new Erro(502, 'Não foi possível concluir agora. Tente de novo em instantes.');
  }

  const texto = (v, max) => String(v ?? '').trim().slice(0, max);
  function senhaValida(v) {
    const s = String(v ?? '');
    if (s.length < 8) throw new Erro(400, 'A senha deve ter no mínimo 8 caracteres.');
    if (Buffer.byteLength(s) > 72) throw new Erro(400, 'A senha deve ter no máximo 72 caracteres.');
    return s;
  }
  /** Só mexe em funcionário: nunca em cliente nem no próprio dono. */
  async function funcionario(id) {
    if (!UUID.test(String(id))) throw new Erro(400, 'Funcionário inválido.');
    const { rows } = await pool.query(`select id from public.profiles where id = $1 and role = 'admin' and not dono`, [id]);
    if (!rows.length) throw new Erro(404, 'Funcionário não encontrado.');
    return rows[0].id;
  }

  const acoes = {
    async listar() {
      const { rows } = await pool.query(
        `select p.id, p.nome_restaurante as nome, u.email, p.ativo, p.dono, p.criado_em, u.last_sign_in_at as ultimo_acesso
           from public.profiles p join auth.users u on u.id = p.id
          where p.role = 'admin' order by p.dono desc, lower(p.nome_restaurante)`);
      return { equipe: rows };
    },
    async criar(b) {
      const nome = texto(b.nome, 80), email = texto(b.email, 200).toLowerCase();
      if (!nome) throw new Erro(400, 'Informe o nome.');
      if (!EMAIL.test(email)) throw new Erro(400, 'Informe um e-mail válido.');
      const u = await auth('POST', '', { email, password: senhaValida(b.senha), email_confirm: true, user_metadata: { nome_restaurante: nome } });
      try {
        const r = await pool.query(`update public.profiles set role = 'admin', ativo = true, nome_restaurante = $2 where id = $1`, [u.id, nome]);
        if (r.rowCount !== 1) throw new Error('perfil não criado');
      } catch (e) {
        await auth('DELETE', `/${u.id}`).catch(() => {}); // não deixa login pela metade
        throw e;
      }
      return { id: u.id };
    },
    async nome(b) {
      const id = await funcionario(b.id), nome = texto(b.nome, 80);
      if (!nome) throw new Erro(400, 'Informe o nome.');
      await pool.query('update public.profiles set nome_restaurante = $2 where id = $1', [id, nome]);
      return { ok: true };
    },
    async senha(b) {
      await auth('PUT', `/${await funcionario(b.id)}`, { password: senhaValida(b.senha) });
      return { ok: true };
    },
    async situacao(b) {
      const id = await funcionario(b.id), ativo = b.ativo === true;
      // O banco corta os dados na hora (is_admin exige ativo); o bloqueio impede novo login
      await pool.query('update public.profiles set ativo = $2 where id = $1', [id, ativo]);
      await auth('PUT', `/${id}`, { ban_duration: ativo ? 'none' : '876000h' });
      return { ok: true };
    },
    async excluir(b) {
      await auth('DELETE', `/${await funcionario(b.id)}`);
      return { ok: true };
    },
  };

  return async function rota(req, res) {
    const nome = req.method === 'POST' && req.url.match(/^\/api\/equipe\/(\w+)$/)?.[1];
    const acao = nome && Object.hasOwn(acoes, nome) && acoes[nome];
    if (!acao) return json(res, 404, { error: 'not found' });
    try {
      const jwt = verificarJwt((req.headers.authorization || '').replace(/^Bearer /i, ''));
      if (!jwt) throw new Erro(401, 'Sessão inválida. Entre de novo.');
      const { rows } = await pool.query(`select 1 from public.profiles where id = $1 and role = 'admin' and ativo and dono`, [jwt.sub]);
      if (!rows.length) throw new Erro(403, 'Só o administrador principal gerencia a equipe.');
      json(res, 200, await acao(await lerCorpo(req)));
    } catch (e) {
      if (!(e instanceof Erro)) console.error('[equipe]', e.message);
      json(res, e.status || 500, { error: e instanceof Erro ? e.message : 'Erro interno' });
    }
  };
}
