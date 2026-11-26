/**
 * Acha na tela o elemento citado num guia, pelo texto que a pessoa vê. É o mesmo código nas
 * fotos (scripts/ajuda/gerar.mjs) e no "Mostrar na tela", então, se um botão mudar de nome, a
 * geração da ajuda acusa antes de o usuário perceber.
 *
 * Formatos: `botao:Novo Insumo`, `campo:Nome do Insumo`, `coluna:Perda (%)`, `card:Resumo Mensal`,
 * `texto:…`, `linha:…` (linha da tabela), `menu:Insumos`, `css:…`. `#2` no fim pega o 2º igual.
 */
const limpo = (s: string | null | undefined) => (s || '').replace(/\s+/g, ' ').trim();
const visivel = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && e.checkVisibility(); };
const area = (e: Element) => { const r = e.getBoundingClientRect(); return r.width * r.height; };

export function acharAlvo(alvo: string): Element | null {
  const m = alvo.match(/^(\w+):([\s\S]*?)(?:#(\d+))?$/);
  if (!m) return null;
  const [, tipo, nome] = m;
  const n = Number(m[3] || 1) - 1;
  const janelas = [...document.querySelectorAll('[role=dialog],[role=alertdialog]')].filter(e => !e.closest('[data-ajuda]') && visivel(e));
  const raiz = tipo === 'menu' || tipo === 'css' || tipo === 'topo' ? document.body
    : janelas[janelas.length - 1] || document.querySelector('main') || document.body;
  const todos = (sel: string, r: Element = raiz) => [...r.querySelectorAll(sel)].filter(e => visivel(e) && !e.closest('[data-ajuda]'));
  const igual = (l: Element[], txt: (e: Element) => string[]) => {
    const exatos = l.filter(e => txt(e).some(t => t === nome));
    return exatos.length ? exatos : l.filter(e => txt(e).some(t => t.startsWith(nome)));
  };
  const rotulo = (e: Element) => [limpo(e.textContent), e.getAttribute('title') || '', e.getAttribute('aria-label') || ''];

  if (tipo === 'css') return [...document.querySelectorAll(nome)].filter(e => visivel(e) && (nome.includes('data-ajuda') || !e.closest('[data-ajuda]')))[n] || null;
  if (tipo === 'menu') return igual(todos('[data-sidebar=menu-button]'), rotulo)[n] || null;
  if (tipo === 'topo') return igual(todos('header button'), rotulo)[n] || null;
  if (tipo === 'botao') return igual(todos('button,a,[role=tab],[role=switch]'), rotulo)[n] || null;
  if (tipo === 'coluna') return igual(todos('th'), rotulo)[n] || null;
  if (tipo === 'linha') return todos('tr').filter(e => limpo(e.textContent).includes(nome) || [...e.querySelectorAll('input')].some(i => i.value === nome))[n] || null;
  if (tipo === 'campo') {
    const controle = 'input,textarea,[role=combobox],[role=switch]';
    for (const l of igual(todos('label'), rotulo).slice(n)) {
      const c = [l, l.parentElement, l.parentElement?.parentElement].map(p => p?.querySelector(controle)).find(x => x && visivel(x));
      if (c) return c;
    }
    return todos('input,textarea').filter(e => limpo(e.getAttribute('placeholder')) === nome)[n] || null;
  }
  const textos = igual(todos('h1,h2,h3,h4,p,span,div,td,label,strong,b'), e => [limpo(e.textContent)]).sort((a, b) => area(a) - area(b));
  if (tipo === 'texto') return textos[n] || null;
  if (tipo === 'card') {
    const t = textos[n] || igual(todos('h1,h2,h3,h4,p,span,div'), e => [limpo(e.firstChild?.textContent)]).sort((a, b) => area(a) - area(b))[n];
    return t?.closest('.rounded-lg.border, .rounded-md.border') || t || null;
  }
  return null;
}
