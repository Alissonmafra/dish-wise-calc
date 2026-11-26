import { ATLAS, CATEGORIAS, DICIONARIO, GUIAS, PROBLEMAS } from './conteudo';
import bruto from './gerado.json';

export interface Marca { x: number; y: number; w: number; h: number }
export interface Foto { src: string; w: number; h: number; marks: Marca[] }
export interface FotoAtlas { src: string; w: number; h: number; pts: (Marca & { i: number })[]; auto: (Marca & { t: string })[] }
interface Gerado { gerado: string; passos: Record<string, Foto>; atlas: Record<string, FotoAtlas>; novidades: [string, string][] }

export const GERADO = bruto as unknown as Gerado;
export const ARQ = '/ajuda-arquivos/';
export const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export const guiasVisiveis = (admin: boolean) => GUIAS.filter(g => admin || !g.admin);
export const telasVisiveis = (admin: boolean) => ATLAS.filter(t => admin || !t.admin);
export const problemasVisiveis = (admin: boolean) => PROBLEMAS.filter(p => admin || !p.admin);
export const categoriasVisiveis = (admin: boolean) => CATEGORIAS.filter(c => admin || !c.admin);
export const guiasDaRota = (rota: string, admin: boolean) => guiasVisiveis(admin).filter(g => g.rota === rota);

export interface Achado { tipo: string; titulo: string; texto: string; link: string }
export function buscar(q: string, admin: boolean): Achado[] {
  const termos = semAcento(q).split(/\s+/).filter(t => t.length > 1);
  if (!termos.length) return [];
  const base: (Achado & { corpo: string })[] = [
    ...guiasVisiveis(admin).map(g => ({ tipo: 'Guia', titulo: g.t, texto: g.s, link: `/ajuda/guia/${g.id}`, corpo: [g.t, g.s, ...g.passos.flatMap(p => [p.t, p.d]), ...(g.dicas || [])].join(' ') })),
    ...telasVisiveis(admin).map(t => ({ tipo: 'Tela', titulo: t.t, texto: t.d, link: `/ajuda/atlas/${t.id}`, corpo: [t.t, t.d, ...t.pts.flatMap(p => [p.t, p.d])].join(' ') })),
    ...problemasVisiveis(admin).map((p, i) => ({ tipo: 'Problema', titulo: p.q, texto: p.r, link: `/ajuda/problemas#p${i}`, corpo: `${p.q} ${p.r}` })),
    ...DICIONARIO.map(([t, d]) => ({ tipo: 'Dicionário', titulo: t, texto: d, link: '/ajuda/dicionario', corpo: `${t} ${d}` })),
  ];
  return base
    .map(b => ({ b, n: termos.reduce((s, t) => s + (semAcento(b.titulo).includes(t) ? 5 : semAcento(b.corpo).includes(t) ? 1 : -100), 0) }))
    .filter(x => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 14).map(x => x.b);
}
