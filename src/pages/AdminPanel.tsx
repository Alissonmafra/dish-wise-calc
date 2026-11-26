import { useEffect, useState } from 'react';
import { useAuth, type Profile } from '@/contexts/AuthContext';
import { useDraftState } from '@/hooks/useDraftState';
import { supabase } from '@/integrations/supabase/client';
import { createClient } from '@supabase/supabase-js';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { Eye, EyeOff, ToggleLeft, ToggleRight, Users, RefreshCw, Pencil, Check, X, UserPlus, CheckCircle2, CopyPlus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { compareNames } from '@/lib/alphabetical';
import ExportExcelButton from '@/components/ExportExcelButton';
import type { ExportSheet } from '@/lib/exportExcel';

// Cliente temporário sem persistência de sessão — usado só para criar usuários
// sem afetar a sessão do admin
function createTempClient() {
  return createClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}

export default function AdminPanel() {
  const { user, profile, setViewingAs } = useAuth();
  const navigate = useNavigate();

  const [clientes, setClientes]   = useState<Profile[]>([]);
  const [loading, setLoading]     = useState(true);
  const [creating, setCreating]   = useState(false);
  const [clientDraft, setClientDraft, clearClientDraft, hasClientDraft] = useDraftState('admin-novo-cliente', { nome: '', email: '' });
  const [showForm, setShowForm]   = useState(hasClientDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNome, setEditNome]   = useState('');
  const [copyTarget, setCopyTarget] = useState<Profile | null>(null);
  const [copying, setCopying]       = useState(false);

  const formEmail = clientDraft.email;
  const setFormEmail = (value: string) => setClientDraft(p => ({ ...p, email: value }));
  const [formSenha, setFormSenha] = useState('');
  const formNome = clientDraft.nome;
  const setFormNome = (value: string) => setClientDraft(p => ({ ...p, nome: value }));
  const [showSenha, setShowSenha] = useState(false);

  useEffect(() => { loadClientes(); }, []);

  async function loadClientes() {
    setLoading(true);
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('role', 'cliente')
      .order('criado_em', { ascending: false });
    if (error) toast.error('Erro ao carregar clientes');
    else {
      const list = (data as Profile[]) || [];
      // Pendentes (inativos sem acesso) primeiro
      list.sort((a, b) => {
        const aPend = !a.ativo && !a.ultimo_acesso ? 1 : 0;
        const bPend = !b.ativo && !b.ultimo_acesso ? 1 : 0;
        return bPend - aPend || compareNames(a.nome_restaurante || '', b.nome_restaurante || '');
      });
      setClientes(list);
    }
    setLoading(false);
  }

  async function criarCliente(e: React.FormEvent) {
    e.preventDefault();
    if (!formEmail || !formSenha || !formNome) { toast.error('Preencha todos os campos'); return; }
    if (formSenha.length < 6) { toast.error('Senha deve ter no mínimo 6 caracteres'); return; }

    setCreating(true);
    try {
      // Usa cliente temporário para não derrubar a sessão do admin
      const tempClient = createTempClient();
      const { data, error } = await tempClient.auth.signUp({
        email: formEmail,
        password: formSenha,
        options: {
          data: { nome_restaurante: formNome, role: 'cliente' },
        },
      });

      if (error) throw error;
      if (!data.user) throw new Error('Usuário não foi criado');

      // Atualiza nome_restaurante no profile (o trigger cria o registro, mas pode
      // não ter o nome ainda se a confirmação por email estiver ativa)
      await supabase
        .from('profiles')
        .update({ nome_restaurante: formNome, role: 'cliente' })
        .eq('id', data.user.id);

      toast.success(`Cliente "${formNome}" criado! Ele já pode fazer login.`);
      clearClientDraft(); setFormSenha('');
      setShowForm(false);
      setTimeout(loadClientes, 800);
    } catch (err: any) {
      if (err.message?.includes('already registered')) {
        toast.error('Este email já está cadastrado');
      } else {
        toast.error(err.message || 'Erro ao criar cliente');
      }
    } finally {
      setCreating(false);
    }
  }

  async function toggleAtivo(cliente: Profile) {
    const { error } = await supabase
      .from('profiles')
      .update({ ativo: !cliente.ativo })
      .eq('id', cliente.id);
    if (error) toast.error('Erro ao atualizar status');
    else {
      toast.success(cliente.ativo ? 'Cliente desativado' : 'Cliente ativado');
      loadClientes();
    }
  }

  function startEdit(cliente: Profile) {
    setEditingId(cliente.id);
    setEditNome(cliente.nome_restaurante || '');
  }

  async function saveEdit(id: string) {
    const { error } = await supabase
      .from('profiles')
      .update({ nome_restaurante: editNome })
      .eq('id', id);
    if (error) { toast.error('Erro ao salvar'); return; }
    toast.success('Nome atualizado');
    setEditingId(null);
    loadClientes();
  }

  function acessarComoCliente(c: Profile) {
    setViewingAs({ id: c.id, nome: c.nome_restaurante });
    navigate('/');
  }

  async function confirmarCopiaDados() {
    if (!copyTarget || !user?.id || !profile?.dono) return;
    setCopying(true);
    try {
      const { data: adminState, error: e1 } = await supabase
        .from('app_state')
        .select('state')
        .eq('user_id', user.id)
        .maybeSingle();
      if (e1) throw e1;
      if (!adminState?.state || !Object.keys(adminState.state).length) throw new Error('Não há dados na conta Admin para copiar');

      const { error: e2 } = await supabase
        .from('app_state')
        .upsert(
          // 'infinity' libera a substituição completa (ver migração app_state_conflito)
          { user_id: copyTarget.id, state: adminState.state, base_updated_at: 'infinity' },
          { onConflict: 'user_id' }
        );
      if (e2) throw e2;

      toast.success(`Dados copiados para "${copyTarget.nome_restaurante}"`);
      setCopyTarget(null);
    } catch (err: any) {
      toast.error(err.message || 'Erro ao copiar dados');
    } finally {
      setCopying(false);
    }
  }

  function formatDate(d: string | null) {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  const ativos    = clientes.filter(c => c.ativo).length;
  const inativos  = clientes.filter(c => !c.ativo).length;
  const pendentes = clientes.filter(c => !c.ativo && !c.ultimo_acesso).length;
  const esteMes   = clientes.filter(c => new Date(c.criado_em).getMonth() === new Date().getMonth()).length;

  const getSheets = (): ExportSheet[] => {
    const clientesSheet: ExportSheet = {
      name: 'Clientes',
      columns: [
        { header: 'Restaurante', key: 'nome', type: 'text' },
        { header: 'Status', key: 'status', type: 'text' },
        { header: 'Cadastro', key: 'cadastro', type: 'text' },
        { header: 'Último Acesso', key: 'ultimoAcesso', type: 'text' },
      ],
      rows: clientes.map(c => ({
        nome: c.nome_restaurante || 'sem nome',
        status: !c.ativo && !c.ultimo_acesso ? 'Pendente' : c.ativo ? 'Ativo' : 'Inativo',
        cadastro: formatDate(c.criado_em),
        ultimoAcesso: formatDate(c.ultimo_acesso),
      })),
    };

    const resumoSheet: ExportSheet = {
      name: 'Resumo',
      columns: [
        { header: 'Indicador', key: 'indicador', type: 'text' },
        { header: 'Valor', key: 'valor', type: 'number' },
      ],
      rows: [
        { indicador: 'Total', valor: clientes.length },
        { indicador: 'Pendentes', valor: pendentes },
        { indicador: 'Ativos', valor: ativos },
        { indicador: 'Inativos', valor: inativos },
        { indicador: 'Este mês', valor: esteMes },
      ],
    };

    return [clientesSheet, resumoSheet];
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Painel Administrativo</h1>
          <p className="text-muted-foreground text-sm">Gerencie os clientes do sistema Umami</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={loadClientes} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
          <Button size="sm" onClick={() => setShowForm(v => !v)}>
            <UserPlus className="h-4 w-4 mr-1" />
            Novo Cliente
          </Button>
          <ExportExcelButton fileName="Clientes_Admin" getSheets={getSheets} />
        </div>
      </div>

      {/* Formulário de criação */}
      {showForm && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Criar novo cliente</CardTitle>
            <CardDescription>O cliente poderá fazer login imediatamente com as credenciais abaixo.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={criarCliente} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1">
                <Label>Nome do restaurante</Label>
                <Input
                  value={formNome}
                  onChange={e => setFormNome(e.target.value)}
                  placeholder="Ex: Restaurante do João"
                  disabled={creating}
                />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={formEmail}
                  onChange={e => setFormEmail(e.target.value)}
                  placeholder="cliente@email.com"
                  disabled={creating}
                />
              </div>
              <div className="space-y-1">
                <Label>Senha inicial</Label>
                <div className="relative">
                  <Input
                    type={showSenha ? 'text' : 'password'}
                    value={formSenha}
                    onChange={e => setFormSenha(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    disabled={creating}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSenha(s => !s)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    tabIndex={-1}
                    aria-label={showSenha ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    {showSenha ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div className="sm:col-span-3 flex gap-2">
                <Button type="submit" disabled={creating}>
                  {creating ? 'Criando...' : 'Criar Cliente'}
                </Button>
                <Button type="button" variant="outline" onClick={() => { clearClientDraft(); setFormSenha(''); setShowForm(false); }}>
                  Descartar
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Cards resumo */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Total', value: clientes.length, color: '' },
          { label: 'Pendentes', value: pendentes, color: 'text-amber-600' },
          { label: 'Ativos', value: ativos, color: 'text-green-600' },
          { label: 'Inativos', value: inativos, color: 'text-red-500' },
          { label: 'Este mês', value: esteMes, color: 'text-primary' },
        ].map(({ label, value, color }) => (
          <Card key={label}>
            <CardContent className="pt-4 text-center">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className={`text-2xl font-bold ${color}`}>{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tabela de clientes */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4" /> Clientes cadastrados
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="text-center py-10 text-muted-foreground text-sm">Carregando...</div>
          ) : clientes.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-sm">
              Nenhum cliente ainda. Clique em <strong>Novo Cliente</strong> para começar.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Restaurante</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden md:table-cell">Cadastro</TableHead>
                  <TableHead className="hidden md:table-cell">Último acesso</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clientes.map(cliente => (
                  <TableRow key={cliente.id}>
                    <TableCell>
                      {editingId === cliente.id ? (
                        <div className="flex items-center gap-1">
                          <Input
                            value={editNome}
                            onChange={e => setEditNome(e.target.value)}
                            className="h-7 text-sm w-44"
                            autoFocus
                            onKeyDown={e => {
                              if (e.key === 'Enter') saveEdit(cliente.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                          />
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => saveEdit(cliente.id)}>
                            <Check className="h-3.5 w-3.5 text-green-600" />
                          </Button>
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => setEditingId(null)}>
                            <X className="h-3.5 w-3.5 text-red-500" />
                          </Button>
                        </div>
                      ) : (
                        <span className="font-medium">
                          {cliente.nome_restaurante || (
                            <span className="text-muted-foreground italic text-sm">sem nome</span>
                          )}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {!cliente.ativo && !cliente.ultimo_acesso ? (
                        <Badge className="bg-amber-500 hover:bg-amber-500 text-white">Pendente</Badge>
                      ) : (
                        <Badge variant={cliente.ativo ? 'default' : 'secondary'}>
                          {cliente.ativo ? 'Ativo' : 'Inativo'}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                      {formatDate(cliente.criado_em)}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                      {formatDate(cliente.ultimo_acesso)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {!cliente.ativo && !cliente.ultimo_acesso && (
                          <Button
                            size="sm"
                            className="h-7 bg-green-600 hover:bg-green-700 text-white"
                            onClick={() => toggleAtivo(cliente)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                            Aprovar
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" title="Editar nome" onClick={() => startEdit(cliente)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" title="Entrar na conta deste cliente" onClick={() => acessarComoCliente(cliente)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                        {/* Só o dono tem conta modelo; a de um funcionário é vazia e apagaria os dados do cliente */}
                        {profile?.dono && (
                          <Button size="sm" variant="ghost" title="Copiar meus dados (Admin) para este cliente" onClick={() => setCopyTarget(cliente)}>
                            <CopyPlus className="h-4 w-4 text-blue-600" />
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" title={cliente.ativo ? 'Desativar' : 'Ativar'} onClick={() => toggleAtivo(cliente)}>
                          {cliente.ativo
                            ? <ToggleRight className="h-4 w-4 text-green-600" />
                            : <ToggleLeft className="h-4 w-4 text-muted-foreground" />}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={!!copyTarget} onOpenChange={(open) => !open && setCopyTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Copiar dados da conta Admin?</AlertDialogTitle>
            <AlertDialogDescription>
              Isso vai <strong>substituir permanentemente</strong> todos os dados atuais de{' '}
              <strong>{copyTarget?.nome_restaurante}</strong> pelos dados lançados hoje na sua conta Admin
              (insumos, fichas técnicas, produtos, DRE, etc). Essa ação não pode ser desfeita. Confirmar?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={copying}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarCopiaDados} disabled={copying}>
              {copying ? 'Copiando...' : 'Sim, substituir dados do cliente'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
