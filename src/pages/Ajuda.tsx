import { useEffect, useState } from 'react';
import { Link, Route, Routes, useLocation, useParams } from 'react-router-dom';
import {
  BarChart3, BookOpen, Calculator, CalendarClock, DollarSign, FileDown, Lightbulb, Map, Rocket, Search, ShieldCheck, ShoppingCart, Sparkles, TriangleAlert, type LucideIcon,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { DICIONARIO, JORNADA } from '@/ajuda/conteudo';
import { ARQ, GERADO, buscar, categoriasVisiveis, guiasVisiveis, problemasVisiveis, semAcento } from '@/ajuda/util';
import { Figura, Voltar } from './ajuda/pecas';
import { Atlas, TelaDoAtlas } from './ajuda/Atlas';

const ICONES: Record<string, LucideIcon> = { BarChart3, BookOpen, Calculator, CalendarClock, DollarSign, Rocket, ShieldCheck, ShoppingCart };
const dataBR = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

function Inicio() {
  const { isAdmin } = useAuth();
  const [q, setQ] = useState('');
  const achados = buscar(q, isAdmin);
  const guias = guiasVisiveis(isAdmin);
  const atalhos = [
    { t: 'Atlas do sistema', d: 'O mapa de todas as telas', l: '/ajuda/atlas', i: Map },
    { t: 'Problemas comuns', d: 'Respostas rápidas', l: '/ajuda/problemas', i: TriangleAlert },
    { t: 'Dicionário', d: 'CMV, DNA, PV e outros termos', l: '/ajuda/dicionario', i: BookOpen },
    { t: 'Novidades', d: 'O que mudou no sistema', l: '/ajuda/novidades', i: Sparkles },
  ];
  return (
    <div className="space-y-8">
      <div className="rounded-xl border bg-card p-6 space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Central de Ajuda</h1>
          <p className="text-muted-foreground">Passo a passo com imagens de tudo o que o sistema faz.</p>
        </div>
        <div className="relative max-w-2xl">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input value={q} onChange={e => setQ(e.target.value)} placeholder="O que você quer fazer? Ex.: preço no iFood" className="pl-9" />
        </div>
        {q.trim().length > 1 && (
          <div className="space-y-2 max-w-2xl">
            {achados.map(a => (
              <Link key={a.tipo + a.titulo} to={a.link} className="flex items-start gap-3 rounded-lg border p-3 hover:border-primary">
                <Badge variant="secondary" className="shrink-0">{a.tipo}</Badge>
                <span><span className="block text-sm font-semibold">{a.titulo}</span><span className="block text-xs text-muted-foreground line-clamp-2">{a.texto}</span></span>
              </Link>
            ))}
            {achados.length === 0 && <p className="text-sm text-muted-foreground">Nada encontrado. Tente outra palavra.</p>}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><a href={`${ARQ}manual.pdf`} target="_blank" rel="noreferrer"><FileDown className="h-4 w-4 mr-1" /> Manual em PDF</a></Button>
          {isAdmin && <Button asChild variant="outline"><a href={`${ARQ}manual-admin.pdf`} target="_blank" rel="noreferrer"><FileDown className="h-4 w-4 mr-1" /> Manual do administrador</a></Button>}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {atalhos.map(a => (
          <Link key={a.l} to={a.l} className="rounded-lg border bg-card p-4 flex gap-3 items-center hover:border-primary">
            <a.i className="h-5 w-5 text-primary shrink-0" />
            <span><span className="block text-sm font-semibold">{a.t}</span><span className="block text-xs text-muted-foreground">{a.d}</span></span>
          </Link>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Começando do zero? Siga esta ordem</h2>
        <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {JORNADA.map((j, i) => (
            <li key={j.guia}>
              <Link to={`/ajuda/guia/${j.guia}`} className="block h-full rounded-lg border bg-card p-4 hover:border-primary">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold mb-2">{i + 1}</span>
                <span className="block text-sm font-semibold">{j.t}</span>
                <span className="block text-xs text-muted-foreground">{j.d}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      {categoriasVisiveis(isAdmin).map(c => {
        const Icone = ICONES[c.icone] ?? BookOpen;
        return (
          <section key={c.id} className="space-y-3">
            <div className="flex items-center gap-2">
              <Icone className="h-5 w-5 text-primary" />
              <div><h2 className="text-lg font-semibold leading-tight">{c.t}</h2><p className="text-xs text-muted-foreground">{c.d}</p></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {guias.filter(g => g.cat === c.id).map(g => (
                <Link key={g.id} to={`/ajuda/guia/${g.id}`} className="rounded-lg border bg-card p-4 hover:border-primary">
                  <span className="block text-sm font-semibold">{g.t}</span>
                  <span className="block text-xs text-muted-foreground">{g.s}</span>
                </Link>
              ))}
            </div>
          </section>
        );
      })}
      <p className="text-xs text-muted-foreground">Imagens com dados de exemplo. Atualizado em {dataBR(GERADO.gerado)}.</p>
    </div>
  );
}

function PaginaGuia() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const guias = guiasVisiveis(isAdmin);
  const i = guias.findIndex(g => g.id === id);
  const g = guias[i];
  useEffect(() => { document.querySelector('main')?.scrollTo(0, 0); window.scrollTo(0, 0); }, [id]);
  if (!g) return <div className="space-y-4"><Voltar /><p>Guia não encontrado.</p></div>;
  const ant = guias[i - 1], prox = guias[i + 1];
  return (
    <article className="space-y-6 max-w-4xl">
      <Voltar />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-2xl font-bold">{g.t}</h1><p className="text-muted-foreground">{g.s}</p></div>
        {g.rota !== '/login' && <Button asChild><Link to={g.rota}>Abrir esta tela</Link></Button>}
      </div>
      <ol className="space-y-8">
        {g.passos.map((p, n) => {
          const foto = GERADO.passos[`${g.id}-${n}`];
          return (
            <li key={p.t} className="space-y-3">
              <div className="flex gap-3">
                <span className="h-7 w-7 shrink-0 rounded-full bg-primary text-primary-foreground text-sm font-bold flex items-center justify-center">{n + 1}</span>
                <div><h2 className="font-semibold">{p.t}</h2><p className="text-sm text-muted-foreground">{p.d}</p></div>
              </div>
              {foto && <div className="sm:pl-10"><Figura foto={foto} alt={`${g.t}: ${p.t}`} /></div>}
            </li>
          );
        })}
      </ol>
      {!!g.dicas?.length && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="pt-5 space-y-2">
            {g.dicas.map(d => <p key={d} className="flex gap-2 text-sm text-amber-950"><Lightbulb className="h-4 w-4 shrink-0 mt-0.5" /> {d}</p>)}
          </CardContent>
        </Card>
      )}
      <nav className="flex flex-wrap justify-between gap-3 border-t pt-4 text-sm">
        {ant ? <Link to={`/ajuda/guia/${ant.id}`} className="hover:underline">← {ant.t}</Link> : <span />}
        {prox && <Link to={`/ajuda/guia/${prox.id}`} className="hover:underline">{prox.t} →</Link>}
      </nav>
    </article>
  );
}

function Problemas() {
  const { isAdmin } = useAuth();
  const { hash } = useLocation();
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'center' }); }, [hash]);
  return (
    <div className="space-y-5 max-w-3xl">
      <Voltar />
      <h1 className="text-2xl font-bold">Problemas comuns</h1>
      {problemasVisiveis(isAdmin).map((p, i) => (
        <div key={p.q} id={`p${i}`} className={`rounded-lg border bg-card p-4 space-y-1 ${hash === `#p${i}` ? 'border-primary' : ''}`}>
          <h2 className="font-semibold text-sm">{p.q}</h2>
          <p className="text-sm text-muted-foreground">{p.r}</p>
          {p.guia && <Link to={`/ajuda/guia/${p.guia}`} className="text-sm text-primary hover:underline">Ver o passo a passo</Link>}
        </div>
      ))}
    </div>
  );
}

function Dicionario() {
  const [q, setQ] = useState('');
  const lista = DICIONARIO.filter(([t, d]) => semAcento(`${t} ${d}`).includes(semAcento(q)));
  return (
    <div className="space-y-5 max-w-3xl">
      <Voltar />
      <h1 className="text-2xl font-bold">Dicionário</h1>
      <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar termo…" className="max-w-sm" />
      <dl className="divide-y rounded-lg border bg-card">
        {lista.map(([t, d]) => <div key={t} className="p-4"><dt className="font-semibold text-sm">{t}</dt><dd className="text-sm text-muted-foreground">{d}</dd></div>)}
        {lista.length === 0 && <p className="p-4 text-sm text-muted-foreground">Nenhum termo encontrado.</p>}
      </dl>
    </div>
  );
}

function Novidades() {
  return (
    <div className="space-y-5 max-w-3xl">
      <Voltar />
      <div><h1 className="text-2xl font-bold">Novidades</h1><p className="text-muted-foreground">O que mudou nas telas, registrado sozinho a cada publicação.</p></div>
      <ul className="divide-y rounded-lg border bg-card">
        {GERADO.novidades.map(([d, t], i) => <li key={i} className="p-4 flex gap-4 text-sm"><span className="text-muted-foreground shrink-0">{dataBR(d)}</span><span>{t}</span></li>)}
      </ul>
    </div>
  );
}

export default function Ajuda() {
  return (
    <Routes>
      <Route index element={<Inicio />} />
      <Route path="guia/:id" element={<PaginaGuia />} />
      <Route path="atlas" element={<Atlas />} />
      <Route path="atlas/:id" element={<TelaDoAtlas />} />
      <Route path="problemas" element={<Problemas />} />
      <Route path="dicionario" element={<Dicionario />} />
      <Route path="novidades" element={<Novidades />} />
      <Route path="*" element={<Inicio />} />
    </Routes>
  );
}
