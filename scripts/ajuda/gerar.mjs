// Documentação automática: abre o sistema com o restaurante fictício, fotografa as telas, mede onde
// está cada botão citado em src/ajuda/conteudo.ts e grava as imagens, o Atlas, as novidades e o manual.
//   npm run ajuda            gera tudo e acusa o que sumiu
//   npm run ajuda:conferir   só confere se a ajuda está em dia com o sistema (o deploy usa)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
process.chdir(RAIZ);
const ARQ = path.join(RAIZ, 'public/ajuda-arquivos'), IMG = path.join(ARQ, 'img'), INDICE = path.join(RAIZ, 'src/ajuda/gerado.json'), INTERNO = path.join(RAIZ, 'scripts/ajuda/interno.json');
const le = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const antes = le(INTERNO), indiceAntes = le(INDICE);

// versão = tudo o que muda uma tela ou um texto da ajuda
const arquivos = d => fs.readdirSync(d, { withFileTypes: true }).filter(e => !e.name.startsWith('.')).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap(e => (e.isDirectory() ? arquivos(`${d}/${e.name}`) : [`${d}/${e.name}`]));
const versao = () => { const h = crypto.createHash('sha1'); for (const f of [...arquivos('src'), ...arquivos('scripts/ajuda'), 'index.html', 'tailwind.config.ts']) if (!/gerado\.json$|interno\.json$/.test(f)) h.update(f).update(fs.readFileSync(f)); return h.digest('hex').slice(0, 12); };
if (process.argv.includes('--conferir')) {
  const falta = !antes ? ['ajuda ainda não gerada'] : [...(antes.versao !== versao() ? ['o sistema mudou depois das últimas imagens'] : []), ...['manual.pdf', 'manual-admin.pdf'].filter(f => !fs.existsSync(path.join(ARQ, f))).map(f => `falta ${f}`), ...antes.problemas];
  console.log(falta.length ? `✘ Ajuda desatualizada:\n - ${falta.join('\n - ')}` : `✔ Ajuda em dia (${antes.gerado.slice(0, 10)})`);
  process.exit(falta.length ? 1 : 0);
}

const doTs = f => transformSync(fs.readFileSync(f, 'utf8'), { loader: 'ts', format: 'esm' }).code;
const C = await import('data:text/javascript;base64,' + Buffer.from(doTs('src/ajuda/conteudo.ts')).toString('base64'));
const ALVO = doTs('src/ajuda/alvo.ts').replace(/export\s*\{[\s\S]*?\};?/g, '').replace(/export /g, '');
const { abrirEstudio, BASE, VP, DPR } = await import('./estudio.mjs');
const { CENAS } = await import('./cenas.mjs');
const { manual } = await import('./manual.mjs');
const problemas = [], avisos = [];

// ---------- textos e rotas ----------
const ids = new Set(C.GUIAS.map(g => g.id)), telas = new Set(C.ATLAS.map(t => t.id));
if (ids.size !== C.GUIAS.length) problemas.push('há guias com o mesmo id');
for (const g of C.GUIAS) for (const p of g.passos) if (p.cena && !CENAS[p.cena]) problemas.push(`guia "${g.t}": cena "${p.cena}" não existe`);
for (const t of C.ATLAS) { if (!CENAS[t.cena]) problemas.push(`atlas "${t.t}": cena "${t.cena}" não existe`); for (const r of t.recebe || []) if (!telas.has(r)) problemas.push(`atlas "${t.t}": recebe de "${r}", que não existe`); for (const p of t.pts) if (p.guia && !ids.has(p.guia)) problemas.push(`atlas "${t.t}": guia "${p.guia}" não existe`); }
for (const p of [...C.PROBLEMAS, ...C.JORNADA]) if (p.guia && !ids.has(p.guia)) problemas.push(`"${p.q || p.t}": guia "${p.guia}" não existe`);
for (const [, rota] of fs.readFileSync('src/App.tsx', 'utf8').matchAll(/<Route path="([^"]+)"/g)) {
  if (C.ROTAS_FORA[rota] || rota === '/*') continue;
  if (!C.ATLAS.some(t => t.rota === rota)) problemas.push(`tela nova sem Atlas: ${rota}`);
  if (!C.GUIAS.some(g => g.rota === rota)) problemas.push(`tela nova sem guia: ${rota}`);
}

// ---------- fotos ----------
const est = await abrirEstudio(RAIZ);
fs.mkdirSync(IMG, { recursive: true });
const lab = await (await est.browser.newContext()).newPage();
async function webp(buf, clip, nome, q = 0.82) {
  const o = await lab.evaluate(async ([b, c, q]) => { const im = new Image(); im.src = 'data:image/png;base64,' + b; await im.decode(); const k = c || { x: 0, y: 0, w: im.width, h: im.height }, cv = document.createElement('canvas'); cv.width = Math.round(k.w); cv.height = Math.round(k.h); cv.getContext('2d').drawImage(im, k.x, k.y, k.w, k.h, 0, 0, cv.width, cv.height); return { d: cv.toDataURL('image/webp', q).split(',')[1], w: cv.width, h: cv.height }; }, [buf.toString('base64'), clip, q]);
  const bin = Buffer.from(o.d, 'base64'), f = `${nome}-${crypto.createHash('sha1').update(bin).digest('hex').slice(0, 8)}.webp`;
  fs.writeFileSync(path.join(IMG, f), bin);
  return { src: `img/${f}`, w: o.w, h: o.h };
}
const medir = (p, alvos) => p.evaluate(([codigo, alvos]) => {
  const achar = new Function(`${codigo}; return acharAlvo;`)();
  return alvos.map(a => { const e = achar(a); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
}, [ALVO, alvos]);
// traz para a vista tudo o que o passo marca (inclusive tabelas largas, que rolam de lado)
const rolar = (p, alvos) => p.evaluate(([codigo, alvos]) => {
  const achar = new Function(`${codigo}; return acharAlvo;`)();
  const es = alvos.map(achar).filter(Boolean);
  if (!es.length) return;
  for (const e of [es[es.length - 1], es[0]]) e.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  es[es.length >> 1].scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
}, [ALVO, alvos]);
const cortar = (b, vp) => { const x = Math.max(0, b.x), y = Math.max(0, b.y), x2 = Math.min(vp.width, b.x + b.w), y2 = Math.min(vp.height, b.y + b.h); return x2 - x > 3 && y2 - y > 3 ? { x, y, w: x2 - x, h: y2 - y } : null; };
const folga = (b, r, f = 5) => { const x = Math.max(r.x, b.x - f), y = Math.max(r.y, b.y - f); return { x, y, w: Math.min(r.x + r.w, b.x + b.w + f) - x, h: Math.min(r.y + r.h, b.y + b.h + f) - y }; };
const pct = (b, r) => ({ x: +((b.x - r.x) / r.w * 100).toFixed(2), y: +((b.y - r.y) / r.h * 100).toFixed(2), w: +(b.w / r.w * 100).toFixed(2), h: +(b.h / r.h * 100).toFixed(2) });
function recorte(bs, vp, janela) {
  if (janela) { const x = Math.max(0, janela.x - 40), y = Math.max(0, janela.y - 30); return { x, y, w: Math.min(vp.width - x, janela.w + 80), h: Math.min(vp.height - y, janela.h + 60) }; }
  const y1 = Math.min(...bs.map(b => b.y)) - 60, y2 = Math.max(...bs.map(b => b.y + b.h)) + 60;
  let h = Math.min(vp.height, Math.max(y2 - y1, 360));
  return { x: 0, y: Math.max(0, Math.min((y1 + y2) / 2 - h / 2, vp.height - h)), w: vp.width, h };
}
const R = { passos: {}, atlas: {} }, controles = {};
const usadas = [...new Set([...C.GUIAS.flatMap(g => g.passos.map(p => p.cena)), ...C.ATLAS.map(t => t.cena)].filter(Boolean))];
for (const cena of usadas) {
  const c = CENAS[cena];
  if (!c) continue;
  let p;
  try {
    p = await est.pagina(c.opcoes);
    await p.goto(BASE + c.rota);
    await p.waitForTimeout(1300);
    await p.evaluate(() => document.fonts.ready);
    await c.preparar?.(p);
    await p.waitForTimeout(700);
    const vp = p.viewportSize(), cheio = { x: 0, y: 0, w: vp.width, h: vp.height };
    const daCena = C.GUIAS.flatMap(g => g.passos.map((s, i) => ({ g, s, i }))).filter(x => x.s.cena === cena);
    for (const { g, s, i } of daCena) {
      const m = s.m || [];
      await p.evaluate(() => { getSelection()?.removeAllRanges(); if (!document.querySelector('[role=dialog]')) document.activeElement?.blur?.(); });
      if (!s.cheia) await rolar(p, m);
      await p.waitForTimeout(220);
      const bs = (await medir(p, m)).map((b, k) => { const v = b && cortar(b, vp); if (!b) problemas.push(`${cena}: guia "${g.t}", passo ${i + 1}: não achei ${m[k]}`); else if (!v) avisos.push(`${cena}: guia "${g.t}", passo ${i + 1}: ${m[k]} ficou fora da foto`); return v; }).filter(Boolean);
      const jan = (await medir(p, ['css:[role=dialog]:not([data-ajuda]),[role=alertdialog]']))[0];
      const rc = s.cheia || !bs.length ? cheio : recorte(bs, vp, jan && cortar(jan, vp));
      const buf = await p.screenshot();
      const img = await webp(buf, rc === cheio ? null : { x: rc.x * DPR, y: rc.y * DPR, w: rc.w * DPR, h: rc.h * DPR }, `${g.id}-${i + 1}`);
      R.passos[`${g.id}-${i}`] = { ...img, marks: bs.filter(b => b.w * b.h < cheio.w * cheio.h * 0.8).map(b => pct(folga(b, rc), rc)) };
    }
    for (const t of C.ATLAS.filter(t => t.cena === cena)) {
      await p.evaluate(() => { window.scrollTo(0, 0); for (const e of document.querySelectorAll('main, main *')) if (e.scrollTop || e.scrollLeft) e.scrollTo(0, 0); });
      // página inteira: a janela cresce até caber tudo (inclusive tabela larga), para medir e fotografar no mesmo estado
      const sobra = await p.evaluate(() => Math.max(0, ...[document.documentElement, ...document.querySelectorAll('main, main *')].map(e => (e.clientWidth ? e.scrollWidth - e.clientWidth : 0)).filter(x => x < 1400)));
      if (sobra > 8) { await p.setViewportSize({ width: Math.min(VP.width + sobra + 24, 2500), height: VP.height }); await p.waitForTimeout(700); }
      const alt = await p.evaluate(() => Math.max(document.documentElement.scrollHeight, (document.querySelector('main')?.scrollHeight || 0) + 60));
      await p.setViewportSize({ width: p.viewportSize().width, height: Math.min(Math.max(VP.height, alt), 2600) });
      await p.waitForTimeout(900);
      const v = p.viewportSize(), tudo = { x: 0, y: 0, w: v.width, h: v.height };
      const pts = (await medir(p, t.pts.map(x => x.alvo))).map((b, k) => { const z = b && cortar(b, v); if (!z) problemas.push(`atlas "${t.t}": não achei ${t.pts[k].alvo}`); return z && { ...pct(folga(z, tudo), tudo), i: k }; }).filter(Boolean);
      const nomes = await p.evaluate(() => [...new Set([...(document.querySelector('main') || document.body).querySelectorAll('button,th,label')].filter(e => e.checkVisibility() && !e.closest('tbody')).map(e => (e.title || e.getAttribute('aria-label') || (e.getAttribute('role') === 'combobox' ? '' : e.textContent) || '').replace(/\d[\d.,]*%?/g, '').replace(/\s+/g, ' ').trim()).filter(x => x.length > 2 && x.length < 46))]);
      controles[t.t] = nomes;
      const citados = JSON.stringify(t.pts.map(x => x.alvo));
      const extras = nomes.filter(x => !citados.includes(x)).slice(0, 24);
      R.atlas[t.id] = { ...(await webp(await p.screenshot(), null, `atlas-${t.id}`, 0.78)), pts, auto: extras.map(x => ({ t: x })) };
      await p.setViewportSize(vp);
    }
    console.log('✔', cena);
  } catch (e) { problemas.push(`${cena}: não consegui fotografar (${String(e.message).split('\n')[0].slice(0, 160)})`); console.log('✘', cena, String(e.message).slice(0, 300)); }
  await p?.context().close().catch(() => {});
}
for (const e of est.errosTela) problemas.push(`erro na tela ${e}`);

// ---------- novidades: compara com a geração anterior ----------
const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const inventario = { 'Nova tela': C.ATLAS.filter(t => !t.admin).map(t => t.t), 'Novo guia': C.GUIAS.filter(g => !g.admin).map(g => g.t), ...Object.fromEntries(Object.entries(controles).filter(([t]) => !C.ATLAS.find(x => x.t === t)?.admin).map(([t, l]) => [`Novo em ${t}`, l])) };
const novidades = indiceAntes?.novidades?.length ? indiceAntes.novidades : [[hoje, 'Central de Ajuda, Atlas do sistema, manual em PDF e ajuda dentro de cada tela.']];
// compara só as letras: mudar pontuação ou número no rótulo não é novidade
const letras = x => x.replace(/[^\p{L}]+/gu, '').toLowerCase();
if (antes?.inventario) for (const [k, l] of Object.entries(inventario)) if (antes.inventario[k]) for (const x of l) if (!antes.inventario[k].some(y => letras(y) === letras(x)) && !novidades.some(n => n[1] === `${k}: ${x}.`)) novidades.unshift([hoje, `${k}: ${x}.`]);

const gerado = new Date().toISOString();
fs.writeFileSync(INDICE, JSON.stringify({ gerado, passos: R.passos, atlas: R.atlas, novidades }));
const vivas = new Set([...Object.values(R.passos), ...Object.values(R.atlas)].map(x => path.basename(x.src)));
for (const f of fs.readdirSync(IMG)) if (!vivas.has(f)) fs.unlinkSync(path.join(IMG, f));

// ---------- manuais em PDF (JPEG menor: webp dentro de PDF fica enorme) ----------
const jpg = new Map();
for (const x of [...Object.values(R.passos), ...Object.values(R.atlas)]) jpg.set(x.src, 'data:image/jpeg;base64,' + await lab.evaluate(async b => { const im = new Image(); im.src = 'data:image/webp;base64,' + b; await im.decode(); const k = Math.min(1, 1150 / im.width), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.72).split(',')[1]; }, fs.readFileSync(path.join(ARQ, x.src)).toString('base64')));
for (const admin of [false, true]) {
  const p = await (await est.browser.newContext()).newPage();
  await p.setContent(manual(C, R, gerado, admin, s => jpg.get(s)), { waitUntil: 'load' });
  await p.evaluate(() => Promise.all([...document.images].map(i => i.decode().catch(() => {}))));
  await p.pdf({ path: path.join(ARQ, admin ? 'manual-admin.pdf' : 'manual.pdf'), format: 'A4', printBackground: true, margin: { top: '15mm', bottom: '16mm', left: '15mm', right: '15mm' }, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="width:100%;font:8px Arial;color:#777;padding:0 15mm;display:flex;justify-content:space-between"><span>Manual do sistema de precificação · Mafra Ads</span><span class="pageNumber"></span></div>' });
}
fs.writeFileSync(INTERNO, JSON.stringify({ gerado, versao: versao(), inventario, problemas, avisos }, null, 1));
await est.fechar();
const peso = fs.readdirSync(IMG).reduce((s, f) => s + fs.statSync(path.join(IMG, f)).size, 0);
console.log(`\n${C.GUIAS.length} guias, ${Object.keys(R.passos).length} imagens de passos, ${Object.keys(R.atlas).length} telas no Atlas (${(peso / 1e6).toFixed(1)} MB)`);
if (avisos.length) console.log('\nAvisos:\n - ' + avisos.join('\n - '));
if (problemas.length) console.log('\n✘ Problemas:\n - ' + problemas.join('\n - '));
process.exit(problemas.length ? 1 : 0);
