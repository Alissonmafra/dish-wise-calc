import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth, type Conta, type Profile } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { compareNames } from '@/lib/alphabetical';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { ArrowRight, Bike, KeyRound, RefreshCw, Search, Store } from 'lucide-react';

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const situacao = (c: Profile) => (c.ativo ? 'Ativa' : c.ultimo_acesso ? 'Inativa' : 'Pendente');

export default function Contas() {
  const { user, profile, conta, setViewingAs } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [contas, setContas] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(false);
  const [busca, setBusca] = useState('');
  const [senhaAberta, setSenhaAberta] = useState(false);

  useEffect(() => { carregar(); }, []);

  async function carregar() {
    setLoading(true);
    const { data, error } = await supabase.from('profiles').select('*').eq('role', 'cliente');
    setErro(!!error);
    if (data) {
      setContas((data as Profile[]).sort((a, b) =>
        Number(b.ativo) - Number(a.ativo) || compareNames(a.nome_restaurante || '', b.nome_restaurante || '')));
    }
    setLoading(false);
  }

  const visiveis = useMemo(() => {
    const t = semAcento(busca.trim());
    return contas.filter(c => semAcento(c.nome_restaurante || '').includes(t));
  }, [contas, busca]);

  function entrar(c: Conta) {
    setViewingAs(c);
    // Quem foi barrado numa tela por não ter escolhido a conta volta para ela
    const de = (location.state as { from?: { pathname: string } } | null)?.from?.pathname;
    navigate(de && de !== '/contas' ? de : '/');
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Escolha a conta</h1>
          <p className="text-muted-foreground text-sm">Entre na conta do cliente em que você vai trabalhar</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setSenhaAberta(true)}>
            <KeyRound className="h-4 w-4 mr-1" /> Minha senha
          </Button>
          <Button variant="outline" size="sm" onClick={carregar} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-1 ${loading ? 'animate-spin' : ''}`} /> Atualizar
          </Button>
        </div>
      </div>

      <form
        className="relative"
        onSubmit={e => { e.preventDefault(); if (visiveis.length === 1) entrar({ id: visiveis[0].id, nome: visiveis[0].nome_restaurante }); }}
      >
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input autoFocus value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar cliente" aria-label="Buscar cliente" className="pl-9" />
      </form>

      {loading && contas.length === 0 ? (
        <p className="text-center py-10 text-muted-foreground text-sm">Carregando...</p>
      ) : erro ? (
        <p className="text-center py-10 text-destructive text-sm">Não foi possível carregar as contas. Clique em Atualizar.</p>
      ) : visiveis.length === 0 ? (
        <p className="text-center py-10 text-muted-foreground text-sm">{busca ? 'Nenhum cliente com esse nome.' : 'Nenhum cliente cadastrado ainda.'}</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visiveis.map(c => (
            <button
              key={c.id}
              type="button"
              title={`Entrar em ${c.nome_restaurante || 'sem nome'}`}
              onClick={() => entrar({ id: c.id, nome: c.nome_restaurante })}
              className={`group flex items-center gap-3 rounded-lg border bg-card p-4 text-left transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${conta?.id === c.id ? 'border-primary' : ''} ${c.ativo ? '' : 'opacity-70'}`}
            >
              <span className="h-10 w-10 shrink-0 rounded-md bg-muted flex items-center justify-center">
                <Store className="h-5 w-5 text-muted-foreground" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium break-words">{c.nome_restaurante || 'sem nome'}</span>
                <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <Badge variant={c.ativo ? 'default' : 'secondary'}>{situacao(c)}</Badge>
                  {conta?.id === c.id && <span>Aberta agora</span>}
                </span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" />
            </button>
          ))}
        </div>
      )}

      {/* Sem entrar em conta nenhuma: para simular com um cliente novo, numa reunião */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border border-orange-300 bg-orange-50/60 p-4 dark:bg-orange-950/30">
        <span className="h-10 w-10 shrink-0 rounded-md bg-orange-100 flex items-center justify-center dark:bg-orange-900/40">
          <Bike className="h-5 w-5 text-orange-600" />
        </span>
        <div className="flex-1">
          <p className="text-sm font-medium">Calculadora Delivery</p>
          <p className="text-xs text-muted-foreground">Simule o preço no iFood e no cardápio digital sem abrir a conta de um cliente. Bom para reuniões com clientes novos.</p>
        </div>
        <Button size="sm" className="bg-orange-600 hover:bg-orange-700 text-white" onClick={() => navigate('/calculadora-marketplace')}>Abrir calculadora</Button>
      </div>

      {profile?.dono && user && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border border-dashed p-4">
          <div className="flex-1">
            <p className="text-sm font-medium">Conta modelo</p>
            <p className="text-xs text-muted-foreground">Os dados da sua conta de administrador, usados para copiar para um cliente novo.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => entrar({ id: user.id, nome: 'Conta modelo' })}>Abrir conta modelo</Button>
        </div>
      )}

      <MinhaSenha aberta={senhaAberta} onFechar={() => setSenhaAberta(false)} />
    </div>
  );
}

function MinhaSenha({ aberta, onFechar }: { aberta: boolean; onFechar: () => void }) {
  const [senha, setSenha] = useState('');
  const [repete, setRepete] = useState('');
  const [salvando, setSalvando] = useState(false);

  function fechar() { setSenha(''); setRepete(''); onFechar(); }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (senha.length < 8) { toast.error('A senha deve ter no mínimo 8 caracteres'); return; }
    if (senha !== repete) { toast.error('As senhas não são iguais'); return; }
    setSalvando(true);
    const { error } = await supabase.auth.updateUser({ password: senha });
    setSalvando(false);
    if (error) {
      toast.error(error.message.includes('different') ? 'Escolha uma senha diferente da atual' : 'Não foi possível trocar a senha');
      return;
    }
    toast.success('Senha trocada');
    fechar();
  }

  return (
    <Dialog open={aberta} onOpenChange={a => !a && fechar()}>
      <DialogContent>
        <form onSubmit={salvar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Trocar a minha senha</DialogTitle>
            <DialogDescription>Vale a partir do próximo acesso. Mínimo de 8 caracteres.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1">
            <Label htmlFor="ms-nova">Nova senha</Label>
            <Input id="ms-nova" type="password" autoComplete="new-password" value={senha} onChange={e => setSenha(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="ms-repete">Repita a nova senha</Label>
            <Input id="ms-repete" type="password" autoComplete="new-password" value={repete} onChange={e => setRepete(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={fechar}>Cancelar</Button>
            <Button type="submit" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar senha'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
