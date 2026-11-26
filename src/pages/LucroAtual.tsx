import { useState, useEffect, useRef } from 'react';
import { useApp } from '@/contexts/AppContext';
import { useDraftState } from '@/hooks/useDraftState';
import { sortByName } from '@/lib/alphabetical';
import { OrdemPorNomeBotao, ordenarPorNome, type OrdemNome } from '@/components/OrdemPorNome';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Trash2, TrendingUp, TrendingDown, BarChart3 } from 'lucide-react';
import { formatBRL, formatPercent } from '@/lib/formatters';
import type { LucroAtualEntrada } from '@/types';
import ExportExcelButton from '@/components/ExportExcelButton';

interface LinhaLucro {
  id: string;
  produtoId: string;
  vendaAtual: number | '';
  entrega: number;
  ifoodPct: number;
}

const emptyLinha = (): LinhaLucro => ({ id: crypto.randomUUID(), produtoId: '', vendaAtual: '', entrega: 0, ifoodPct: 0 });

// O que esta tela grava em state.lucrosAtuais, para comparar o rascunho com o salvo
const assinaturaLinhas = (linhas: LinhaLucro[]) => JSON.stringify(
  linhas.filter(l => !!l.produtoId).map(l => [l.produtoId, typeof l.vendaAtual === 'number' ? l.vendaAtual : 0, l.entrega || 0, l.ifoodPct || 0])
);
const assinaturaSalvos = (entradas: LucroAtualEntrada[]) => JSON.stringify(
  entradas.map(e => [e.produtoId, e.vendaAtual || 0, e.entrega || 0, e.ifoodPct || 0])
);

function entradaToLinha(e: LucroAtualEntrada): LinhaLucro {
  return { id: crypto.randomUUID(), produtoId: e.produtoId, vendaAtual: e.vendaAtual || '', entrega: e.entrega ?? 0, ifoodPct: e.ifoodPct ?? 0 };
}

export default function LucroAtual() {
  const { state, dnaTotal, dispatch } = useApp();

  const produtosComFicha = sortByName(state.produtos.filter(p => p.cmv > 0));
  const isInitialMount = useRef(true);

  // Hidratar linhas a partir de lucrosAtuais salvos
  const [linhas, setLinhas] = useDraftState<LinhaLucro[]>('lucro-atual-linhas', () => {
    if (state.lucrosAtuais.length > 0) {
      return state.lucrosAtuais.map(entradaToLinha);
    }
    return [emptyLinha()];
  });

  // Ordem só de exibição: a sequência salva das linhas não muda
  const [ordem, setOrdem] = useState<OrdemNome>('lancamento');
  const linhasExibidas = ordenarPorNome(
    linhas, ordem, l => state.produtos.find(p => p.id === l.produtoId)?.nome ?? ''
  );

  // O rascunho fica no navegador; se a conta foi alterada em outro acesso (ex.: o admin),
  // a lista salva manda e o rascunho é refeito a partir dela.
  useEffect(() => {
    if (assinaturaLinhas(linhas) === assinaturaSalvos(state.lucrosAtuais)) return;
    setLinhas(state.lucrosAtuais.length > 0 ? state.lucrosAtuais.map(entradaToLinha) : [emptyLinha()]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.lucrosAtuais]);

  const addLinha = () =>
    setLinhas(prev => [...prev, emptyLinha()]);

  const removeLinha = (id: string) =>
    setLinhas(prev => prev.filter(l => l.id !== id));

  const updateLinha = (id: string, field: keyof LinhaLucro, value: string | number) =>
    setLinhas(prev => prev.map(l => (l.id === id ? { ...l, [field]: value } : l)));

  // Valor a cobrar no iFood para, descontada a taxa, sobrar o valor de venda atual
  const precoIfood = (l: LinhaLucro): number | null => {
    const venda = typeof l.vendaAtual === 'number' ? l.vendaAtual : 0;
    const taxa = (l.ifoodPct || 0) / 100;
    if (!(venda > 0) || !(taxa > 0) || taxa >= 1) return null;
    return venda / (1 - taxa);
  };

  const calcLinha = (l: LinhaLucro) => {
    const produto = state.produtos.find(p => p.id === l.produtoId);
    const cmv = produto?.cmv ?? 0;
    const venda = typeof l.vendaAtual === 'number' ? l.vendaAtual : 0;
    const valid = l.produtoId && venda > 0;
    if (!valid) return { cmv, lucro: null, pct: null, valid: false };
    const taxas = venda * (dnaTotal / 100);
    const lucro = venda - taxas - l.entrega - cmv;
    const pct = (lucro / venda) * 100;
    return { cmv, lucro, pct, valid: true };
  };

  const linhasValidas = linhas.map(l => ({ ...l, ...calcLinha(l) })).filter(l => l.valid);
  const mediaPct =
    linhasValidas.length > 0
      ? linhasValidas.reduce((s, l) => s + (l.pct ?? 0), 0) / linhasValidas.length
      : null;

  // Auto-salvar no estado global (persistido) quando as linhas mudam
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    const entradas: LucroAtualEntrada[] = linhas
      .filter(l => !!l.produtoId)
      .map(l => ({
        produtoId: l.produtoId,
        vendaAtual: typeof l.vendaAtual === 'number' ? l.vendaAtual : 0,
        entrega: l.entrega || undefined,
        ifoodPct: l.ifoodPct || undefined,
      }));

    dispatch({ type: 'SET_LUCROS_ATUAIS', payload: entradas });
  }, [linhas, dispatch]);

  const getSheets = () => {
    const rows = linhasExibidas
      .filter(l => l.produtoId)
      .map((l, idx) => {
        const produto = state.produtos.find(p => p.id === l.produtoId);
        const calc = calcLinha(l);
        return {
          item: idx + 1,
          produto: produto?.nome ?? '',
          vendaAtual: typeof l.vendaAtual === 'number' ? l.vendaAtual : 0,
          dna: dnaTotal / 100,
          ifood: (l.ifoodPct || 0) / 100,
          vendaIfood: precoIfood(l),
          entrega: l.entrega,
          cmv: calc.cmv,
          lucro: calc.valid ? calc.lucro : null,
          pct: calc.valid ? (calc.pct as number) / 100 : null,
        };
      });
    return [
      {
        name: 'Lucro Atual',
        columns: [
          { header: 'Item', key: 'item', type: 'number' as const },
          { header: 'Produto', key: 'produto', type: 'text' as const },
          { header: 'Valor de Venda Atual', key: 'vendaAtual', type: 'currency' as const },
          { header: 'DNA', key: 'dna', type: 'percent' as const },
          { header: 'Taxa iFood', key: 'ifood', type: 'percent' as const },
          { header: 'Valor de Venda iFood', key: 'vendaIfood', type: 'currency' as const },
          { header: 'Entrega', key: 'entrega', type: 'currency' as const },
          { header: 'CMV + Embalagem', key: 'cmv', type: 'currency' as const },
          { header: 'Lucro Atual', key: 'lucro', type: 'currency' as const },
          { header: 'Lucro/Prejuízo %', key: 'pct', type: 'percent' as const },
        ],
        rows,
      },
    ];
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Lucro Atual</h1>
          <p className="text-muted-foreground">Diagnóstico de lucro/prejuízo com base no preço de venda praticado hoje</p>
        </div>
        <ExportExcelButton fileName="Lucro_Atual" getSheets={getSheets} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Produtos Analisados</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{linhasValidas.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">DNA da Empresa</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{formatPercent(dnaTotal)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Média de Lucro/Prejuízo Atual</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold flex items-center gap-2 ${mediaPct !== null ? (mediaPct >= 0 ? 'text-green-600' : 'text-destructive') : 'text-muted-foreground'}`}>
              {mediaPct !== null ? (
                <>
                  {mediaPct >= 0 ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}
                  {formatPercent(mediaPct)}
                </>
              ) : (
                '-'
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Análise de Lucro por Produto
            </CardTitle>
            <Button onClick={addLinha} size="sm">
              <Plus className="h-4 w-4 mr-1" /> Adicionar Linha
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">Item</TableHead>
                  <TableHead>
                    <OrdemPorNomeBotao label="Produto" ordem={ordem} onChange={setOrdem} />
                  </TableHead>
                  <TableHead>Valor de Venda Atual (R$)</TableHead>
                  <TableHead>DNA (%)</TableHead>
                  <TableHead>Taxa iFood (%)</TableHead>
                  <TableHead title="Valor de venda com a taxa do iFood repassada: venda ÷ (1 − taxa)">Valor de Venda iFood (R$)</TableHead>
                  <TableHead>Entrega (R$)</TableHead>
                  <TableHead>CMV + Embalagem (R$)</TableHead>
                  <TableHead>Lucro Atual (R$)</TableHead>
                  <TableHead>Lucro/Prejuízo (%)</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {linhasExibidas.map((linha, idx) => {
                  const calc = calcLinha(linha);
                  // Produtos já usados em OUTRAS linhas não aparecem nesta lista
                  const outrosProdutoIds = new Set(
                    linhas.filter(l => l.id !== linha.id && !!l.produtoId).map(l => l.produtoId)
                  );
                  const produtosDisponiveis = produtosComFicha.filter(
                    p => !outrosProdutoIds.has(p.id)
                  );
                  return (
                    <TableRow key={linha.id} className={idx % 2 === 1 ? 'bg-muted/50' : ''}>
                      <TableCell className="font-medium">{idx + 1}</TableCell>
                      <TableCell>
                        <Select
                          value={linha.produtoId}
                          onValueChange={v => updateLinha(linha.id, 'produtoId', v)}
                        >
                          <SelectTrigger className="w-[200px]">
                            <SelectValue placeholder="Selecionar produto" />
                          </SelectTrigger>
                          <SelectContent>
                            {produtosDisponiveis.map(p => (
                              <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          step={0.01}
                          className="w-[130px]"
                          placeholder="0,00"
                          value={linha.vendaAtual === '' ? '' : linha.vendaAtual}
                          onChange={e => {
                            const val = e.target.value;
                            updateLinha(linha.id, 'vendaAtual', val === '' ? '' : Number(val));
                          }}
                        />
                      </TableCell>
                      <TableCell className="text-muted-foreground">{formatPercent(dnaTotal)}</TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          step={0.01}
                          className="w-[100px]"
                          placeholder="0"
                          value={linha.ifoodPct || ''}
                          onChange={e => updateLinha(linha.id, 'ifoodPct', Number(e.target.value) || 0)}
                        />
                      </TableCell>
                      <TableCell className="font-semibold">
                        {precoIfood(linha) != null ? formatBRL(precoIfood(linha)!) : '-'}
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          step={0.01}
                          className="w-[110px]"
                          placeholder="0,00"
                          value={linha.entrega || ''}
                          onChange={e => updateLinha(linha.id, 'entrega', Number(e.target.value) || 0)}
                        />
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {linha.produtoId ? formatBRL(calc.cmv) : '-'}
                      </TableCell>
                      <TableCell>
                        {calc.valid ? (
                          <span className={calc.lucro! >= 0 ? 'text-green-600 font-semibold' : 'text-destructive font-semibold'}>
                            {formatBRL(calc.lucro!)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {calc.valid ? (
                          <span className={calc.pct! >= 0 ? 'text-green-600 font-semibold' : 'text-destructive font-semibold'}>
                            {formatPercent(calc.pct!)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {linhas.length > 1 && (
                          <Button variant="ghost" size="icon" onClick={() => removeLinha(linha.id)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
