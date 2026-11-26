// Sobe o sistema com o restaurante fictício: nenhum pedido sai para a internet nem para o banco real.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { AGORA, API, EQUIPE, ESTADO, TABELAS, USUARIOS } from './mundo.mjs';

export const VP = { width: 1360, height: 1080 }, DPR = 1.5;
const PORTA = 4179;
export const BASE = `http://localhost:${PORTA}`;
// desenho que parece um QR Code, sem conteúdo
const QR = 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 25 25' shape-rendering='crispEdges'><rect width='25' height='25' fill='#fff'/>${Array.from({ length: 625 }, (_, i) => (((i * 7919) ^ (i * i * 31)) % 5 < 2 ? `<rect x='${i % 25}' y='${Math.floor(i / 25)}' width='1' height='1'/>` : '')).join('')}</svg>`);
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const sessao = u => {
  const exp = Math.floor(new Date(AGORA).getTime() / 1000) + 86400;
  return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: u.id, role: 'authenticated', exp })}.demo`, refresh_token: 'demo', token_type: 'bearer', expires_in: 86400, expires_at: exp, user: { id: u.id, email: u.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: { nome_restaurante: u.nome }, created_at: '2026-06-01T00:00:00Z' } };
};
export async function abrirEstudio(raiz) {
  const saida = fs.mkdtempSync(path.join(os.tmpdir(), 'precificacao-ajuda-'));
  const env = { ...process.env, VITE_SUPABASE_URL: API, VITE_SUPABASE_PUBLISHABLE_KEY: 'demo', VITE_SUPABASE_PROJECT_ID: 'demo' };
  const vite = path.join(raiz, 'node_modules/vite/bin/vite.js');
  const b = spawnSync(process.execPath, [vite, 'build', '--outDir', saida, '--emptyOutDir', '--logLevel', 'error'], { cwd: raiz, env, encoding: 'utf8' });
  if (b.status) throw new Error(`build da demonstração falhou:\n${b.stderr || b.stdout}`);
  const srv = spawn(process.execPath, [vite, 'preview', '--outDir', saida, '--port', String(PORTA), '--strictPort', '--logLevel', 'error'], { cwd: raiz, env, stdio: 'ignore' });
  const fechar = () => { try { srv.kill(); } catch { /* já saiu */ } fs.rmSync(saida, { recursive: true, force: true }); };
  process.on('exit', fechar); process.on('SIGINT', () => process.exit(1));
  for (let i = 0; ; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* subindo */ } if (i > 60) throw new Error('a demonstração não subiu'); await new Promise(r => setTimeout(r, 250)); }
  const browser = await chromium.launch();
  const errosTela = new Set();

  async function pagina({ perfil = 'cliente', vazio = false, celular = false, semWhatsApp = false, inativo = false } = {}) {
    const u = perfil === 'visitante' ? null : USUARIOS[perfil];
    const ctx = await browser.newContext({ viewport: celular ? { width: 400, height: 820 } : VP, deviceScaleFactor: celular ? 2 : DPR, isMobile: celular, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce' });
    const banco = structuredClone(TABELAS);
    const estado = vazio ? { insumos: [], receitas: [], produtos: [], combos: [], despesasFixas: [], itensCardapio: [], itensManipulados: [], vendas: [], ofertas: [], precosProdutos: [], lucrosAtuais: [], fechamentos: [] } : ESTADO;
    await ctx.route('**/*', async r => {
      const q = r.request(), url = new URL(q.url());
      const json = (o, status = 200) => r.fulfill({ status, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'content-type': 'application/json' }, body: JSON.stringify(o) });
      if (url.pathname.startsWith('/api/alertas/')) return json(url.pathname.endsWith('status') ? (semWhatsApp ? { existe: false, conectado: false, numero: null } : { existe: true, conectado: true, numero: '5535911111111' }) : { ok: true, conectado: false, qrcode: QR });
      if (url.pathname.startsWith('/api/equipe/')) return json(url.pathname.endsWith('listar') ? EQUIPE : { ok: true });
      if (url.origin === BASE) return r.continue();
      if (url.origin !== API) return r.abort();
      if (q.method() === 'OPTIONS') return json({});
      if (url.pathname.startsWith('/auth/v1/')) return url.pathname.endsWith('/user') ? json(sessao(u || USUARIOS.cliente).user) : json(sessao(u || USUARIOS.cliente));
      const tabela = url.pathname.split('/').pop(), unico = (q.headers().accept || '').includes('vnd.pgrst.object');
      let linhas = tabela === 'app_state' ? [{ user_id: USUARIOS.cliente.id, state: estado, updated_at: '2026-11-18T12:00:00+00:00' }] : banco[tabela] || [];
      if (tabela === 'profiles' && inativo) linhas = linhas.map(l => ({ ...l, ativo: false, ultimo_acesso: null }));
      for (const [k, v] of url.searchParams) if (v.startsWith('eq.') && tabela !== 'app_state') linhas = linhas.filter(l => String(l[k]) === v.slice(3));
      if (q.method() !== 'GET') return json(unico ? linhas[0] || { updated_at: '2026-11-18T12:00:00+00:00' } : linhas.length ? linhas : [{}]);
      return unico ? (linhas.length ? json(linhas[0]) : json({ code: 'PGRST116', message: 'sem linhas', details: 'The result contains 0 rows' }, 406)) : json(linhas);
    });
    if (u) await ctx.addInitScript(s => { if (!localStorage.getItem('sb-demo-auth-token')) localStorage.setItem('sb-demo-auth-token', s); }, JSON.stringify(sessao(u)));
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    await p.clock.setFixedTime(new Date(AGORA));
    p.on('pageerror', e => errosTela.add(`${new URL(p.url()).pathname}: ${e.message.slice(0, 160)}`));
    return p;
  }
  return { pagina, browser, errosTela, fechar: async () => { await browser.close(); fechar(); } };
}
