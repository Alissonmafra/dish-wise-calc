import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { useAuth } from '@/contexts/AuthContext';
import { useDraftState } from '@/hooks/useDraftState';
import { compareNames } from '@/lib/alphabetical';
import { formatBRL, parseBRL } from '@/lib/formatters';
import {
  CATEGORIAS_ENTRADA, CATEGORIAS_SAIDA, MESES_CURTOS, fmtData, hojeISO, nomeDoMes, somarMeses, ultimoDiaDoMes,
} from '@/lib/financeiro';
import MonthNavigator from '@/components/MonthNavigator';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  ArrowDownCircle, ArrowUpCircle, Scale, Percent, Pencil, Trash2, CopyPlus, Loader2, TrendingUp, TrendingDown, RefreshCw, AlertTriangle,
} from 'lucide-react';
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, Legend, PieChart, Pie, Cell } from 'recharts';
import { toast } from 'sonner';
import ExportExcelButton from '@/components/ExportExcelButton';
import type { ExportSheet } from '@/lib/exportExcel';

type Lancamento = Tables<'lancamentos'>;
type SaiposStatus = Tables<'saipos_integracao'>;
type CardapioWebStatus = Tables<'cardapioweb_integracao'>;

// Origens reescritas pela sincronização: na tela só se troca a categoria das saídas
const SINCRONIZADO: Record<string, string> = { saipos: 'Saipos', cardapioweb: 'Cardápio Web' };
type Tipo = 'entrada' | 'saida';

const formVazio = { id: '', tipo: 'saida' as Tipo, data: '', categoria: 'Insumos', descricao: '', valor: '', observacao: '', origem: 'manual' };

const soma = (l: Lancamento[]) => l.reduce((s, x) => s + x.valor, 0);

function Variacao({ atual, anterior, inverter = false }: { atual: number; anterior: number; inverter?: boolean }) {
  if (!anterior) return <span className="text-xs text-muted-foreground">—</span>;
  const pct = ((atual - anterior) / anterior) * 100;
  const subiu = pct >= 0;
  const bom = inverter ? !subiu : subiu;
  const Icone = subiu ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-1 text-xs ${bom ? 'text-green-600' : 'text-destructive'}`}>
      <Icone className="h-3 w-3" /> {subiu ? '+' : ''}{pct.toFixed(1)}%
    </span>
  );
}

export default function ControleVendas() {
  const { contaId } = useAuth();
  const userId = contaId;

  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [loading, setLoading] = useState(true);
  const [mes, setMes] = useState(() => hojeISO().slice(0, 7));
  const [filtroTipo, setFiltroTipo] = useState<'todos' | Tipo>('todos');
  const [filtroCategoria, setFiltroCategoria] = useState('todas');
  const [busca, setBusca] = useState('');

  const [form, setForm, clearForm, hasDraft] = useDraftState('controle-vendas-form', formVazio);
  const [showForm, setShowForm] = useState(hasDraft);
  const [saving, setSaving] = useState(false);
  const [excluir, setExcluir] = useState<Lancamento | null>(null);
  const [saipos, setSaipos] = useState<SaiposStatus | null>(null);
  const [cardapioWeb, setCardapioWeb] = useState<CardapioWebStatus | null>(null);

  useEffect(() => { if (userId) load(); }, [userId]);
  useEffect(() => {
    if (!userId) return;
    supabase.from('saipos_integracao')
      .select('user_id, ativo, sincronizar_desde, ultima_sync, ultima_tentativa, ultimo_erro')
      .eq('user_id', userId).maybeSingle()
      .then(({ data }) => setSaipos(data));
    supabase.from('cardapioweb_integracao')
      .select('user_id, ativo, sincronizar_desde, saidas_desde, ultima_sync, ultima_tentativa, ultimo_erro')
      .eq('user_id', userId).maybeSingle()
      .then(({ data }) => setCardapioWeb(data));
  }, [userId]);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase.from('lancamentos').select('*').eq('user_id', userId!).order('data');
    if (error) toast.error('Erro ao carregar lançamentos');
    else setLancamentos((data || []).map(l => ({ ...l, valor: Number(l.valor) })));
    setLoading(false);
  }

  // ---------- Indicadores ----------
  const mesAnterior = somarMeses(`${mes}-01`, -1).slice(0, 7);
  const ano = Number(mes.slice(0, 4));
  const doMes = useMemo(() => lancamentos.filter(l => l.data.startsWith(mes)), [lancamentos, mes]);
  const doAnterior = useMemo(() => lancamentos.filter(l => l.data.startsWith(mesAnterior)), [lancamentos, mesAnterior]);

  const resumo = (l: Lancamento[]) => {
    const entradas = soma(l.filter(x => x.tipo === 'entrada'));
    const saidas = soma(l.filter(x => x.tipo === 'saida'));
    return { entradas, saidas, resultado: entradas - saidas, margem: entradas > 0 ? ((entradas - saidas) / entradas) * 100 : null };
  };
  const atual = useMemo(() => resumo(doMes), [doMes]);
  const anterior = useMemo(() => resumo(doAnterior), [doAnterior]);

  // Comparativo mensal por categoria (como o bloco "Comparativo Mensal" da planilha).
  const comparativo = useMemo(() => {
    const porCat = (l: Lancamento[]) => {
      const m: Record<string, number> = {};
      for (const x of l) if (x.tipo === 'saida') m[x.categoria] = (m[x.categoria] || 0) + x.valor;
      return m;
    };
    const a = porCat(doMes), b = porCat(doAnterior);
    const cats = Array.from(new Set([...CATEGORIAS_SAIDA, ...Object.keys(a)])).filter(c => a[c] || b[c]);
    return cats.map(categoria => ({
      categoria, valor: a[categoria] || 0, anterior: b[categoria] || 0,
      pctVendas: atual.entradas > 0 ? ((a[categoria] || 0) / atual.entradas) * 100 : null,
    }));
  }, [doMes, doAnterior, atual.entradas]);

  // Rosca "Comparativo Mensal" da planilha: custos × vendas do mês
  const rosca = [
    { nome: 'Custos', valor: atual.saidas, cor: '#ef4444' },
    { nome: 'Vendas', valor: atual.entradas, cor: '#16a34a' },
  ];

  const porMes = useMemo(() => MESES_CURTOS.map((nome, i) => {
    const l = lancamentos.filter(x => x.data.startsWith(`${ano}-${String(i + 1).padStart(2, '0')}`));
    const r = resumo(l);
    return { mes: nome, Entradas: r.entradas, Saídas: r.saidas, Resultado: r.resultado, vazio: l.length === 0 };
  }), [lancamentos, ano]);

  const totalAno = useMemo(() => porMes.reduce(
    (t, m) => ({ e: t.e + m.Entradas, s: t.s + m.Saídas }), { e: 0, s: 0 }), [porMes]);

  // ---------- Lista ----------
  const categoriasFiltro = filtroTipo === 'entrada' ? CATEGORIAS_ENTRADA
    : filtroTipo === 'saida' ? CATEGORIAS_SAIDA : [...CATEGORIAS_ENTRADA, ...CATEGORIAS_SAIDA];

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return doMes
      .filter(l => filtroTipo === 'todos' || l.tipo === filtroTipo)
      .filter(l => filtroCategoria === 'todas' || l.categoria === filtroCategoria)
      .filter(l => !q || `${l.descricao} ${l.observacao} ${l.categoria}`.toLowerCase().includes(q))
      .sort((a, b) => b.data.localeCompare(a.data) || compareNames(a.categoria, b.categoria) || compareNames(a.descricao, b.descricao));
  }, [doMes, filtroTipo, filtroCategoria, busca]);

  const descricoesConhecidas = useMemo(
    () => Array.from(new Set(lancamentos.map(l => l.descricao.trim()).filter(Boolean))).sort(compareNames), [lancamentos]);

  // ---------- Ações ----------
  function novo(tipo: Tipo) {
    // Data padrão: hoje se estiver vendo o mês atual, senão o último dia do mês exibido.
    setForm({
      ...formVazio, tipo,
      categoria: tipo === 'entrada' ? 'Vendas' : 'Insumos',
      data: mes === hojeISO().slice(0, 7) ? hojeISO() : ultimoDiaDoMes(mes),
    });
    setShowForm(true);
  }

  function editar(l: Lancamento) {
    setForm({
      id: l.id, tipo: l.tipo as Tipo, data: l.data, categoria: l.categoria, descricao: l.descricao,
      valor: String(l.valor).replace('.', ','), observacao: l.observacao, origem: l.origem,
    });
    setShowForm(true);
  }

  // Mesmo lançamento no mês seguinte (dá para ajustar antes de salvar).
  function duplicar(l: Lancamento) {
    setForm({
      id: '', tipo: l.tipo as Tipo, data: somarMeses(l.data, 1), categoria: l.categoria, descricao: l.descricao,
      valor: String(l.valor).replace('.', ','), observacao: '', origem: 'manual',
    });
    setShowForm(true);
  }

  const soCategoria = form.origem in SINCRONIZADO;

  async function salvar() {
    // Lançamento sincronizado: só a categoria é daqui; o resto a sincronização reescreve
    if (soCategoria) {
      setSaving(true);
      const { data, error } = await supabase.from('lancamentos').update({ categoria: form.categoria }).eq('id', form.id).select();
      setSaving(false);
      if (error || !data?.length) { toast.error('Erro ao salvar'); return; }
      toast.success('Categoria atualizada');
      clearForm();
      setShowForm(false);
      load();
      return;
    }
    const valor = parseBRL(form.valor);
    if (!form.data) { toast.error('Informe a data'); return; }
    if (!(valor > 0)) { toast.error('Informe o valor'); return; }
    if (form.tipo === 'saida' && !form.descricao.trim()) { toast.error('Informe a descrição do gasto'); return; }
    const dados = {
      tipo: form.tipo, data: form.data, categoria: form.categoria, descricao: form.descricao.trim(),
      valor, observacao: form.observacao.trim(),
    };
    setSaving(true);
    try {
      const { data, error } = form.id
        ? await supabase.from('lancamentos').update(dados).eq('id', form.id).select()
        : await supabase.from('lancamentos').insert({ ...dados, user_id: userId! }).select();
      if (error) throw error;
      if (!data?.length) throw new Error('Sem permissão para salvar');
      toast.success(form.id ? 'Lançamento atualizado' : form.tipo === 'entrada' ? 'Entrada lançada' : 'Saída lançada');
      clearForm();
      setShowForm(false);
      load();
    } catch (err: any) {
      toast.error(err.message || 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  }

  async function confirmarExclusao() {
    if (!excluir) return;
    const { data, error } = await supabase.from('lancamentos').delete().eq('id', excluir.id).select();
    if (error || !data?.length) toast.error('Erro ao excluir');
    else {
      setLancamentos(prev => prev.filter(x => x.id !== excluir.id));
      toast.success('Lançamento excluído');
    }
    setExcluir(null);
  }

  const getSheets = (): ExportSheet[] => [
    {
      name: `Lançamentos ${mes}`,
      columns: [
        { header: 'Data', key: 'data' }, { header: 'Tipo', key: 'tipo' }, { header: 'Categoria', key: 'categoria' },
        { header: 'Descrição', key: 'descricao' }, { header: 'Valor', key: 'valor', type: 'currency' },
        { header: 'Observação', key: 'observacao' },
      ],
      rows: lista.map(l => ({ ...l, data: fmtData(l.data), tipo: l.tipo === 'entrada' ? 'Entrada' : 'Saída' })),
    },
    {
      name: 'Comparativo Mensal',
      columns: [
        { header: 'Descrição', key: 'categoria' }, { header: 'Valor', key: 'valor', type: 'currency' },
        { header: 'Mês anterior', key: 'anterior', type: 'currency' },
      ],
      rows: [
        ...comparativo,
        { categoria: 'Custo Total', valor: atual.saidas, anterior: anterior.saidas },
        { categoria: 'Total Vendido no Mês', valor: atual.entradas, anterior: anterior.entradas },
        { categoria: 'Lucro/Prejuízo', valor: atual.resultado, anterior: anterior.resultado },
      ],
    },
    {
      name: `Resumo ${ano}`,
      columns: [
        { header: 'Mês', key: 'mes' }, { header: 'Entradas', key: 'Entradas', type: 'currency' },
        { header: 'Saídas', key: 'Saídas', type: 'currency' }, { header: 'Resultado', key: 'Resultado', type: 'currency' },
      ],
      rows: porMes,
    },
  ];

  const lucro = atual.resultado >= 0;
  const cards = [
    { title: 'Vendas do mês', value: formatBRL(atual.entradas), icon: ArrowUpCircle, color: 'text-green-600',
      extra: <Variacao atual={atual.entradas} anterior={anterior.entradas} /> },
    { title: 'Saídas do mês', value: formatBRL(atual.saidas), icon: ArrowDownCircle, color: 'text-destructive',
      extra: <Variacao atual={atual.saidas} anterior={anterior.saidas} inverter /> },
    { title: lucro ? 'Lucro do mês' : 'Prejuízo do mês', value: formatBRL(atual.resultado), icon: Scale,
      color: lucro ? 'text-green-600' : 'text-destructive', valueClass: lucro ? 'text-green-600' : 'text-destructive',
      extra: <Variacao atual={atual.resultado} anterior={anterior.resultado} /> },
    { title: 'Margem sobre vendas', value: atual.margem === null ? '—' : `${atual.margem.toFixed(1)}%`, icon: Percent,
      color: 'text-primary',
      extra: <span className="text-xs text-muted-foreground">Custo = {atual.entradas > 0 ? `${((atual.saidas / atual.entradas) * 100).toFixed(1)}%` : '—'} das vendas</span> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Controle de Vendas</h1>
          <p className="text-sm text-muted-foreground">Entradas e saídas do mês, com o comparativo por categoria e o lucro ou prejuízo.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthNavigator value={mes} onChange={setMes} />
          <ExportExcelButton fileName={`controle-de-vendas-${mes}`} getSheets={getSheets} />
          <Button variant="outline" className="border-green-600 text-green-700 hover:bg-green-50" onClick={() => novo('entrada')}>
            <ArrowUpCircle className="h-4 w-4 mr-1" /> Nova entrada
          </Button>
          <Button onClick={() => novo('saida')}><ArrowDownCircle className="h-4 w-4 mr-1" /> Nova saída</Button>
        </div>
      </div>

      {([['Saipos', saipos], ['Cardápio Web', cardapioWeb]] as const).map(([nome, s]) => s?.ativo && (
        <div key={nome} className={`flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-sm ${s.ultimo_erro ? 'border-destructive/50 text-destructive' : 'text-muted-foreground'}`}>
          {s.ultimo_erro ? <AlertTriangle className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}
          <span>
            Vendas{nome === 'Cardápio Web' && cardapioWeb?.saidas_desde && <> e taxas de entregador</>} importadas automaticamente {nome === 'Saipos' ? 'da' : 'do'} <strong>{nome}</strong> a partir de {fmtData(s.sincronizar_desde)}
            {s.ultima_sync && <> · atualizado em {new Date(s.ultima_sync).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</>}
            {s.ultimo_erro && <> · última tentativa falhou: {s.ultimo_erro}</>}
          </span>
        </div>
      ))}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(k => (
          <Card key={k.title}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{k.title}</CardTitle>
              <k.icon className={`h-4 w-4 ${k.color}`} />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${k.valueClass || ''}`}>{k.value}</div>
              <div className="mt-1">{k.extra}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">{ano}: entradas × saídas</CardTitle>
            <CardDescription>
              No ano: vendas {formatBRL(totalAno.e)} · saídas {formatBRL(totalAno.s)} · resultado{' '}
              <span className={totalAno.e - totalAno.s >= 0 ? 'text-green-600' : 'text-destructive'}>{formatBRL(totalAno.e - totalAno.s)}</span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={porMes}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="mes" fontSize={12} />
                <YAxis fontSize={11} tickFormatter={v => Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v)} />
                <Tooltip formatter={(v: number) => formatBRL(v)} />
                <Legend />
                <Bar dataKey="Entradas" fill="#16a34a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Saídas" fill="#ef4444" radius={[4, 4, 0, 0]} />
                <Line dataKey="Resultado" stroke="#2563eb" strokeWidth={2} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Custos × Vendas — {nomeDoMes(mes)}</CardTitle>
            <CardDescription>
              Resultado{' '}
              <span className={atual.resultado >= 0 ? 'text-green-600' : 'text-destructive'}>{formatBRL(atual.resultado)}</span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            {atual.entradas + atual.saidas === 0 ? (
              <p className="h-[280px] flex items-center justify-center text-sm text-muted-foreground">Sem lançamentos neste mês.</p>
            ) : (
              <div className="relative">
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie data={rosca} dataKey="valor" nameKey="nome" innerRadius="58%" outerRadius="85%" paddingAngle={1}
                      cy="45%" isAnimationActive={false}>
                      {rosca.map(f => <Cell key={f.nome} fill={f.cor} />)}
                    </Pie>
                    <Tooltip formatter={(v: number) => formatBRL(v)} />
                    {/* Valores na legenda (e não fora da rosca) para não cortarem em tela estreita */}
                    <Legend verticalAlign="bottom" formatter={(nome: string) => {
                      const f = rosca.find(x => x.nome === nome);
                      return <span className="text-sm text-foreground">{nome}: <strong>{formatBRL(f?.valor ?? 0)}</strong></span>;
                    }} />
                  </PieChart>
                </ResponsiveContainer>
                {atual.entradas > 0 && (
                  <div className="pointer-events-none absolute inset-x-0 top-[45%] -translate-y-1/2 text-center">
                    <div className="text-xl font-bold">{((atual.saidas / atual.entradas) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</div>
                    <div className="text-xs text-muted-foreground">custos / vendas</div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Comparativo mensal — {nomeDoMes(mes)}</CardTitle>
          <CardDescription>Saídas por categoria, % sobre as vendas e variação sobre {nomeDoMes(mesAnterior)}</CardDescription>
        </CardHeader>
        <CardContent className="px-2 sm:px-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Descrição</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead className="text-right">% vendas</TableHead>
                <TableHead className="text-right">vs. anterior</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {comparativo.length === 0 ? (
                <TableRow><TableCell colSpan={4} className="text-center text-sm text-muted-foreground py-6">Sem saídas neste mês.</TableCell></TableRow>
              ) : comparativo.map(c => (
                <TableRow key={c.categoria}>
                  <TableCell className="text-sm">{c.categoria}</TableCell>
                  <TableCell className="text-right text-sm whitespace-nowrap">{formatBRL(c.valor)}</TableCell>
                  <TableCell className="text-right text-sm text-muted-foreground">{c.pctVendas === null ? '—' : `${c.pctVendas.toFixed(1)}%`}</TableCell>
                  <TableCell className="text-right"><Variacao atual={c.valor} anterior={c.anterior} inverter /></TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell className="font-medium">Custo Total</TableCell>
                <TableCell className="text-right font-medium whitespace-nowrap">{formatBRL(atual.saidas)}</TableCell>
                <TableCell className="text-right text-muted-foreground">{atual.entradas > 0 ? `${((atual.saidas / atual.entradas) * 100).toFixed(1)}%` : '—'}</TableCell>
                <TableCell />
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Total Vendido</TableCell>
                <TableCell className="text-right font-medium whitespace-nowrap">{formatBRL(atual.entradas)}</TableCell>
                <TableCell colSpan={2} />
              </TableRow>
              <TableRow>
                <TableCell className="font-semibold">Lucro/Prejuízo</TableCell>
                <TableCell className={`text-right font-semibold whitespace-nowrap ${lucro ? 'text-green-600' : 'text-destructive'}`}>{formatBRL(atual.resultado)}</TableCell>
                <TableCell colSpan={2} />
              </TableRow>
            </TableFooter>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Lançamentos — {nomeDoMes(mes)}</CardTitle>
            <span className="text-xs text-muted-foreground">{lista.length} lançamento(s)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Input placeholder="Buscar…" value={busca} onChange={e => setBusca(e.target.value)} className="w-full sm:w-[200px]" />
            <Select value={filtroTipo} onValueChange={v => { setFiltroTipo(v as typeof filtroTipo); setFiltroCategoria('todas'); }}>
              <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Entradas e saídas</SelectItem>
                <SelectItem value="entrada">Só entradas</SelectItem>
                <SelectItem value="saida">Só saídas</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filtroCategoria} onValueChange={setFiltroCategoria}>
              <SelectTrigger className="w-[190px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas as categorias</SelectItem>
                {categoriasFiltro.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {loading ? (
            <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
          ) : lista.length === 0 ? (
            <p className="text-sm text-muted-foreground py-10 text-center">
              Nenhum lançamento neste mês. Use <strong>Nova entrada</strong> para as vendas e <strong>Nova saída</strong> para os gastos.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lista.map(l => (
                  <TableRow key={l.id}>
                    <TableCell className="whitespace-nowrap">{fmtData(l.data)}</TableCell>
                    <TableCell>
                      {l.tipo === 'entrada'
                        ? <Badge className="bg-green-600 hover:bg-green-600">Entrada</Badge>
                        : <Badge variant="outline" className="border-destructive text-destructive">Saída</Badge>}
                    </TableCell>
                    <TableCell className="text-sm">
                      {l.categoria}
                      {SINCRONIZADO[l.origem] && <Badge variant="secondary" className="ml-2">{SINCRONIZADO[l.origem]}</Badge>}
                      {l.origem === 'contas_pagar' && <Badge variant="secondary" className="ml-2">Contas a Pagar</Badge>}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">{l.descricao || '—'}</div>
                      {l.observacao && <div className="text-xs text-muted-foreground">{l.observacao}</div>}
                    </TableCell>
                    <TableCell className={`text-right font-medium whitespace-nowrap ${l.tipo === 'entrada' ? 'text-green-600' : 'text-destructive'}`}>
                      {l.tipo === 'entrada' ? '+ ' : '− '}{formatBRL(l.valor)}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      {l.origem === 'contas_pagar' ? (
                        // Espelho da conta: editar ou excluir a conta atualiza esta saída
                        <Link to="/contas-pagar" className="text-xs text-primary hover:underline" title="Edite ou exclua a conta no Contas a Pagar">
                          editar no Contas a Pagar
                        </Link>
                      ) : SINCRONIZADO[l.origem] ? (
                        // Valor, data e descrição vêm do sistema de vendas (a sincronização reescreve); a categoria é daqui
                        l.tipo === 'saida' ? (
                          <Button variant="ghost" size="icon" className="h-8 w-8" title="Trocar categoria" onClick={() => editar(l)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground" title={`Importado automaticamente; corrija no sistema de origem (${SINCRONIZADO[l.origem]})`}>automático</span>
                        )
                      ) : (<>
                      <Button variant="ghost" size="icon" className="h-8 w-8" title="Editar" onClick={() => editar(l)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8" title="Duplicar" onClick={() => duplicar(l)}>
                        <CopyPlus className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" title="Excluir" onClick={() => setExcluir(l)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      </>)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{form.id ? 'Editar lançamento' : form.tipo === 'entrada' ? 'Nova entrada' : 'Nova saída'}</DialogTitle>
          </DialogHeader>
          {soCategoria && (
            <p className="text-sm text-muted-foreground">Importado automaticamente ({SINCRONIZADO[form.origem]}): aqui só dá para trocar a categoria. Valor, data e descrição se corrigem no sistema de origem.</p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <ToggleGroup type="single" value={form.tipo} className="justify-start" disabled={soCategoria}
                onValueChange={v => v && setForm(p => ({ ...p, tipo: v as Tipo, categoria: v === 'entrada' ? 'Vendas' : 'Insumos' }))}>
                <ToggleGroupItem value="entrada" className="data-[state=on]:bg-green-600 data-[state=on]:text-white">
                  <ArrowUpCircle className="h-4 w-4 mr-1" /> Entrada
                </ToggleGroupItem>
                <ToggleGroupItem value="saida" className="data-[state=on]:bg-destructive data-[state=on]:text-white">
                  <ArrowDownCircle className="h-4 w-4 mr-1" /> Saída
                </ToggleGroupItem>
              </ToggleGroup>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lc-data">Data *</Label>
              <Input id="lc-data" type="date" disabled={soCategoria} value={form.data} onChange={e => setForm(p => ({ ...p, data: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lc-valor">Valor (R$) *</Label>
              <Input id="lc-valor" inputMode="decimal" disabled={soCategoria} placeholder="0,00" value={form.valor}
                onChange={e => setForm(p => ({ ...p, valor: e.target.value }))} />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Categoria</Label>
              <Select value={form.categoria} onValueChange={v => setForm(p => ({ ...p, categoria: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(form.tipo === 'entrada' ? CATEGORIAS_ENTRADA : CATEGORIAS_SAIDA).map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="lc-descricao">Descrição {form.tipo === 'saida' && '*'}</Label>
              <Input id="lc-descricao" list="lc-descricoes" disabled={soCategoria} value={form.descricao}
                placeholder={form.tipo === 'entrada' ? 'Ex.: Vendas do dia, iFood' : 'Ex.: Aluguel, Bebidas, Laranja'}
                onChange={e => setForm(p => ({ ...p, descricao: e.target.value }))} />
              <datalist id="lc-descricoes">{descricoesConhecidas.map(d => <option key={d} value={d} />)}</datalist>
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="lc-obs">Observação</Label>
              <Textarea id="lc-obs" rows={2} disabled={soCategoria} value={form.observacao} onChange={e => setForm(p => ({ ...p, observacao: e.target.value }))} />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => { clearForm(); setShowForm(false); }}>Cancelar</Button>
            <Button onClick={salvar} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!excluir} onOpenChange={o => !o && setExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir lançamento?</AlertDialogTitle>
            <AlertDialogDescription>
              {excluir && `${excluir.tipo === 'entrada' ? 'Entrada' : 'Saída'} de ${formatBRL(excluir.valor)} em ${fmtData(excluir.data)}${excluir.descricao ? ` — ${excluir.descricao}` : ''}.`} Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarExclusao} className="bg-destructive hover:bg-destructive/90">Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
