import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ExternalLink } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { AUTOMACOES, GRUPOS_ATLAS, type TelaAtlas } from '@/ajuda/conteudo';
import { ARQ, GERADO, telasVisiveis } from '@/ajuda/util';
import { Voltar } from './pecas';

const L = 158, A = 46, VX = 214, VY = 62;

/** De onde vem o dado de cada tela: colunas da esquerda alimentam as da direita. */
function Mapa({ telas }: { telas: TelaAtlas[] }) {
  const navigate = useNavigate();
  const [foco, setFoco] = useState<string | null>(null);
  const { nos, setas, larg, alt } = useMemo(() => {
    const por = new Map(telas.map(t => [t.id, t]));
    const nivel = (id: string): number => Math.max(0, ...(por.get(id)?.recebe || []).filter(r => por.has(r)).map(r => nivel(r) + 1));
    const ligadas = telas.filter(t => t.recebe?.length || telas.some(o => o.recebe?.includes(t.id)));
    const colunas: TelaAtlas[][] = [];
    for (const t of ligadas) (colunas[nivel(t.id)] ||= []).push(t);
    const maior = Math.max(...colunas.map(c => c.length));
    const nos = new Map<string, { t: TelaAtlas; x: number; y: number }>();
    colunas.forEach((c, x) => c.forEach((t, y) => nos.set(t.id, { t, x: 8 + x * VX, y: 8 + (y + (maior - c.length) / 2) * VY })));
    const setas = ligadas.flatMap(t => (t.recebe || []).filter(r => nos.has(r)).map(r => ({ de: r, para: t.id })));
    return { nos, setas, larg: 16 + (colunas.length - 1) * VX + L, alt: 16 + (maior - 1) * VY + A };
  }, [telas]);
  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${larg} ${alt}`} style={{ minWidth: 760 }} className="w-full" role="group" aria-label="Mapa de dados entre as telas">
        {setas.map(({ de, para }) => {
          const a = nos.get(de)!, b = nos.get(para)!;
          const x1 = a.x + L, y1 = a.y + A / 2, x2 = b.x, y2 = b.y + A / 2, m = (x1 + x2) / 2;
          const on = foco === de || foco === para;
          return <path key={`${de}-${para}`} d={`M${x1},${y1} C${m},${y1} ${m},${y2} ${x2},${y2}`} fill="none" stroke={on ? 'hsl(var(--primary))' : 'hsl(var(--border))'} strokeWidth={on ? 2.5 : 1.5} opacity={foco && !on ? 0.35 : 1} />;
        })}
        {[...nos.values()].map(({ t, x, y }) => (
          <g key={t.id} role="link" tabIndex={0} className="cursor-pointer" onMouseEnter={() => setFoco(t.id)} onMouseLeave={() => setFoco(null)} onFocus={() => setFoco(t.id)} onBlur={() => setFoco(null)}
            onClick={() => navigate(`/ajuda/atlas/${t.id}`)} onKeyDown={e => e.key === 'Enter' && navigate(`/ajuda/atlas/${t.id}`)}>
            <rect x={x} y={y} width={L} height={A} rx={8} fill="hsl(var(--card))" stroke={foco === t.id ? 'hsl(var(--primary))' : 'hsl(var(--border))'} strokeWidth={1.5} />
            <text x={x + L / 2} y={y + A / 2 + 4} textAnchor="middle" fontSize={t.t.length > 20 ? 10.5 : 12.5} fontWeight={600} fill="hsl(var(--foreground))">{t.t}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function Atlas() {
  const { isAdmin } = useAuth();
  const telas = useMemo(() => telasVisiveis(isAdmin), [isAdmin]);
  return (
    <div className="space-y-6">
      <Voltar />
      <div>
        <h1 className="text-2xl font-bold">Atlas do sistema</h1>
        <p className="text-muted-foreground">Todas as telas, o que cada uma faz e como os dados passam de uma para outra.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Mapa dos dados</CardTitle>
          <CardDescription>As telas da esquerda alimentam as da direita. Passe o mouse para ver as ligações e clique para abrir.</CardDescription>
        </CardHeader>
        <CardContent><Mapa telas={telas} /></CardContent>
      </Card>
      {GRUPOS_ATLAS.map(g => {
        const l = telas.filter(t => t.grupo === g);
        return l.length > 0 && (
          <section key={g} className="space-y-3">
            <h2 className="text-lg font-semibold">{g}</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {l.map(t => (
                <Link key={t.id} to={`/ajuda/atlas/${t.id}`} className="rounded-lg border bg-card overflow-hidden hover:border-primary">
                  {GERADO.atlas[t.id] && <img src={ARQ + GERADO.atlas[t.id].src} alt={`Tela ${t.t}`} loading="lazy" className="h-40 w-full object-cover object-left-top border-b" />}
                  <div className="p-3">
                    <p className="font-semibold text-sm">{t.t}</p>
                    <p className="text-xs text-muted-foreground">{t.d}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        );
      })}
      <Card>
        <CardHeader><CardTitle className="text-base">O que o sistema faz sozinho</CardTitle></CardHeader>
        <CardContent>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {AUTOMACOES.map(([t, d]) => <div key={t}><dt className="text-sm font-semibold">{t}</dt><dd className="text-sm text-muted-foreground">{d}</dd></div>)}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}

export function TelaDoAtlas() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const telas = telasVisiveis(isAdmin);
  const tela = telas.find(t => t.id === id);
  const [foco, setFoco] = useState<number | null>(null);
  if (!tela) return <div className="space-y-4"><Voltar para="/ajuda/atlas" texto="Atlas" /><p>Tela não encontrada.</p></div>;
  const foto = GERADO.atlas[tela.id];
  const alimenta = telas.filter(t => t.recebe?.includes(tela.id));
  const recebe = telas.filter(t => tela.recebe?.includes(t.id));
  return (
    <div className="space-y-5">
      <Voltar para="/ajuda/atlas" texto="Atlas" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{tela.t}</h1>
          <p className="text-muted-foreground">{tela.d}</p>
        </div>
        {tela.rota !== '/login' && <Button asChild><Link to={tela.rota}><ExternalLink className="h-4 w-4 mr-1" /> Abrir a tela</Link></Button>}
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {recebe.length > 0 && <p>Recebe dados de: {recebe.map(t => <Link key={t.id} to={`/ajuda/atlas/${t.id}`}><Badge variant="secondary" className="ml-1">{t.t}</Badge></Link>)}</p>}
        {alimenta.length > 0 && <p>Alimenta: {alimenta.map(t => <Link key={t.id} to={`/ajuda/atlas/${t.id}`}><Badge variant="outline" className="ml-1">{t.t}</Badge></Link>)}</p>}
      </div>
      <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
        {foto && (
          <div className="relative rounded-lg border overflow-hidden self-start">
            <img src={ARQ + foto.src} width={foto.w} height={foto.h} alt={`Tela ${tela.t}`} className="block w-full h-auto" />
            {foto.pts.map(p => (
              <button key={p.i} type="button" aria-label={tela.pts[p.i].t} onMouseEnter={() => setFoco(p.i)} onMouseLeave={() => setFoco(null)} onClick={() => setFoco(p.i)}
                className={`absolute rounded border-2 ${foco === p.i ? 'border-primary bg-primary/20' : 'border-primary/70'}`} style={{ left: `${p.x}%`, top: `${p.y}%`, width: `${p.w}%`, height: `${p.h}%` }}>
                <span className="absolute -top-2.5 -left-2.5 h-5 w-5 rounded-full bg-primary text-primary-foreground text-[11px] font-bold flex items-center justify-center">{p.i + 1}</span>
              </button>
            ))}
          </div>
        )}
        <ol className="space-y-2">
          {tela.pts.map((p, i) => (
            <li key={p.t} onMouseEnter={() => setFoco(i)} onMouseLeave={() => setFoco(null)} className={`rounded-lg border p-3 text-sm ${foco === i ? 'border-primary bg-primary/5' : ''}`}>
              <span className="font-semibold">{i + 1}. {p.t}</span>
              <span className="block text-muted-foreground">{p.d}</span>
              {p.guia && <Link to={`/ajuda/guia/${p.guia}`} className="text-primary hover:underline">Ver o guia</Link>}
            </li>
          ))}
          {!!foto?.auto.length && <li className="text-xs text-muted-foreground px-1">Também nesta tela: {foto.auto.map(a => a.t).join(' · ')}</li>}
        </ol>
      </div>
    </div>
  );
}
