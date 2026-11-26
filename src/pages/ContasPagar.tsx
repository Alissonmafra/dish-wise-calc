import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { useAuth } from '@/contexts/AuthContext';
import { useDraftState } from '@/hooks/useDraftState';
import { compareNames } from '@/lib/alphabetical';
import { formatBRL, parseBRL } from '@/lib/formatters';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Plus, Pencil, Trash2, CheckCircle2, Undo2, Copy, AlertTriangle, CalendarClock, Wallet, CircleDollarSign,
  MessageCircle, Send, Loader2, QrCode, CopyPlus,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, Legend, LabelList } from 'recharts';
import { toast } from 'sonner';
import ExportExcelButton from '@/components/ExportExcelButton';
import type { ExportSheet } from '@/lib/exportExcel';
import MonthNavigator from '@/components/MonthNavigator';
import { CATEGORIAS_SAIDA, MESES, MESES_CURTOS, diasAte, fmtData, hojeISO, somarMeses } from '@/lib/financeiro';

type Conta = Tables<'contas_pagar'>;
type AlertaConfig = Tables<'contas_pagar_alerta_config'>;
type Envio = Tables<'contas_pagar_envios'>;
type WaStatus = { existe: boolean; conectado: boolean; numero: string | null };

const fmtTelefone = (n: string) => {
  const d = n.replace(/^55/, '');
  return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
    : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : n;
};
// Compara ignorando o 9 extra do celular (o WhatsApp às vezes registra sem ele).
const mesmoNumero = (a: string, b: string) => {
  const n = (x: string) => { const d = x.replace(/\D/g, '').replace(/^55/, ''); return d.slice(0, 2) + d.slice(-8); };
  return a.replace(/\D/g, '').length >= 10 && n(a) === n(b);
};

const CATEGORIAS = CATEGORIAS_SAIDA;
const FORMAS = ['Boleto', 'Pix', 'Transferência', 'Cartão', 'Dinheiro', 'Débito automático'];

type Status = 'paga' | 'vencida' | 'hoje' | 'aberta';
const statusDe = (c: Conta): Status => {
  if (c.pago_em) return 'paga';
  const d = diasAte(c.vencimento);
  return d < 0 ? 'vencida' : d === 0 ? 'hoje' : 'aberta';
};

function StatusBadge({ conta }: { conta: Conta }) {
  const s = statusDe(conta);
  if (s === 'paga') return <Badge className="bg-green-600 hover:bg-green-600">Paga {conta.pago_em && fmtData(conta.pago_em)}</Badge>;
  if (s === 'vencida') {
    const d = -diasAte(conta.vencimento);
    return <Badge variant="destructive">Vencida há {d} {d === 1 ? 'dia' : 'dias'}</Badge>;
  }
  if (s === 'hoje') return <Badge className="bg-orange-500 hover:bg-orange-500">Vence hoje</Badge>;
  const d = diasAte(conta.vencimento);
  return d <= 7
    ? <Badge className="bg-yellow-500 hover:bg-yellow-500 text-black">Em {d} {d === 1 ? 'dia' : 'dias'}</Badge>
    : <Badge variant="secondary">A vencer</Badge>;
}

const formVazio = {
  id: '', fornecedor: '', descricao: '', categoria: 'Insumos', valor: '', vencimento: '',
  forma_pagamento: 'Boleto', codigo_barras: '', observacao: '', repetir: '1',
};

export default function ContasPagar() {
  const { session, contaId } = useAuth();
  const userId = contaId;

  const [contas, setContas] = useState<Conta[]>([]);
  const [loading, setLoading] = useState(true);
  const [mes, setMes] = useState(() => hojeISO().slice(0, 7));
  const [filtroStatus, setFiltroStatus] = useState<'todas' | 'abertas' | 'vencidas' | 'pagas'>('todas');
  const [filtroCategoria, setFiltroCategoria] = useState('todas');
  const [busca, setBusca] = useState('');

  const [form, setForm, clearForm, hasDraft] = useDraftState('contas-pagar-form', formVazio);
  const [showForm, setShowForm] = useState(hasDraft);
  const [saving, setSaving] = useState(false);
  const [excluir, setExcluir] = useState<Conta | null>(null);

  const [config, setConfig] = useState<Omit<AlertaConfig, 'user_id' | 'atualizado_em'>>({
    telefone: '', ativo: false, dias_antes: 3, avisar_no_dia: true, avisar_vencidas: true,
  });
  const [savingConfig, setSavingConfig] = useState(false);
  const [testando, setTestando] = useState(false);
  const [envios, setEnvios] = useState<Envio[]>([]);

  const [wa, setWa] = useState<WaStatus | null>(null);
  const [waBusy, setWaBusy] = useState(false);
  const [qrcode, setQrcode] = useState<string | null>(null);
  const [confirmDesconectar, setConfirmDesconectar] = useState(false);

  useEffect(() => {
    if (!userId) return;
    loadContas();
    loadAlertas();
    setWa(null);
    alertasApi<WaStatus>('whatsapp/status').then(setWa).catch(() => setWa(null));
  }, [userId]);

  // Enquanto o QR Code está na tela: confere a conexão a cada 4 s e troca o QR a cada 40 s (ele expira).
  useEffect(() => {
    if (!qrcode) return;
    let ativo = true;
    const status = setInterval(async () => {
      try {
        const s = await alertasApi<WaStatus>('whatsapp/status');
        if (ativo && s.conectado) {
          setWa(s);
          setQrcode(null);
          toast.success('WhatsApp conectado! Os avisos vão sair por este número.');
        }
      } catch { /* tenta de novo no próximo ciclo */ }
    }, 4000);
    const renovar = setInterval(async () => {
      try {
        const r = await alertasApi<{ conectado: boolean; qrcode: string | null }>('whatsapp/conectar');
        if (ativo && r.qrcode) setQrcode(r.qrcode);
      } catch { /* mantém o QR atual */ }
    }, 40000);
    return () => { ativo = false; clearInterval(status); clearInterval(renovar); };
  }, [!!qrcode, userId]);

  async function alertasApi<T>(rota: string): Promise<T> {
    const r = await fetch(`/api/alertas/${rota}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify({ user_id: userId }),
    });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.error || 'Falha na comunicação');
    return body as T;
  }

  async function conectarWhatsApp() {
    setWaBusy(true);
    try {
      const r = await alertasApi<{ conectado: boolean; qrcode: string | null }>('whatsapp/conectar');
      if (r.conectado) {
        setWa(await alertasApi<WaStatus>('whatsapp/status'));
        toast.success('Este WhatsApp já está conectado.');
      } else if (r.qrcode) {
        setQrcode(r.qrcode);
      } else {
        toast.error('O QR Code não veio. Tente de novo em alguns segundos.');
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setWaBusy(false);
    }
  }

  async function desconectarWhatsApp() {
    setConfirmDesconectar(false);
    setWaBusy(true);
    try {
      await alertasApi('whatsapp/desconectar');
      setWa({ existe: false, conectado: false, numero: null });
      toast.success('WhatsApp desconectado. Os avisos voltam a sair pelo número da Mafra Ads.');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setWaBusy(false);
    }
  }

  async function loadContas() {
    setLoading(true);
    const { data, error } = await supabase
      .from('contas_pagar').select('*').eq('user_id', userId!).order('vencimento');
    if (error) toast.error('Erro ao carregar contas');
    else setContas((data || []).map(c => ({ ...c, valor: Number(c.valor) })));
    setLoading(false);
  }

  async function loadAlertas() {
    const [{ data: cfg }, { data: env }] = await Promise.all([
      supabase.from('contas_pagar_alerta_config').select('*').eq('user_id', userId!).maybeSingle(),
      supabase.from('contas_pagar_envios').select('*').eq('user_id', userId!).order('criado_em', { ascending: false }).limit(5),
    ]);
    if (cfg) setConfig({
      telefone: cfg.telefone, ativo: cfg.ativo, dias_antes: cfg.dias_antes,
      avisar_no_dia: cfg.avisar_no_dia, avisar_vencidas: cfg.avisar_vencidas,
    });
    setEnvios(env || []);
  }

  // ---------- Indicadores ----------
  const hoje = hojeISO();
  const ano = Number(mes.slice(0, 4));
  const doMes = useMemo(() => contas.filter(c => c.vencimento.startsWith(mes)), [contas, mes]);

  const kpis = useMemo(() => {
    const abertasMes = doMes.filter(c => !c.pago_em);
    const vencidas = contas.filter(c => !c.pago_em && c.vencimento < hoje);
    const em7 = contas.filter(c => !c.pago_em && c.vencimento >= hoje && diasAte(c.vencimento) <= 7);
    const pagasMes = doMes.filter(c => c.pago_em);
    const totalMes = doMes.reduce((s, c) => s + c.valor, 0);
    const sum = (l: Conta[]) => l.reduce((s, c) => s + c.valor, 0);
    return {
      aPagarMes: sum(abertasMes), qtdAPagarMes: abertasMes.length,
      vencidas: sum(vencidas), qtdVencidas: vencidas.length,
      em7: sum(em7), qtdEm7: em7.length,
      pagasMes: sum(pagasMes), qtdPagasMes: pagasMes.length,
      totalMes, percPago: totalMes > 0 ? (sum(pagasMes) / totalMes) * 100 : 0,
    };
  }, [contas, doMes, hoje]);

  const porCategoria = useMemo(() => {
    const m: Record<string, number> = {};
    for (const c of doMes) m[c.categoria] = (m[c.categoria] || 0) + c.valor;
    return Object.entries(m).map(([categoria, valor]) => ({ categoria, valor })).sort((a, b) => b.valor - a.valor);
  }, [doMes]);

  const porMes = useMemo(() => MESES_CURTOS.map((nome, i) => {
    const prefixo = `${ano}-${String(i + 1).padStart(2, '0')}`;
    const l = contas.filter(c => c.vencimento.startsWith(prefixo));
    return {
      mes: nome,
      Pago: l.filter(c => c.pago_em).reduce((s, c) => s + c.valor, 0),
      'Em aberto': l.filter(c => !c.pago_em).reduce((s, c) => s + c.valor, 0),
    };
  }), [contas, ano]);

  const topFornecedores = useMemo(() => {
    const m: Record<string, { valor: number; qtd: number }> = {};
    for (const c of doMes) {
      const k = c.fornecedor.trim();
      m[k] = { valor: (m[k]?.valor || 0) + c.valor, qtd: (m[k]?.qtd || 0) + 1 };
    }
    return Object.entries(m).map(([fornecedor, v]) => ({ fornecedor, ...v })).sort((a, b) => b.valor - a.valor).slice(0, 8);
  }, [doMes]);

  const fornecedoresConhecidos = useMemo(
    () => Array.from(new Set(contas.map(c => c.fornecedor.trim()))).sort(compareNames), [contas]);

  // ---------- Lista ----------
  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    // Vencidas de meses anteriores continuam aparecendo no mês atual até serem pagas.
    const base = mes === hoje.slice(0, 7)
      ? contas.filter(c => c.vencimento.startsWith(mes) || (!c.pago_em && c.vencimento < hoje))
      : doMes;
    return base
      .filter(c => filtroCategoria === 'todas' || c.categoria === filtroCategoria)
      .filter(c => {
        const s = statusDe(c);
        if (filtroStatus === 'pagas') return s === 'paga';
        if (filtroStatus === 'vencidas') return s === 'vencida';
        if (filtroStatus === 'abertas') return s !== 'paga';
        return true;
      })
      .filter(c => !q || `${c.fornecedor} ${c.descricao} ${c.observacao}`.toLowerCase().includes(q))
      .sort((a, b) => a.vencimento.localeCompare(b.vencimento) || compareNames(a.fornecedor, b.fornecedor));
  }, [contas, doMes, mes, hoje, filtroCategoria, filtroStatus, busca]);

  // ---------- Ações ----------
  function novaConta() {
    if (!hasDraft || form.id) setForm({ ...formVazio, vencimento: hoje });
    setShowForm(true);
  }

  function editarConta(c: Conta) {
    setForm({
      id: c.id, fornecedor: c.fornecedor, descricao: c.descricao, categoria: c.categoria,
      valor: String(c.valor).replace('.', ','), vencimento: c.vencimento, forma_pagamento: c.forma_pagamento,
      codigo_barras: c.codigo_barras, observacao: c.observacao, repetir: '1',
    });
    setShowForm(true);
  }

  // Abre uma conta nova com os mesmos dados, vencendo um mês depois (dá para ajustar antes de salvar).
  function duplicarConta(c: Conta) {
    setForm({
      id: '', fornecedor: c.fornecedor, descricao: c.descricao.replace(/\s*\(\d+\/\d+\)$/, ''), categoria: c.categoria,
      valor: String(c.valor).replace('.', ','), vencimento: somarMeses(c.vencimento, 1), forma_pagamento: c.forma_pagamento,
      codigo_barras: '', observacao: c.observacao, repetir: '1',
    });
    setShowForm(true);
  }

  async function salvarConta() {
    const valor = parseBRL(form.valor);
    if (!form.fornecedor.trim()) { toast.error('Informe o fornecedor'); return; }
    if (!form.vencimento) { toast.error('Informe a data de vencimento'); return; }
    if (!(valor > 0)) { toast.error('Informe o valor'); return; }

    const dados = {
      fornecedor: form.fornecedor.trim(), descricao: form.descricao.trim(), categoria: form.categoria, valor,
      forma_pagamento: form.forma_pagamento, codigo_barras: form.codigo_barras.trim(), observacao: form.observacao.trim(),
    };
    setSaving(true);
    try {
      if (form.id) {
        const { data, error } = await supabase.from('contas_pagar')
          .update({ ...dados, vencimento: form.vencimento }).eq('id', form.id).select();
        if (error) throw error;
        if (!data?.length) throw new Error('Sem permissão para alterar esta conta');
        toast.success('Conta atualizada');
      } else {
        const vezes = Math.min(Math.max(parseInt(form.repetir) || 1, 1), 60);
        const linhas = Array.from({ length: vezes }, (_, i) => ({
          ...dados, user_id: userId!, vencimento: somarMeses(form.vencimento, i),
          descricao: vezes > 1 ? `${dados.descricao}${dados.descricao ? ' ' : ''}(${i + 1}/${vezes})` : dados.descricao,
        }));
        const { data, error } = await supabase.from('contas_pagar').insert(linhas).select();
        if (error) throw error;
        if (data?.length !== linhas.length) throw new Error('Nem todas as contas foram salvas');
        toast.success(vezes > 1 ? `${vezes} contas lançadas (uma por mês)` : 'Conta lançada');
      }
      clearForm();
      setShowForm(false);
      loadContas();
    } catch (err: any) {
      toast.error(err.message || 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  }

  async function marcarPaga(c: Conta, paga: boolean) {
    const { data, error } = await supabase.from('contas_pagar')
      .update({ pago_em: paga ? hoje : null }).eq('id', c.id).select();
    if (error || !data?.length) { toast.error('Erro ao atualizar'); return; }
    setContas(prev => prev.map(x => x.id === c.id ? { ...x, pago_em: paga ? hoje : null } : x));
    toast.success(paga ? 'Conta marcada como paga' : 'Pagamento desfeito');
  }

  async function confirmarExclusao() {
    if (!excluir) return;
    const { data, error } = await supabase.from('contas_pagar').delete().eq('id', excluir.id).select();
    if (error || !data?.length) toast.error('Erro ao excluir');
    else {
      setContas(prev => prev.filter(x => x.id !== excluir.id));
      toast.success('Conta excluída');
    }
    setExcluir(null);
  }

  function copiarCodigo(codigo: string) {
    navigator.clipboard.writeText(codigo).then(
      () => toast.success('Código de barras copiado'),
      () => toast.error('Não foi possível copiar'),
    );
  }

  async function salvarConfig() {
    const digitos = config.telefone.replace(/\D/g, '');
    if (config.ativo && (digitos.length < 10 || digitos.length > 13)) {
      toast.error('Informe o WhatsApp com DDD, ex.: (35) 99999-9999');
      return;
    }
    setSavingConfig(true);
    const { data, error } = await supabase.from('contas_pagar_alerta_config')
      .upsert({ ...config, user_id: userId!, atualizado_em: new Date().toISOString() }, { onConflict: 'user_id' })
      .select();
    setSavingConfig(false);
    if (error || !data?.length) toast.error('Erro ao salvar o aviso');
    else toast.success(config.ativo ? 'Aviso por WhatsApp ativado' : 'Configuração salva (aviso desligado)');
  }

  async function enviarTeste() {
    setTestando(true);
    try {
      const r = await alertasApi<{ remetente: string }>('teste');
      toast.success(r.remetente === 'restaurante'
        ? 'Teste enviado pelo WhatsApp do restaurante! Confira o celular.'
        : 'Teste enviado pelo número da Mafra Ads! Confira o celular.');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setTestando(false);
      loadAlertas();
    }
  }

  const getSheets = (): ExportSheet[] => [
    {
      name: 'Contas a Pagar',
      columns: [
        { header: 'Vencimento', key: 'vencimento' },
        { header: 'Fornecedor', key: 'fornecedor' },
        { header: 'Descrição', key: 'descricao' },
        { header: 'Categoria', key: 'categoria' },
        { header: 'Forma', key: 'forma_pagamento' },
        { header: 'Valor', key: 'valor', type: 'currency' },
        { header: 'Status', key: 'status' },
        { header: 'Pago em', key: 'pago_em' },
        { header: 'Código de barras', key: 'codigo_barras' },
        { header: 'Observação', key: 'observacao' },
      ],
      rows: lista.map(c => ({
        ...c, vencimento: fmtData(c.vencimento), pago_em: c.pago_em ? fmtData(c.pago_em) : '',
        status: { paga: 'Paga', vencida: 'Vencida', hoje: 'Vence hoje', aberta: 'A vencer' }[statusDe(c)],
      })),
    },
    {
      name: 'Por Categoria',
      columns: [{ header: 'Categoria', key: 'categoria' }, { header: 'Valor', key: 'valor', type: 'currency' }],
      rows: porCategoria,
    },
    {
      name: `Resumo ${ano}`,
      columns: [
        { header: 'Mês', key: 'mes' }, { header: 'Pago', key: 'Pago', type: 'currency' },
        { header: 'Em aberto', key: 'Em aberto', type: 'currency' },
      ],
      rows: porMes,
    },
  ];

  const [anoSel, mesSel] = mes.split('-').map(Number);
  const nomeMes = `${MESES[mesSel - 1]}/${anoSel}`;

  const cards = [
    { title: `A pagar em ${MESES[mesSel - 1]}`, value: formatBRL(kpis.aPagarMes), sub: `${kpis.qtdAPagarMes} conta(s) em aberto`, icon: Wallet, color: 'text-primary' },
    { title: 'Vencidas (não pagas)', value: formatBRL(kpis.vencidas), sub: `${kpis.qtdVencidas} conta(s)`, icon: AlertTriangle, color: 'text-destructive' },
    { title: 'Vencem nos próximos 7 dias', value: formatBRL(kpis.em7), sub: `${kpis.qtdEm7} conta(s)`, icon: CalendarClock, color: 'text-orange-500' },
    { title: `Pago em ${MESES[mesSel - 1]}`, value: formatBRL(kpis.pagasMes), sub: `${kpis.percPago.toFixed(0)}% de ${formatBRL(kpis.totalMes)}`, icon: CircleDollarSign, color: 'text-green-600' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Contas a Pagar</h1>
          <p className="text-sm text-muted-foreground">Boletos e contas de fornecedores, com aviso de vencimento por WhatsApp.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthNavigator value={mes} onChange={setMes} />
          <ExportExcelButton fileName={`contas-a-pagar-${mes}`} getSheets={getSheets} />
          <Button onClick={novaConta}><Plus className="h-4 w-4 mr-1" /> Nova conta</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(k => (
          <Card key={k.title}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{k.title}</CardTitle>
              <k.icon className={`h-4 w-4 ${k.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{k.value}</div>
              <p className="text-xs text-muted-foreground mt-1">{k.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Contas de {ano}: pago × em aberto</CardTitle>
            <CardDescription>Pela data de vencimento</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={porMes}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="mes" fontSize={12} />
                <YAxis fontSize={11} tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v)} />
                <Tooltip formatter={(v: number) => formatBRL(v)} />
                <Legend />
                <Bar dataKey="Pago" stackId="a" fill="#16a34a" />
                <Bar dataKey="Em aberto" stackId="a" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Por categoria — {nomeMes}</CardTitle>
            <CardDescription>Total das contas com vencimento no mês</CardDescription>
          </CardHeader>
          <CardContent>
            {porCategoria.length === 0 ? (
              <p className="text-sm text-muted-foreground py-16 text-center">Nenhuma conta neste mês.</p>
            ) : (
              <ResponsiveContainer width="100%" height={Math.max(160, porCategoria.length * 34)}>
                <BarChart data={porCategoria} layout="vertical" margin={{ right: 90 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="categoria" width={130} fontSize={12} />
                  <Tooltip formatter={(v: number) => formatBRL(v)} />
                  <Bar dataKey="valor" fill="#3b82f6" radius={[0, 4, 4, 0]}>
                    <LabelList dataKey="valor" position="right" formatter={(v: number) => formatBRL(v)} fontSize={11} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">Contas — {nomeMes}</CardTitle>
              <span className="text-xs text-muted-foreground">{lista.length} conta(s) · {formatBRL(lista.reduce((s, c) => s + c.valor, 0))}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Input placeholder="Buscar fornecedor…" value={busca} onChange={e => setBusca(e.target.value)} className="w-full sm:w-[200px]" />
              <Select value={filtroStatus} onValueChange={v => setFiltroStatus(v as typeof filtroStatus)}>
                <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas</SelectItem>
                  <SelectItem value="abertas">Em aberto</SelectItem>
                  <SelectItem value="vencidas">Vencidas</SelectItem>
                  <SelectItem value="pagas">Pagas</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filtroCategoria} onValueChange={setFiltroCategoria}>
                <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas as categorias</SelectItem>
                  {CATEGORIAS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {loading ? (
              <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
            ) : lista.length === 0 ? (
              <p className="text-sm text-muted-foreground py-10 text-center">
                Nenhuma conta encontrada. Clique em <strong>Nova conta</strong> para lançar um boleto.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vencimento</TableHead>
                    <TableHead>Fornecedor</TableHead>
                    <TableHead>Categoria</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lista.map(c => (
                    <TableRow key={c.id} className={statusDe(c) === 'vencida' ? 'bg-destructive/5' : undefined}>
                      <TableCell className="whitespace-nowrap">{fmtData(c.vencimento)}</TableCell>
                      <TableCell>
                        <div className="font-medium">{c.fornecedor}</div>
                        {(c.descricao || c.forma_pagamento !== 'Boleto') && (
                          <div className="text-xs text-muted-foreground">
                            {[c.descricao, c.forma_pagamento !== 'Boleto' ? c.forma_pagamento : ''].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">{c.categoria}</TableCell>
                      <TableCell className="text-right font-medium whitespace-nowrap">{formatBRL(c.valor)}</TableCell>
                      <TableCell><StatusBadge conta={c} /></TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {c.codigo_barras && (
                          <Button variant="ghost" size="icon" className="h-8 w-8" title="Copiar código de barras" onClick={() => copiarCodigo(c.codigo_barras)}>
                            <Copy className="h-4 w-4" />
                          </Button>
                        )}
                        {c.pago_em ? (
                          <Button variant="ghost" size="icon" className="h-8 w-8" title="Desfazer pagamento" onClick={() => marcarPaga(c, false)}>
                            <Undo2 className="h-4 w-4" />
                          </Button>
                        ) : (
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-green-600" title="Marcar como paga" onClick={() => marcarPaga(c, true)}>
                            <CheckCircle2 className="h-4 w-4" />
                          </Button>
                        )}
                        <Button variant="ghost" size="icon" className="h-8 w-8" title="Editar" onClick={() => editarConta(c)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" title="Duplicar" onClick={() => duplicarConta(c)}>
                          <CopyPlus className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" title="Excluir" onClick={() => setExcluir(c)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2"><MessageCircle className="h-4 w-4 text-green-600" /> Aviso por WhatsApp</CardTitle>
              <CardDescription>Lembrete automático das contas perto do vencimento, todo dia às 8h.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-md border p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">WhatsApp do restaurante</span>
                  {wa === null ? <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                    : wa.conectado ? <Badge className="bg-green-600 hover:bg-green-600">Conectado</Badge>
                    : <Badge variant="secondary">Não conectado</Badge>}
                </div>
                <p className="text-xs text-muted-foreground">
                  {wa?.conectado
                    ? <>Os avisos saem pelo número {wa.numero ? <strong>{fmtTelefone(wa.numero)}</strong> : 'conectado'}.</>
                    : 'Conecte o WhatsApp do restaurante para os avisos saírem pelo número dele. Enquanto não conectar, saem pelo número da Mafra Ads.'}
                </p>
                {wa?.conectado && wa.numero && config.telefone && mesmoNumero(wa.numero, config.telefone) && (
                  <p className="text-xs text-orange-600">
                    O número que recebe os avisos é o mesmo que envia: a mensagem cai na conversa "Você" e o celular não toca. Use outro número para receber.
                  </p>
                )}
                {wa?.conectado ? (
                  <Button variant="outline" size="sm" onClick={() => setConfirmDesconectar(true)} disabled={waBusy}>
                    {waBusy && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Desconectar
                  </Button>
                ) : (
                  <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={conectarWhatsApp} disabled={waBusy || wa === null}>
                    {waBusy ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <QrCode className="h-4 w-4 mr-1" />} Conectar WhatsApp
                  </Button>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wa-telefone">Número para receber os avisos</Label>
                <Input id="wa-telefone" type="tel" inputMode="tel" placeholder="(35) 99999-9999"
                  value={config.telefone} onChange={e => setConfig(p => ({ ...p, telefone: e.target.value }))} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="wa-ativo">Enviar avisos</Label>
                <Switch id="wa-ativo" checked={config.ativo} onCheckedChange={v => setConfig(p => ({ ...p, ativo: v }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Avisar com antecedência de</Label>
                <Select value={String(config.dias_antes)} onValueChange={v => setConfig(p => ({ ...p, dias_antes: Number(v) }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 5, 7, 10, 15].map(d => <SelectItem key={d} value={String(d)}>{d} {d === 1 ? 'dia' : 'dias'}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="wa-dia">Avisar também no dia do vencimento</Label>
                <Switch id="wa-dia" checked={config.avisar_no_dia} onCheckedChange={v => setConfig(p => ({ ...p, avisar_no_dia: v }))} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="wa-vencidas">Avisar contas vencidas não pagas</Label>
                <Switch id="wa-vencidas" checked={config.avisar_vencidas} onCheckedChange={v => setConfig(p => ({ ...p, avisar_vencidas: v }))} />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={salvarConfig} disabled={savingConfig}>
                  {savingConfig && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Salvar
                </Button>
                <Button variant="outline" onClick={enviarTeste} disabled={testando}>
                  {testando ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Send className="h-4 w-4 mr-1" />} Enviar teste
                </Button>
              </div>
              {envios.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t">
                  <p className="text-xs font-medium text-muted-foreground">Últimos envios</p>
                  {envios.map(e => (
                    <div key={e.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-muted-foreground">
                        {new Date(e.criado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                        {e.teste ? ' · teste' : ''}
                        {e.ok && e.remetente ? (e.remetente === 'restaurante' ? ' · nº do restaurante' : ' · nº Mafra Ads') : ''}
                      </span>
                      {e.ok
                        ? <span className="text-green-600">Enviado</span>
                        : <span className="text-destructive" title={e.erro || ''}>Falhou</span>}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Maiores fornecedores — {nomeMes}</CardTitle>
            </CardHeader>
            <CardContent>
              {topFornecedores.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma conta neste mês.</p>
              ) : (
                <div className="space-y-2">
                  {topFornecedores.map(f => (
                    <div key={f.fornecedor} className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate">{f.fornecedor} <span className="text-xs text-muted-foreground">({f.qtd})</span></span>
                      <span className="font-medium whitespace-nowrap">{formatBRL(f.valor)}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{form.id ? 'Editar conta' : 'Nova conta a pagar'}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="cp-fornecedor">Fornecedor *</Label>
              <Input id="cp-fornecedor" list="cp-fornecedores" value={form.fornecedor}
                onChange={e => setForm(p => ({ ...p, fornecedor: e.target.value }))} placeholder="Ex.: Distribuidora São José" />
              <datalist id="cp-fornecedores">
                {fornecedoresConhecidos.map(f => <option key={f} value={f} />)}
              </datalist>
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="cp-descricao">Descrição</Label>
              <Input id="cp-descricao" value={form.descricao}
                onChange={e => setForm(p => ({ ...p, descricao: e.target.value }))} placeholder="Ex.: NF 1234 — bebidas" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-valor">Valor (R$) *</Label>
              <Input id="cp-valor" inputMode="decimal" value={form.valor}
                onChange={e => setForm(p => ({ ...p, valor: e.target.value }))} placeholder="0,00" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-vencimento">Vencimento *</Label>
              <Input id="cp-vencimento" type="date" value={form.vencimento}
                onChange={e => setForm(p => ({ ...p, vencimento: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Categoria</Label>
              <Select value={form.categoria} onValueChange={v => setForm(p => ({ ...p, categoria: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIAS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Forma de pagamento</Label>
              <Select value={form.forma_pagamento} onValueChange={v => setForm(p => ({ ...p, forma_pagamento: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{FORMAS.map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="cp-codigo">Código de barras / linha digitável</Label>
              <Input id="cp-codigo" value={form.codigo_barras} className="font-mono text-xs"
                onChange={e => setForm(p => ({ ...p, codigo_barras: e.target.value }))} placeholder="Cole aqui para copiar na hora de pagar" />
            </div>
            {!form.id && (
              <div className="col-span-2 space-y-1.5">
                <Label htmlFor="cp-repetir">Repetir todo mês (quantidade de meses)</Label>
                <Input id="cp-repetir" type="number" min={1} max={60} value={form.repetir}
                  onChange={e => setForm(p => ({ ...p, repetir: e.target.value }))} />
                <p className="text-xs text-muted-foreground">Use para contas fixas ou parceladas (aluguel, internet, parcelas). 1 = só esta.</p>
              </div>
            )}
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="cp-obs">Observação</Label>
              <Textarea id="cp-obs" rows={2} value={form.observacao}
                onChange={e => setForm(p => ({ ...p, observacao: e.target.value }))} />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => { clearForm(); setShowForm(false); }}>Cancelar</Button>
            <Button onClick={salvarConta} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!qrcode} onOpenChange={o => !o && setQrcode(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Conectar WhatsApp</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <ol className="list-decimal pl-5 space-y-1 text-muted-foreground">
              <li>Abra o WhatsApp no celular do restaurante.</li>
              <li>Toque em <strong>Mais opções</strong> (⋮) ou <strong>Configurações</strong> → <strong>Aparelhos conectados</strong>.</li>
              <li>Toque em <strong>Conectar um aparelho</strong> e aponte para o código abaixo.</li>
            </ol>
            {qrcode && (
              <img
                src={qrcode.startsWith('data:') ? qrcode : `data:image/png;base64,${qrcode}`}
                alt="QR Code para conectar o WhatsApp"
                className="mx-auto w-64 h-64 rounded-md border bg-white p-2"
              />
            )}
            <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Aguardando a leitura… o código se renova sozinho.
            </p>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDesconectar} onOpenChange={setConfirmDesconectar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desconectar o WhatsApp?</AlertDialogTitle>
            <AlertDialogDescription>
              O sistema deixa de usar este número. Os avisos voltam a sair pelo número da Mafra Ads até você conectar de novo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={desconectarWhatsApp}>Desconectar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!excluir} onOpenChange={o => !o && setExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir conta?</AlertDialogTitle>
            <AlertDialogDescription>
              {excluir && `${excluir.fornecedor} — ${formatBRL(excluir.valor)}, vencimento ${fmtData(excluir.vencimento)}.`} Esta ação não pode ser desfeita.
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
