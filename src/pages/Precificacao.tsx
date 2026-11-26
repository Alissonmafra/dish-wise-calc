import { useState, useEffect, useCallback, useRef } from 'react';
import { useApp } from '@/contexts/AppContext';
import { useDraftState } from '@/hooks/useDraftState';
import { sortByName } from '@/lib/alphabetical';
import { OrdemPorNomeBotao, ordenarPorNome, type OrdemNome } from '@/components/OrdemPorNome';
import { formatBRL, formatPercent } from '@/lib/formatters';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Trash2, DollarSign, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { PrecoProduto } from '@/types';
import ExportExcelButton from '@/components/ExportExcelButton';
import type { ExportSheet } from '@/lib/exportExcel';

interface LinhaPV {
  id: string;
  produtoId: string;
  lucroEstimado: number | '';
  ifoodPct: number | '';
  entrega: number | '';
  cupom: number | '';
  lucroFantasma: number | '';
  cupomFantasma: number | '';
}

const emptyLinha = (): LinhaPV => ({
  id: crypto.randomUUID(),
  produtoId: '',
  lucroEstimado: '',
  ifoodPct: '',
  entrega: '',
  cupom: '',
  lucroFantasma: '',
  cupomFantasma: '',
});

const num = (v: number | ''): number => (v === '' ? 0 : v);

// Só as entradas digitadas (o PV é recalculado), para comparar o rascunho com o salvo
const assinaturaPrecos = (precos: PrecoProduto[]) => JSON.stringify(
  precos.map(p => [p.produtoId, p.lucroEstimado || 0, p.ifoodPct || 0, p.entrega || 0, p.cupom || 0, p.lucroFantasmaInput || 0, p.cupomFantasma || 0])
);

/** Converte PrecoProduto salvo → LinhaPV editável */
function precoToLinha(pp: PrecoProduto): LinhaPV {
  return {
    id: crypto.randomUUID(),
    produtoId: pp.produtoId,
    lucroEstimado: pp.lucroEstimado || '',
    ifoodPct: pp.ifoodPct ?? '',
    entrega: pp.entrega ?? '',
    cupom: pp.cupom ?? '',
    lucroFantasma: pp.lucroFantasmaInput ?? '',
    cupomFantasma: pp.cupomFantasma ?? '',
  };
}

export default function Precificacao() {
  const { state, dnaTotal, dispatch } = useApp();
  const produtosComFicha = sortByName(state.produtos.filter(p => p.cmv > 0));
  const isInitialMount = useRef(true);

  // Hidratar linhas a partir de precosProdutos salvos
  const [linhas, setLinhas] = useDraftState<LinhaPV[]>('precificacao-linhas', () => {
    if (state.precosProdutos.length > 0) {
      return state.precosProdutos.map(precoToLinha);
    }
    return [emptyLinha()];
  });

  const [savedFeedback, setSavedFeedback] = useState(false);
  // Ordem só de exibição: a sequência salva das linhas não muda
  const [ordem, setOrdem] = useState<OrdemNome>('lancamento');

  const addLinha = () => setLinhas(prev => [...prev, emptyLinha()]);
  const removeLinha = (id: string) => setLinhas(prev => prev.filter(l => l.id !== id));
  const updateLinha = (id: string, field: keyof LinhaPV, value: string | number) =>
    setLinhas(prev => prev.map(l => (l.id === id ? { ...l, [field]: value } : l)));

  const calcLinha = useCallback((l: LinhaPV) => {
    const produto = state.produtos.find(p => p.id === l.produtoId);
    const cmv = produto?.cmv ?? 0;
    const dna = dnaTotal / 100;
    const lucroEst = num(l.lucroEstimado) / 100;
    const ifood = num(l.ifoodPct) / 100;
    const entrega = num(l.entrega);
    const cupom = num(l.cupom);
    const lucroFant = num(l.lucroFantasma) / 100;
    const cupomFant = num(l.cupomFantasma);

    const hasProduto = !!l.produtoId;
    const hasLucro = l.lucroEstimado !== '' && l.lucroEstimado > 0;
    const hasLucroFant = l.lucroFantasma !== '' && num(l.lucroFantasma) > 0;

    const pvInvalid = dna + lucroEst >= 1;
    const ifoodInvalid = ifood >= 1;
    const fantInvalid = dna + lucroFant >= 1;

    let pv: number | null = null;
    if (hasProduto && hasLucro) {
      pv = pvInvalid ? null : cmv / (1 - dna - lucroEst);
    }

    let pvIfood: number | null = null;
    if (pv !== null && !ifoodInvalid) {
      pvIfood = ((pv + entrega) / (1 - ifood)) + cupom;
    }

    let pvFant: number | null = null;
    if (hasProduto && hasLucroFant) {
      pvFant = fantInvalid ? null : cmv / (1 - dna - lucroFant);
    }

    let pvIfoodFant: number | null = null;
    if (pvFant !== null && !ifoodInvalid) {
      pvIfoodFant = ((pvFant + entrega) / (1 - ifood)) + cupomFant;
    }

    return { cmv, pv, pvIfood, pvFant, pvIfoodFant, pvInvalid, ifoodInvalid, fantInvalid, hasProduto, hasLucro, hasLucroFant };
  }, [state.produtos, dnaTotal]);

  /** Monta lista de PrecoProduto a partir das linhas atuais */
  const buildPrecos = useCallback((): PrecoProduto[] => {
    return linhas
      .map(l => {
        const c = calcLinha(l);
        if (!c.hasProduto || c.pv === null) return null;
        return {
          produtoId: l.produtoId,
          lucroEstimado: num(l.lucroEstimado),
          precoVenda: c.pv,
          precoIfood: c.pvIfood,
          precoFantasma: c.pvFant,
          precoIfoodFantasma: c.pvIfoodFant,
          // Salvar inputs para hidratação futura
          ifoodPct: num(l.ifoodPct) || undefined,
          entrega: num(l.entrega) || undefined,
          cupom: num(l.cupom) || undefined,
          lucroFantasmaInput: num(l.lucroFantasma) || undefined,
          cupomFantasma: num(l.cupomFantasma) || undefined,
        } as PrecoProduto;
      })
      .filter(Boolean) as PrecoProduto[];
  }, [linhas, calcLinha]);

  // Auto-salvar preços no estado global quando linhas mudam
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    // A tela tem todos os preços salvos (o rascunho é refeito quando a lista salva muda),
    // então ela é a lista inteira — e excluir uma linha exclui o preço.
    const precos = buildPrecos();
    dispatch({ type: 'SET_PRECOS_PRODUTOS', payload: precos });

    if (precos.length > 0) {
      setSavedFeedback(true);
      const t = setTimeout(() => setSavedFeedback(false), 2000);
      return () => clearTimeout(t);
    }
    // Só edições na tela gravam: com buildPrecos nas dependências, uma alteração vinda de
    // outro acesso dispararia este efeito com o rascunho velho e gravaria por cima dela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linhas]);

  // O rascunho fica no navegador; se a conta foi alterada em outro acesso (ex.: o admin),
  // a lista salva manda e o rascunho é refeito a partir dela.
  useEffect(() => {
    if (assinaturaPrecos(buildPrecos()) === assinaturaPrecos(state.precosProdutos)) return;
    setLinhas(state.precosProdutos.length > 0 ? state.precosProdutos.map(precoToLinha) : [emptyLinha()]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.precosProdutos]);

  // Médias
  const linhasExibidas = ordenarPorNome(
    linhas, ordem, l => state.produtos.find(p => p.id === l.produtoId)?.nome ?? ''
  );
  const linhasCalc = linhasExibidas.map(l => ({ ...l, calc: calcLinha(l) }));
  const lucrosValidos = linhasCalc.filter(l => l.lucroEstimado !== '' && num(l.lucroEstimado) > 0);
  const mediaLucro = lucrosValidos.length > 0
    ? lucrosValidos.reduce((s, l) => s + num(l.lucroEstimado), 0) / lucrosValidos.length
    : null;
  const fantValidos = linhasCalc.filter(l => l.lucroFantasma !== '' && num(l.lucroFantasma) > 0);
  const mediaFant = fantValidos.length > 0
    ? fantValidos.reduce((s, l) => s + num(l.lucroFantasma), 0) / fantValidos.length
    : null;

  const renderAuto = (value: number | null, invalid: boolean, show: boolean) => {
    if (!show) return <span className="text-muted-foreground">-</span>;
    if (invalid) return (
      <span className="text-destructive flex items-center gap-1 text-xs">
        <AlertTriangle className="h-3 w-3" /> Inválido
      </span>
    );
    if (value === null) return <span className="text-muted-foreground">-</span>;
    return <span className="font-semibold">{formatBRL(value)}</span>;
  };

  const getSheets = useCallback((): ExportSheet[] => {
    const rows = linhasCalc
      .filter(l => l.calc.hasProduto)
      .map(l => {
        const produto = state.produtos.find(p => p.id === l.produtoId);
        return {
          produto: produto?.nome ?? '',
          cmv: l.calc.cmv,
          dna: dnaTotal / 100,
          lucroEstimado: num(l.lucroEstimado) / 100,
          pv: l.calc.pv,
          ifoodPct: num(l.ifoodPct) / 100,
          entrega: num(l.entrega),
          pvIfood: l.calc.pvIfood,
          cupom: num(l.cupom),
          lucroFantasma: num(l.lucroFantasma) / 100,
          pvFantasma: l.calc.pvFant,
          pvIfoodFantasma: l.calc.pvIfoodFant,
          cupomFantasma: num(l.cupomFantasma),
        };
      });
    return [{
      name: 'Precificacao',
      columns: [
        { header: 'Produto', key: 'produto', type: 'text' },
        { header: 'CMV + Emb. (R$)', key: 'cmv', type: 'currency' },
        { header: 'DNA (%)', key: 'dna', type: 'percent' },
        { header: 'Lucro Est. (%)', key: 'lucroEstimado', type: 'percent' },
        { header: 'PV (R$)', key: 'pv', type: 'currency' },
        { header: 'iFood (%)', key: 'ifoodPct', type: 'percent' },
        { header: 'Entrega (R$)', key: 'entrega', type: 'currency' },
        { header: 'PV iFood (R$)', key: 'pvIfood', type: 'currency' },
        { header: 'Cupom (R$)', key: 'cupom', type: 'currency' },
        { header: 'Lucro Fant. (%)', key: 'lucroFantasma', type: 'percent' },
        { header: 'PV Fant. (R$)', key: 'pvFantasma', type: 'currency' },
        { header: 'PV iFood Fant. (R$)', key: 'pvIfoodFantasma', type: 'currency' },
        { header: 'Cupom Fant. (R$)', key: 'cupomFantasma', type: 'currency' },
      ],
      rows,
    }];
  }, [linhasCalc, state.produtos, dnaTotal]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Preço de Venda (PV)</h1>
          <p className="text-muted-foreground">Calcule o preço ideal de venda para cardápio, iFood e cardápio fantasma</p>
        </div>
        <ExportExcelButton fileName="Precificacao" getSheets={getSheets} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
            <CardTitle className="text-sm font-medium text-muted-foreground">Média Lucro Estimado</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">
              {mediaLucro !== null ? formatPercent(mediaLucro) : '-'}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Média Lucro Cardápio Fantasma</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">
              {mediaFant !== null ? formatPercent(mediaFant) : '-'}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Simulador de Preço de Venda
            </CardTitle>
            <div className="flex items-center gap-2">
              {savedFeedback && (
                <span className="text-xs text-green-600 flex items-center gap-1 animate-in fade-in">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Preços salvos
                </span>
              )}
              <Button onClick={addLinha} size="sm">
                <Plus className="h-4 w-4 mr-1" /> Adicionar Linha
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">Item</TableHead>
                  <TableHead>
                    <OrdemPorNomeBotao label="Produto" ordem={ordem} onChange={setOrdem} />
                  </TableHead>
                  <TableHead>CMV + Emb. (R$)</TableHead>
                  <TableHead>DNA (%)</TableHead>
                  <TableHead>Lucro Est. (%)</TableHead>
                  <TableHead>PV (R$)</TableHead>
                  <TableHead>iFood (%)</TableHead>
                  <TableHead>Entrega (R$)</TableHead>
                  <TableHead>PV iFood (R$)</TableHead>
                  <TableHead>Cupom (R$)</TableHead>
                  <TableHead>Lucro Fant. (%)</TableHead>
                  <TableHead>PV Fant. (R$)</TableHead>
                  <TableHead>PV iFood Fant. (R$)</TableHead>
                  <TableHead>Cupom Fant. (R$)</TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {linhasExibidas.map((linha, idx) => {
                  const c = calcLinha(linha);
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
                        <Select value={linha.produtoId} onValueChange={v => updateLinha(linha.id, 'produtoId', v)}>
                          <SelectTrigger className="min-w-[220px] font-medium">
                            <SelectValue placeholder="Selecionar" />
                          </SelectTrigger>
                          <SelectContent>
                            {produtosDisponiveis.map(p => (
                              <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{c.hasProduto ? formatBRL(c.cmv) : '-'}</TableCell>
                      <TableCell className="text-muted-foreground">{formatPercent(dnaTotal)}</TableCell>
                      <TableCell>
                        <Input type="number" min={0} step={0.1} className="w-[80px]" placeholder="%" value={linha.lucroEstimado === '' ? '' : linha.lucroEstimado} onChange={e => updateLinha(linha.id, 'lucroEstimado', e.target.value === '' ? '' : Number(e.target.value))} />
                      </TableCell>
                      <TableCell>{renderAuto(c.pv, c.pvInvalid, c.hasProduto && c.hasLucro)}</TableCell>
                      <TableCell>
                        <Input type="number" min={0} step={0.1} className="w-[80px]" placeholder="%" value={linha.ifoodPct === '' ? '' : linha.ifoodPct} onChange={e => updateLinha(linha.id, 'ifoodPct', e.target.value === '' ? '' : Number(e.target.value))} />
                      </TableCell>
                      <TableCell>
                        <Input type="number" min={0} step={0.01} className="w-[90px]" placeholder="0,00" value={linha.entrega === '' ? '' : linha.entrega} onChange={e => updateLinha(linha.id, 'entrega', e.target.value === '' ? '' : Number(e.target.value))} />
                      </TableCell>
                      <TableCell>{renderAuto(c.pvIfood, c.ifoodInvalid, c.pv !== null)}</TableCell>
                      <TableCell>
                        <Input type="number" min={0} step={0.01} className="w-[90px]" placeholder="0,00" value={linha.cupom === '' ? '' : linha.cupom} onChange={e => updateLinha(linha.id, 'cupom', e.target.value === '' ? '' : Number(e.target.value))} />
                      </TableCell>
                      <TableCell>
                        <Input type="number" min={0} step={0.1} className="w-[80px]" placeholder="%" value={linha.lucroFantasma === '' ? '' : linha.lucroFantasma} onChange={e => updateLinha(linha.id, 'lucroFantasma', e.target.value === '' ? '' : Number(e.target.value))} />
                      </TableCell>
                      <TableCell>{renderAuto(c.pvFant, c.fantInvalid, c.hasProduto && c.hasLucroFant)}</TableCell>
                      <TableCell>{renderAuto(c.pvIfoodFant, c.ifoodInvalid, c.pvFant !== null)}</TableCell>
                      <TableCell>
                        <Input type="number" min={0} step={0.01} className="w-[90px]" placeholder="0,00" value={linha.cupomFantasma === '' ? '' : linha.cupomFantasma} onChange={e => updateLinha(linha.id, 'cupomFantasma', e.target.value === '' ? '' : Number(e.target.value))} />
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
