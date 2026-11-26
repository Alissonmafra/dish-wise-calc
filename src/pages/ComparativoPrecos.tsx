import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '@/contexts/AppContext';
import { compareNames } from '@/lib/alphabetical';
import { pvAtualizado as pvFormula } from '@/lib/precos';
import { formatBRL, formatPercent } from '@/lib/formatters';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArrowDownRight, ArrowUpRight, CheckCircle2, Scale, AlertTriangle, Info } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import ExportExcelButton from '@/components/ExportExcelButton';
import type { ExportSheet } from '@/lib/exportExcel';

// Diferença até este percentual conta como "no preço".
const TOLERANCIA = 2;

type Situacao = 'abaixo' | 'ok' | 'acima';

/**
 * Compara o preço sugerido (tela Preço de Venda) com o preço praticado (tela Lucro Atual).
 * O lucro dos dois lados usa a conta da Lucro Atual (venda − DNA − entrega − CMV) com a
 * mesma entrega, então a única diferença entre eles é o preço.
 */
export default function ComparativoPrecos() {
  const { state, dnaTotal } = useApp();
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<'todos' | Situacao>('todos');

  const lucroCom = (venda: number, cmv: number, entrega: number) => venda - venda * (dnaTotal / 100) - entrega - cmv;

  const { linhas, soNoPV, soNoAtual } = useMemo(() => {
    const produtos = new Map(state.produtos.map(p => [p.id, p]));
    const atuais = new Map(state.lucrosAtuais.filter(l => l.vendaAtual > 0).map(l => [l.produtoId, l]));
    const pvAtualizado = (cmv: number, margem: number) => pvFormula(cmv, dnaTotal, margem);
    const sugeridos = new Map(state.precosProdutos
      .filter(p => p.lucroEstimado > 0 && produtos.has(p.produtoId) && pvAtualizado(produtos.get(p.produtoId)!.cmv, p.lucroEstimado))
      .map(p => [p.produtoId, p]));

    const linhas = [...sugeridos.values()]
      .filter(pv => atuais.has(pv.produtoId))
      .map(pv => {
        const produto = produtos.get(pv.produtoId)!;
        const atual = atuais.get(pv.produtoId)!;
        const entrega = atual.entrega ?? 0;
        const sugerido = pvAtualizado(produto.cmv, pv.lucroEstimado)!;
        const praticado = atual.vendaAtual;
        const diferenca = praticado - sugerido;
        const diferencaPct = (diferenca / sugerido) * 100;
        const lucroSugerido = lucroCom(sugerido, produto.cmv, entrega);
        const lucroAtual = lucroCom(praticado, produto.cmv, entrega);
        const situacao: Situacao = diferencaPct < -TOLERANCIA ? 'abaixo' : diferencaPct > TOLERANCIA ? 'acima' : 'ok';
        return {
          id: pv.produtoId, nome: produto.nome, cmv: produto.cmv, entrega,
          sugerido, praticado, diferenca, diferencaPct,
          margemDesejada: pv.lucroEstimado,
          lucroSugerido, lucroAtual,
          margemAtual: (lucroAtual / praticado) * 100,
          situacao,
        };
      })
      .sort((a, b) => a.diferencaPct - b.diferencaPct || compareNames(a.nome, b.nome));

    const nome = (id: string) => produtos.get(id)?.nome;
    const soNoPV = [...sugeridos.keys()].filter(id => !atuais.has(id)).map(nome).filter(Boolean) as string[];
    const soNoAtual = [...atuais.keys()].filter(id => !sugeridos.has(id)).map(nome).filter(Boolean) as string[];
    return { linhas, soNoPV: soNoPV.sort(compareNames), soNoAtual: soNoAtual.sort(compareNames) };
  }, [state.produtos, state.lucrosAtuais, state.precosProdutos, dnaTotal]);

  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return linhas
      .filter(l => filtro === 'todos' || l.situacao === filtro)
      .filter(l => !q || l.nome.toLowerCase().includes(q));
  }, [linhas, filtro, busca]);

  const abaixo = linhas.filter(l => l.situacao === 'abaixo');
  const acima = linhas.filter(l => l.situacao === 'acima');
  const mediaDiferenca = linhas.length ? linhas.reduce((s, l) => s + l.diferencaPct, 0) / linhas.length : null;
  const ganhoPorUnidade = abaixo.reduce((s, l) => s + (l.lucroSugerido - l.lucroAtual), 0);
  const comPrejuizo = linhas.filter(l => l.lucroAtual < 0).length;

  const grafico = visiveis.map(l => ({ nome: l.nome, 'Preço atual': l.praticado, 'Preço sugerido (PV)': l.sugerido }));

  const getSheets = (): ExportSheet[] => [{
    name: 'PV x Preço Atual',
    columns: [
      { header: 'Produto', key: 'nome' },
      { header: 'CMV + Embalagem', key: 'cmv', type: 'currency' },
      { header: 'Preço sugerido (PV)', key: 'sugerido', type: 'currency' },
      { header: 'Margem desejada', key: 'margemDesejadaPct', type: 'percent' },
      { header: 'Preço atual', key: 'praticado', type: 'currency' },
      { header: 'Diferença (R$)', key: 'diferenca', type: 'currency' },
      { header: 'Diferença (%)', key: 'diferencaFrac', type: 'percent' },
      { header: 'Lucro no PV', key: 'lucroSugerido', type: 'currency' },
      { header: 'Lucro atual', key: 'lucroAtual', type: 'currency' },
      { header: 'Margem atual', key: 'margemAtualFrac', type: 'percent' },
      { header: 'Situação', key: 'situacaoTexto' },
    ],
    rows: visiveis.map(l => ({
      ...l,
      margemDesejadaPct: l.margemDesejada / 100,
      diferencaFrac: l.diferencaPct / 100,
      margemAtualFrac: l.margemAtual / 100,
      situacaoTexto: { abaixo: 'Abaixo do sugerido', ok: 'No preço', acima: 'Acima do sugerido' }[l.situacao],
    })),
  }];

  const cards = [
    { title: 'Produtos comparados', value: String(linhas.length), sub: `${linhas.length - abaixo.length - acima.length} no preço sugerido`, icon: Scale, color: 'text-primary' },
    { title: 'Abaixo do sugerido', value: String(abaixo.length), sub: comPrejuizo ? `${comPrejuizo} com prejuízo hoje` : 'nenhum com prejuízo hoje', icon: ArrowDownRight, color: 'text-destructive' },
    { title: 'Diferença média', value: mediaDiferenca === null ? '—' : `${mediaDiferenca > 0 ? '+' : ''}${mediaDiferenca.toFixed(1)}%`, sub: 'preço atual vs. sugerido', icon: mediaDiferenca !== null && mediaDiferenca < 0 ? ArrowDownRight : ArrowUpRight, color: mediaDiferenca !== null && mediaDiferenca < -TOLERANCIA ? 'text-destructive' : 'text-green-600' },
    { title: 'Lucro a recuperar', value: formatBRL(ganhoPorUnidade), sub: 'por unidade, somando os produtos abaixo do PV', icon: AlertTriangle, color: 'text-orange-500' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-foreground">PV × Preço Atual</h1>
          <p className="text-muted-foreground">Preço de venda sugerido comparado com o preço praticado hoje, produto a produto</p>
        </div>
        <ExportExcelButton fileName="PV_x_Preco_Atual" getSheets={getSheets} />
      </div>

      {linhas.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center space-y-2">
            <Info className="h-6 w-6 text-muted-foreground mx-auto" />
            <p className="font-medium">Nenhum produto para comparar ainda</p>
            <p className="text-sm text-muted-foreground">
              O produto precisa estar nas duas telas: com o preço sugerido em{' '}
              <Link to="/precificacao" className="text-primary underline">Preço de Venda (PV)</Link> e com o preço praticado em{' '}
              <Link to="/lucro-atual" className="text-primary underline">Lucro Atual</Link>.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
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

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Preço atual × preço sugerido</CardTitle>
              <CardDescription>DNA da empresa: {formatPercent(dnaTotal)} · tolerância de {TOLERANCIA}% para considerar "no preço"</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={Math.max(260, grafico.length * 38)}>
                <BarChart data={grafico} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" fontSize={11} tickFormatter={v => `R$ ${v}`} />
                  <YAxis type="category" dataKey="nome" width={150} fontSize={12} />
                  <Tooltip formatter={(v: number) => formatBRL(v)} />
                  <Legend />
                  <Bar dataKey="Preço atual" fill="#f59e0b" radius={[0, 4, 4, 0]} />
                  <Bar dataKey="Preço sugerido (PV)" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="space-y-3">
              <CardTitle className="text-base">Comparação por produto</CardTitle>
              <div className="flex flex-wrap gap-2">
                <Input placeholder="Buscar produto…" value={busca} onChange={e => setBusca(e.target.value)} className="w-full sm:w-[220px]" />
                <Select value={filtro} onValueChange={v => setFiltro(v as typeof filtro)}>
                  <SelectTrigger className="w-[200px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos os produtos</SelectItem>
                    <SelectItem value="abaixo">Abaixo do sugerido</SelectItem>
                    <SelectItem value="ok">No preço</SelectItem>
                    <SelectItem value="acima">Acima do sugerido</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Produto</TableHead>
                    <TableHead className="text-right">Preço sugerido (PV)</TableHead>
                    <TableHead className="text-right">Preço atual</TableHead>
                    <TableHead className="text-right">Diferença</TableHead>
                    <TableHead className="text-right">Lucro no PV</TableHead>
                    <TableHead className="text-right">Lucro atual</TableHead>
                    <TableHead>Situação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visiveis.map(l => (
                    <TableRow key={l.id}>
                      <TableCell>
                        <div className="font-medium">{l.nome}</div>
                        <div className="text-xs text-muted-foreground">CMV {formatBRL(l.cmv)}{l.entrega ? ` · entrega ${formatBRL(l.entrega)}` : ''}</div>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {formatBRL(l.sugerido)}
                        <div className="text-xs text-muted-foreground">margem {formatPercent(l.margemDesejada)}</div>
                      </TableCell>
                      <TableCell className="text-right font-medium whitespace-nowrap">{formatBRL(l.praticado)}</TableCell>
                      <TableCell className={`text-right whitespace-nowrap ${l.situacao === 'abaixo' ? 'text-destructive' : l.situacao === 'acima' ? 'text-green-600' : ''}`}>
                        {l.diferenca > 0 ? '+' : ''}{formatBRL(l.diferenca)}
                        <div className="text-xs">{l.diferencaPct > 0 ? '+' : ''}{l.diferencaPct.toFixed(1)}%</div>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">{formatBRL(l.lucroSugerido)}</TableCell>
                      <TableCell className={`text-right whitespace-nowrap font-medium ${l.lucroAtual < 0 ? 'text-destructive' : ''}`}>
                        {formatBRL(l.lucroAtual)}
                        <div className="text-xs text-muted-foreground">{formatPercent(l.margemAtual)}</div>
                      </TableCell>
                      <TableCell>
                        {l.situacao === 'abaixo' && <Badge variant="destructive">Abaixo do sugerido</Badge>}
                        {l.situacao === 'ok' && <Badge className="bg-green-600 hover:bg-green-600"><CheckCircle2 className="h-3 w-3 mr-1" />No preço</Badge>}
                        {l.situacao === 'acima' && <Badge variant="secondary">Acima do sugerido</Badge>}
                      </TableCell>
                    </TableRow>
                  ))}
                  {visiveis.length === 0 && (
                    <TableRow><TableCell colSpan={7} className="text-center text-sm text-muted-foreground py-6">Nenhum produto neste filtro.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}

      {(soNoPV.length > 0 || soNoAtual.length > 0) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Produtos que ficaram de fora</CardTitle>
            <CardDescription>Para comparar, o produto precisa ter preço nas duas telas.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            {soNoPV.length > 0 && (
              <div>
                <p className="font-medium mb-1">Só têm preço sugerido — falta o preço atual em <Link to="/lucro-atual" className="text-primary underline">Lucro Atual</Link>:</p>
                <p className="text-muted-foreground">{soNoPV.join(', ')}</p>
              </div>
            )}
            {soNoAtual.length > 0 && (
              <div>
                <p className="font-medium mb-1">Só têm preço atual — falta o preço sugerido em <Link to="/precificacao" className="text-primary underline">Preço de Venda (PV)</Link>:</p>
                <p className="text-muted-foreground">{soNoAtual.join(', ')}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
