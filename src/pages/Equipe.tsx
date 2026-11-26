import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { Copy, KeyRound, Pencil, ToggleLeft, ToggleRight, Trash2, UserPlus, Wand2 } from 'lucide-react';

interface Membro { id: string; nome: string; email: string; ativo: boolean; dono: boolean; criado_em: string; ultimo_acesso: string | null }
type Janela = { tipo: 'novo' } | { tipo: 'nome' | 'senha'; membro: Membro };

// Sem caracteres que se confundem (0/O, 1/l/I)
function gerarSenha() {
  const letras = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return [...crypto.getRandomValues(new Uint32Array(12))].map(n => letras[n % letras.length]).join('');
}
const data = (d: string | null) => (d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'nunca entrou');

export default function Equipe() {
  const { session } = useAuth();
  const [equipe, setEquipe] = useState<Membro[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [janela, setJanela] = useState<Janela | null>(null);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [acesso, setAcesso] = useState<{ nome: string; email: string; senha: string } | null>(null);
  const [excluir, setExcluir] = useState<Membro | null>(null);

  useEffect(() => { carregar(); }, []);

  async function api<T = unknown>(acao: string, corpo: object = {}): Promise<T> {
    const r = await fetch(`/api/equipe/${acao}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify(corpo),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Não foi possível concluir agora');
    return j as T;
  }

  async function carregar() {
    setLoading(true);
    try {
      setEquipe((await api<{ equipe: Membro[] }>('listar')).equipe);
      setErro('');
    } catch (e) { setErro((e as Error).message); }
    setLoading(false);
  }

  function abrir(j: Janela) {
    setNome(j.tipo === 'nome' ? j.membro.nome : '');
    setEmail('');
    setSenha(j.tipo === 'nome' ? '' : gerarSenha());
    setJanela(j);
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!janela) return;
    setSalvando(true);
    try {
      if (janela.tipo === 'novo') {
        await api('criar', { nome, email, senha });
        setAcesso({ nome: nome.trim(), email: email.trim().toLowerCase(), senha });
        toast.success('Funcionário cadastrado');
      } else if (janela.tipo === 'senha') {
        await api('senha', { id: janela.membro.id, senha });
        setAcesso({ nome: janela.membro.nome, email: janela.membro.email, senha });
        toast.success('Senha trocada');
      } else {
        await api('nome', { id: janela.membro.id, nome });
        toast.success('Nome atualizado');
      }
      setJanela(null);
      carregar();
    } catch (err) { toast.error((err as Error).message); }
    setSalvando(false);
  }

  async function alternar(m: Membro) {
    try {
      await api('situacao', { id: m.id, ativo: !m.ativo });
      toast.success(m.ativo ? `${m.nome} não acessa mais o sistema` : `${m.nome} voltou a ter acesso`);
      carregar();
    } catch (e) { toast.error((e as Error).message); }
  }

  async function confirmarExclusao() {
    if (!excluir) return;
    try {
      await api('excluir', { id: excluir.id });
      toast.success('Funcionário excluído');
      carregar();
    } catch (e) { toast.error((e as Error).message); }
    setExcluir(null);
  }

  const textoAcesso = acesso ? `Acesso ao PrecifiQ\nEndereço: ${window.location.origin}\nE-mail: ${acesso.email}\nSenha: ${acesso.senha}` : '';

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Equipe</h1>
          <p className="text-muted-foreground text-sm">Funcionários que entram nas contas de todos os clientes</p>
        </div>
        <Button size="sm" onClick={() => abrir({ tipo: 'novo' })}><UserPlus className="h-4 w-4 mr-1" /> Novo funcionário</Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading && equipe.length === 0 ? (
            <p className="text-center py-10 text-muted-foreground text-sm">Carregando...</p>
          ) : erro ? (
            <div className="text-center py-10 space-y-3">
              <p className="text-destructive text-sm">{erro}</p>
              <Button variant="outline" size="sm" onClick={carregar}>Tentar de novo</Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead className="hidden md:table-cell">Último acesso</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {equipe.map(m => (
                  <TableRow key={m.id}>
                    <TableCell className="font-medium">{m.nome || (m.dono ? 'Administrador principal' : 'sem nome')}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{m.email}</TableCell>
                    <TableCell>
                      {m.dono ? <Badge variant="outline">Principal</Badge> : <Badge variant={m.ativo ? 'default' : 'secondary'}>{m.ativo ? 'Ativo' : 'Desativado'}</Badge>}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-sm text-muted-foreground whitespace-nowrap">{data(m.ultimo_acesso)}</TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      {!m.dono && (<>
                        <Button size="sm" variant="ghost" title="Editar nome" onClick={() => abrir({ tipo: 'nome', membro: m })}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button size="sm" variant="ghost" title="Definir nova senha" onClick={() => abrir({ tipo: 'senha', membro: m })}><KeyRound className="h-4 w-4" /></Button>
                        <Button size="sm" variant="ghost" title={m.ativo ? 'Desativar acesso' : 'Reativar acesso'} onClick={() => alternar(m)}>
                          {m.ativo ? <ToggleRight className="h-4 w-4 text-green-600" /> : <ToggleLeft className="h-4 w-4 text-muted-foreground" />}
                        </Button>
                        <Button size="sm" variant="ghost" className="text-destructive" title="Excluir funcionário" onClick={() => setExcluir(m)}><Trash2 className="h-4 w-4" /></Button>
                      </>)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!janela} onOpenChange={a => !a && setJanela(null)}>
        <DialogContent>
          <form onSubmit={salvar} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{janela?.tipo === 'novo' ? 'Novo funcionário' : janela?.tipo === 'senha' ? 'Definir nova senha' : 'Editar nome'}</DialogTitle>
              <DialogDescription>
                {janela?.tipo === 'novo' ? 'O acesso é de administrador: vê e edita as contas de todos os clientes.'
                  : janela && 'membro' in janela ? janela.membro.email : ''}
              </DialogDescription>
            </DialogHeader>
            {janela?.tipo !== 'senha' && (
              <div className="space-y-1">
                <Label htmlFor="eq-nome">Nome</Label>
                <Input id="eq-nome" required maxLength={80} value={nome} onChange={e => setNome(e.target.value)} />
              </div>
            )}
            {janela?.tipo === 'novo' && (
              <div className="space-y-1">
                <Label htmlFor="eq-email">E-mail</Label>
                <Input id="eq-email" type="email" required autoComplete="off" value={email} onChange={e => setEmail(e.target.value)} />
              </div>
            )}
            {janela && janela.tipo !== 'nome' && (
              <div className="space-y-1">
                <Label htmlFor="eq-senha">Senha</Label>
                <div className="flex gap-2">
                  <Input id="eq-senha" required minLength={8} autoComplete="off" value={senha} onChange={e => setSenha(e.target.value)} />
                  <Button type="button" variant="outline" onClick={() => setSenha(gerarSenha())}><Wand2 className="h-4 w-4 mr-1" /> Gerar</Button>
                </div>
                <p className="text-xs text-muted-foreground">Mínimo de 8 caracteres. Depois de entrar, dá para trocar em Contas, no botão Minha senha.</p>
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setJanela(null)}>Cancelar</Button>
              <Button type="submit" disabled={salvando}>{salvando ? 'Salvando...' : janela?.tipo === 'novo' ? 'Cadastrar' : 'Salvar'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!acesso} onOpenChange={a => !a && setAcesso(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Acesso de {acesso?.nome}</DialogTitle>
            <DialogDescription>Copie e envie agora: a senha não aparece de novo.</DialogDescription>
          </DialogHeader>
          <pre className="rounded-md border bg-muted p-3 text-sm whitespace-pre-wrap break-all font-sans">{textoAcesso}</pre>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAcesso(null)}>Fechar</Button>
            <Button onClick={() => navigator.clipboard.writeText(textoAcesso).then(() => toast.success('Copiado'), () => toast.error('Não foi possível copiar'))}>
              <Copy className="h-4 w-4 mr-1" /> Copiar acesso
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!excluir} onOpenChange={a => !a && setExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir {excluir?.nome}?</AlertDialogTitle>
            <AlertDialogDescription>O acesso é apagado de vez. Os dados dos clientes não mudam. Para só suspender, use Desativar acesso.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarExclusao}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
