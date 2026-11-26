import { useEffect } from 'react';
import { useApp } from '@/contexts/AppContext';
import { useDraftState } from '@/hooks/useDraftState';
import { sortByName, compareNames } from '@/lib/alphabetical';
import { formatBRL, formatPercent } from '@/lib/formatters';
import { precoCombo, precoMinimo, pvAtualizado } from '@/lib/precos';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Trash2 } from 'lucide-react';
import type { Combo } from '@/types';
import ExportExcelButton from '@/components/ExportExcelButton';
import type { ExportSheet } from '@/lib/exportExcel';

interface ComboLocal {
  id: string;
  nome: string;
  produtos: { produtoId: string; quantidade: number }[];
  lucroEst: number;
  taxaIfood: number;
  entrega: number;
  cupom: number;
  desconto: number;
  precoEscolhido: number | null;
}

const PADRAO = { lucroEst: 10, taxaIfood: 19, entrega: 5, cupom: 0, desconto: 10, precoEscolhido: null };
const centavos = (v: number) => Math.round(v * 100) / 100;

/** Combo salvo → combo editável; parâmetros ausentes (combos antigos) vêm de `anterior` ou do padrão. */
const comboToLocal = (c: Combo, anterior?: ComboLocal): ComboLocal => ({
  id: c.id,
  nome: c.nome,
  produtos: c.produtos,
  lucroEst: c.lucroEst ?? anterior?.lucroEst ?? PADRAO.lucroEst,
  taxaIfood: c.taxaIfood ?? anterior?.taxaIfood ?? PADRAO.taxaIfood,
  entrega: c.entrega ?? anterior?.entrega ?? PADRAO.entrega,
  cupom: c.cupom ?? anterior?.cupom ?? PADRAO.cupom,
  desconto: c.desconto ?? anterior?.desconto ?? PADRAO.desconto,
  precoEscolhido: c.precoEscolhido ?? null,
});

const localToCombo = (c: ComboLocal): Omit<Combo, 'cmvTotal'> => ({
  id: c.id, nome: c.nome, produtos: c.produtos,
  lucroEst: c.lucroEst, taxaIfood: c.taxaIfood, entrega: c.entrega, cupom: c.cupom,
  desconto: c.desconto, precoEscolhido: c.precoEscolhido ?? null,
});

interface Oferta { de: number; por: number; economia: number; economiaPct: number; lucro: number; lucroPct: number }

function DePor({ oferta: o, ifood }: { oferta: Oferta; ifood: number | null }) {
  const temDesconto = o.por < o.de;
  return (
    <>
      <p className="text-sm">
        De <s className="text-muted-foreground">{formatBRL(o.de)}</s> por <strong className="text-lg text-primary">{formatBRL(o.por)}</strong>
      </p>
      <p className="text-xs text-muted-foreground">
        {temDesconto ? <>Cliente economiza {formatBRL(o.economia)} ({formatPercent(o.economiaPct)})</> : 'Sem desconto: não fica mais barato que os avulsos'}
      </p>
      <p className={`text-xs font-medium ${o.lucro >= 0 ? 'text-green-600' : 'text-destructive'}`}>
        {o.lucro >= 0 ? 'Seu lucro' : 'Prejuízo'}: {formatBRL(Math.abs(o.lucro))} ({formatPercent(Math.abs(o.lucroPct))})
      </p>
      {ifood != null && <p className="text-xs text-muted-foreground">No iFood: {formatBRL(ifood)}</p>}
    </>
  );
}

export default function Combos() {
  const { state, dispatch, dnaTotal } = useApp();
  const produtosDisponiveis = sortByName(state.produtos.filter(p => p.cmv > 0));

  // Preço unitário de cada produto vendido sozinho: PV (tela Preço de Venda) e
  // preço praticado (tela Lucro Atual), para comparar com o preço do combo.
  const precosAvulsos = (produtoId: string) => {
    const prod = state.produtos.find(p => p.id === produtoId);
    const pv = state.precosProdutos.find(p => p.produtoId === produtoId);
    const atual = state.lucrosAtuais.find(l => l.produtoId === produtoId);
    return {
      pv: prod && pv && pv.lucroEstimado > 0 ? pvAtualizado(prod.cmv, dnaTotal, pv.lucroEstimado) : null,
      atual: atual && atual.vendaAtual > 0 ? atual.vendaAtual : null,
    };
  };
  const somaAvulsos = (produtos: ComboLocal['produtos'], campo: 'pv' | 'atual') => {
    const valores = produtos.filter(p => p.produtoId).map(p => {
      const v = precosAvulsos(p.produtoId)[campo];
      return v == null ? null : v * p.quantidade;
    });
    // Só soma quando todos os produtos têm preço; senão o total enganaria
    return valores.length > 0 && valores.every(v => v != null) ? valores.reduce((a, v) => a + v!, 0) : null;
  };

  const semPreco = (produtos: ComboLocal['produtos'], campo: 'pv' | 'atual') => [...new Set(
    produtos.filter(p => p.produtoId && precosAvulsos(p.produtoId)[campo] == null)
      .map(p => state.produtos.find(x => x.id === p.produtoId)?.nome ?? 'produto excluído'))];

  /** "De … por …" do combo: pelos avulsos no preço atual, no PV e no preço escolhido. */
  const dePor = (c: ComboLocal, cmv: number) => {
    const desconto = Math.min(Math.max(c.desconto, 0), 100) / 100;
    const por = (de: number | null) => (de == null ? null : centavos(de * (1 - desconto)));
    const atual = somaAvulsos(c.produtos, 'atual');
    const pv = somaAvulsos(c.produtos, 'pv');
    const oferta = (de: number | null, valor: number | null) =>
      de == null || valor == null ? null : { de, por: valor, ...precoCombo(de, valor, cmv, dnaTotal) };
    return {
      atual: oferta(atual, por(atual)),
      pv: oferta(pv, por(pv)),
      // O "de" do preço escolhido é o preço praticado hoje; sem ele, o PV
      escolhido: c.precoEscolhido ? oferta(atual ?? pv, c.precoEscolhido) : null,
      baseEscolhido: atual != null ? 'preço atual' : 'PV',
      minimo: cmv > 0 ? precoMinimo(cmv, dnaTotal) : null,
    };
  };

  const [combos, setCombos] = useDraftState<ComboLocal[]>('combos-edicao', () =>
    state.combos.map(c => comboToLocal(c))
  );

  // O rascunho fica no navegador; se a conta foi alterada em outro acesso (ex.: o admin),
  // os combos salvos mandam e o rascunho é refeito a partir deles.
  useEffect(() => {
    const doRascunho = new Map(combos.map(c => [c.id, c]));
    const salvos = state.combos.map(c => comboToLocal(c, doRascunho.get(c.id)));
    if (JSON.stringify(salvos.map(localToCombo)) === JSON.stringify(combos.map(localToCombo))) {
      // Combos gravados antes de os parâmetros serem salvos: grava os do rascunho uma vez
      if (state.combos.some(c => c.lucroEst === undefined)) persist(combos);
      return;
    }
    setCombos(salvos);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.combos]);

  const persist = (updated: ComboLocal[]) => {
    setCombos(updated);
    const payload: Combo[] = updated.map(c => {
      const cmvTotal = c.produtos.reduce((acc, p) => {
        const prod = state.produtos.find(pr => pr.id === p.produtoId);
        return acc + (prod?.cmv || 0) * p.quantidade;
      }, 0);
      return { ...localToCombo(c), cmvTotal };
    });
    dispatch({ type: 'SET_COMBOS', payload });
  };

  const addCombo = () => {
    persist([...combos, { id: crypto.randomUUID(), nome: '', produtos: [], ...PADRAO }]);
  };

  const removeCombo = (id: string) => persist(combos.filter(c => c.id !== id));

  const updateCombo = (id: string, upd: Partial<ComboLocal>) => {
    persist(combos.map(c => c.id === id ? { ...c, ...upd } : c));
  };

  const addProduto = (comboId: string) => {
    persist(combos.map(c => c.id === comboId ? { ...c, produtos: [...c.produtos, { produtoId: '', quantidade: 1 }] } : c));
  };

  const updateProduto = (comboId: string, idx: number, upd: Partial<{ produtoId: string; quantidade: number }>) => {
    persist(combos.map(c => c.id === comboId ? { ...c, produtos: c.produtos.map((p, i) => i === idx ? { ...p, ...upd } : p) } : c));
  };

  const removeProduto = (comboId: string, idx: number) => {
    persist(combos.map(c => c.id === comboId ? { ...c, produtos: c.produtos.filter((_, i) => i !== idx) } : c));
  };

  const combosOrdenados = [...combos].sort((a, b) => a.nome.trim() && b.nome.trim() ? compareNames(a.nome, b.nome) : a.nome.trim() ? -1 : b.nome.trim() ? 1 : 0);

  const getSheets = (): ExportSheet[] => {
    const combosRows = combosOrdenados.map(c => {
      const dna = dnaTotal / 100;
      const lucro = c.lucroEst / 100;
      const ifood = c.taxaIfood / 100;
      const cmvTotal = c.produtos.reduce((acc, p) => {
        const prod = state.produtos.find(pr => pr.id === p.produtoId);
        return acc + (prod?.cmv || 0) * p.quantidade;
      }, 0);
      const qtdTotal = c.produtos.reduce((acc, p) => acc + p.quantidade, 0);
      const pvInvalid = dna + lucro >= 1;
      const ifoodInvalid = ifood >= 1;
      const pv = pvInvalid || cmvTotal === 0 ? null : cmvTotal / (1 - dna - lucro);
      const pvIfood = pv == null || ifoodInvalid ? null : ((pv + c.entrega) / (1 - ifood)) + c.cupom;
      const ofertas = dePor(c, cmvTotal);
      return {
        nome: c.nome,
        qtdProdutos: qtdTotal,
        dna,
        lucroEstimado: lucro,
        cmvTotal,
        precoVenda: pv,
        taxaIfood: ifood,
        entrega: c.entrega,
        precoIfood: pvIfood,
        cupom: c.cupom,
        desconto: c.desconto / 100,
        deAtual: ofertas.atual?.de ?? null,
        porAtual: ofertas.atual?.por ?? null,
        dePv: ofertas.pv?.de ?? null,
        porPv: ofertas.pv?.por ?? null,
        precoEscolhido: c.precoEscolhido,
        minimo: ofertas.minimo,
      };
    });

    const produtosRows = combosOrdenados.flatMap(c =>
      c.produtos.map(cp => {
        const prod = state.produtos.find(p => p.id === cp.produtoId);
        const avulso = precosAvulsos(cp.produtoId);
        return {
          combo: c.nome,
          produto: prod?.nome ?? '',
          quantidade: cp.quantidade,
          cmv: (prod?.cmv || 0) * cp.quantidade,
          pv: avulso.pv == null ? null : avulso.pv * cp.quantidade,
          atual: avulso.atual == null ? null : avulso.atual * cp.quantidade,
        };
      })
    );

    return [
      {
        name: 'Combos',
        columns: [
          { header: 'Nome do Combo', key: 'nome', type: 'text' },
          { header: 'Qtd. Produtos', key: 'qtdProdutos', type: 'number' },
          { header: 'DNA (%)', key: 'dna', type: 'percent' },
          { header: 'Lucro Estimado (%)', key: 'lucroEstimado', type: 'percent' },
          { header: 'Custo do Combo (R$)', key: 'cmvTotal', type: 'currency' },
          { header: 'Preço de Venda (R$)', key: 'precoVenda', type: 'currency' },
          { header: 'Taxa iFood (%)', key: 'taxaIfood', type: 'percent' },
          { header: 'Entrega (R$)', key: 'entrega', type: 'currency' },
          { header: 'PV iFood (R$)', key: 'precoIfood', type: 'currency' },
          { header: 'Cupom (R$)', key: 'cupom', type: 'currency' },
          { header: 'Desconto do combo (%)', key: 'desconto', type: 'percent' },
          { header: 'De (preço atual)', key: 'deAtual', type: 'currency' },
          { header: 'Por (preço atual)', key: 'porAtual', type: 'currency' },
          { header: 'De (PV)', key: 'dePv', type: 'currency' },
          { header: 'Por (PV)', key: 'porPv', type: 'currency' },
          { header: 'Preço escolhido (R$)', key: 'precoEscolhido', type: 'currency' },
          { header: 'Menor preço sem prejuízo (R$)', key: 'minimo', type: 'currency' },
        ],
        rows: combosRows,
      },
      {
        name: 'Produtos dos Combos',
        columns: [
          { header: 'Combo', key: 'combo', type: 'text' },
          { header: 'Produto', key: 'produto', type: 'text' },
          { header: 'Quantidade', key: 'quantidade', type: 'number' },
          { header: 'CMV + Embalagem (R$)', key: 'cmv', type: 'currency' },
          { header: 'Preço de Venda PV (R$)', key: 'pv', type: 'currency' },
          { header: 'Preço Atual (R$)', key: 'atual', type: 'currency' },
        ],
        rows: produtosRows,
      },
    ];
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Gestão de Combos</h1>
          <p className="text-muted-foreground">Monte combos promocionais e calcule o preço ideal de venda</p>
        </div>
        <ExportExcelButton fileName="Combos" getSheets={getSheets} />
      </div>
      <div className="flex justify-end">
        <Button onClick={addCombo}><Plus className="h-4 w-4 mr-1" />Novo Combo</Button>
      </div>

      <div className="grid gap-6">
        {combosOrdenados.map(c => {
          const dna = dnaTotal / 100;
          const lucro = c.lucroEst / 100;
          const ifood = c.taxaIfood / 100;

          const cmvTotal = c.produtos.reduce((acc, p) => {
            const prod = state.produtos.find(pr => pr.id === p.produtoId);
            return acc + (prod?.cmv || 0) * p.quantidade;
          }, 0);

          const qtdTotal = c.produtos.reduce((acc, p) => acc + p.quantidade, 0);

          const pvInvalid = dna + lucro >= 1;
          const ifoodInvalid = ifood >= 1;
          const pv = pvInvalid || cmvTotal === 0 ? null : cmvTotal / (1 - dna - lucro);
          const pvIfood = pv == null || ifoodInvalid ? null : ((pv + c.entrega) / (1 - ifood)) + c.cupom;

          return (
            <Card key={c.id}>
              <CardContent className="p-6 space-y-4">
                {/* Header grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-3">
                  <div>
                    <Label className="text-xs text-muted-foreground">Nome do Combo</Label>
                    <Input value={c.nome} onChange={e => updateCombo(c.id, { nome: e.target.value })} placeholder="Ex: X-Burguer + Coca" />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Qtd. Produtos do Combo</Label>
                    <p className="h-10 flex items-center text-sm font-medium text-muted-foreground">{qtdTotal}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">DNA (%)</Label>
                    <p className="h-10 flex items-center text-sm font-medium text-muted-foreground">{formatPercent(dnaTotal)}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Lucro Estimado (%)</Label>
                    <Input type="number" value={c.lucroEst} onChange={e => updateCombo(c.id, { lucroEst: parseFloat(e.target.value) || 0 })} />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Custo do Combo | Preço de Venda (R$)</Label>
                    {pvInvalid
                      ? <p className="h-10 flex items-center text-sm font-semibold text-destructive">Percentual inválido</p>
                      : <p className="h-10 flex items-center text-sm font-bold text-primary">{pv != null ? formatBRL(pv) : '-'}</p>
                    }
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Taxa iFood (%)</Label>
                    <Input type="number" value={c.taxaIfood} onChange={e => updateCombo(c.id, { taxaIfood: parseFloat(e.target.value) || 0 })} />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Entrega (R$)</Label>
                    <Input type="number" value={c.entrega} onChange={e => updateCombo(c.id, { entrega: parseFloat(e.target.value) || 0 })} />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Custo do Combo | PV iFood (R$)</Label>
                    {ifoodInvalid
                      ? <p className="h-10 flex items-center text-sm font-semibold text-destructive">Percentual inválido</p>
                      : <p className="h-10 flex items-center text-sm font-bold text-primary">{pvIfood != null ? formatBRL(pvIfood) : '-'}</p>
                    }
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Cupom (R$)</Label>
                    <Input type="number" value={c.cupom} onChange={e => updateCombo(c.id, { cupom: parseFloat(e.target.value) || 0 })} />
                  </div>
                </div>

                {/* Products grade */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <Label className="font-semibold">Produtos do Combo</Label>
                    <Button variant="outline" size="sm" onClick={() => addProduto(c.id)}><Plus className="h-3 w-3 mr-1" />Adicionar Produto</Button>
                  </div>
                  <div className="rounded-md border overflow-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Produto</TableHead>
                          <TableHead className="w-28">Quantidade</TableHead>
                          <TableHead className="w-40">CMV + Embalagem (R$)</TableHead>
                          <TableHead className="w-40" title="Preço sugerido na tela Preço de Venda (PV), vezes a quantidade">Preço de Venda PV (R$)</TableHead>
                          <TableHead className="w-40" title="Preço praticado hoje, da tela Lucro Atual, vezes a quantidade">Preço Atual (R$)</TableHead>
                          <TableHead className="w-12"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {c.produtos.length === 0 && (
                          <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-6">Nenhum produto adicionado</TableCell></TableRow>
                        )}
                        {c.produtos.map((cp, idx) => {
                          const prod = state.produtos.find(p => p.id === cp.produtoId);
                          const cmvLinha = (prod?.cmv || 0) * cp.quantidade;
                          const avulso = prod ? precosAvulsos(cp.produtoId) : { pv: null, atual: null };
                          return (
                            <TableRow key={idx} className={idx % 2 === 1 ? 'bg-muted/40' : ''}>
                              <TableCell>
                                <Select value={cp.produtoId} onValueChange={v => updateProduto(c.id, idx, { produtoId: v })}>
                                  <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                                  <SelectContent>{produtosDisponiveis.map(pr => <SelectItem key={pr.id} value={pr.id}>{pr.nome}</SelectItem>)}</SelectContent>
                                </Select>
                              </TableCell>
                              <TableCell>
                                <Input type="number" min={1} value={cp.quantidade} onChange={e => updateProduto(c.id, idx, { quantidade: parseInt(e.target.value) || 1 })} />
                              </TableCell>
                              <TableCell className="text-muted-foreground font-medium">{prod ? formatBRL(cmvLinha) : '-'}</TableCell>
                              <TableCell className="font-medium">{avulso.pv != null ? formatBRL(avulso.pv * cp.quantidade) : '-'}</TableCell>
                              <TableCell className="font-medium">{avulso.atual != null ? formatBRL(avulso.atual * cp.quantidade) : '-'}</TableCell>
                              <TableCell>
                                <Button variant="ghost" size="icon" onClick={() => removeProduto(c.id, idx)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                  {c.produtos.length > 0 && (() => {
                    const somaPv = somaAvulsos(c.produtos, 'pv');
                    const somaAtual = somaAvulsos(c.produtos, 'atual');
                    return (
                      <div className="text-sm text-right mt-1 text-muted-foreground flex flex-wrap justify-end gap-x-6 gap-y-1">
                        <span>Custo Base do Combo: <span className="font-semibold text-foreground">{formatBRL(cmvTotal)}</span></span>
                        <span title="Quanto custariam os produtos comprados separados, pelo PV">Avulsos no PV: <span className="font-semibold text-foreground">{somaPv != null ? formatBRL(somaPv) : '-'}</span></span>
                        <span title="Quanto custariam os produtos comprados separados, pelo preço praticado hoje">Avulsos no Preço Atual: <span className="font-semibold text-foreground">{somaAtual != null ? formatBRL(somaAtual) : '-'}</span></span>
                      </div>
                    );
                  })()}
                </div>

                {c.produtos.some(p => p.produtoId) && (() => {
                  const o = dePor(c, cmvTotal);
                  const noIfood = (v: number) => (c.taxaIfood > 0 && !ifoodInvalid ? (v + c.entrega) / (1 - ifood) + c.cupom : null);
                  const opcoes = [
                    { titulo: 'Pelo preço atual', oferta: o.atual, falta: semPreco(c.produtos, 'atual'), tela: 'Lucro Atual' },
                    { titulo: 'Pelo PV', oferta: o.pv, falta: semPreco(c.produtos, 'pv'), tela: 'Preço de Venda (PV)' },
                  ];
                  return (
                    <div className="rounded-md border p-4 space-y-4">
                      <div className="flex flex-wrap items-end justify-between gap-4">
                        <div>
                          <p className="font-semibold text-sm">Preço do combo: de / por</p>
                          <p className="text-xs text-muted-foreground">
                            O desconto é sobre a soma dos produtos avulsos.
                            {o.minimo != null && <> Menor preço sem prejuízo: <strong className="text-foreground">{formatBRL(o.minimo)}</strong></>}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-4">
                          <div className="w-40">
                            <Label className="text-xs text-muted-foreground">Desconto do combo (%)</Label>
                            <Input type="number" min={0} max={100} value={c.desconto} onChange={e => updateCombo(c.id, { desconto: parseFloat(e.target.value) || 0 })} />
                          </div>
                          <div className="w-40">
                            <Label className="text-xs text-muted-foreground">Preço escolhido (R$)</Label>
                            <Input type="number" min={0} step="0.01" placeholder="Ex: 59,90" value={c.precoEscolhido ?? ''} onChange={e => updateCombo(c.id, { precoEscolhido: parseFloat(e.target.value) || null })} />
                          </div>
                        </div>
                      </div>
                      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                        {opcoes.map(op => (
                          <div key={op.titulo} className="rounded-md bg-muted/40 p-3 space-y-1">
                            <p className="text-xs font-medium text-muted-foreground">{op.titulo}</p>
                            {op.oferta ? (<>
                              <DePor oferta={op.oferta} ifood={noIfood(op.oferta.por)} />
                              <Button variant="outline" size="sm" className="h-7 text-xs mt-1" disabled={!(op.oferta.por > 0)} onClick={() => updateCombo(c.id, { precoEscolhido: op.oferta!.por })}>Usar este preço</Button>
                            </>) : (
                              <p className="text-sm text-muted-foreground">Falta o preço na tela {op.tela}: {op.falta.join(', ')}</p>
                            )}
                          </div>
                        ))}
                        {o.escolhido && (
                          <div className="rounded-md border border-primary p-3 space-y-1 md:col-span-2 lg:col-span-1">
                            <p className="text-xs font-medium text-primary">Preço escolhido (de: {o.baseEscolhido})</p>
                            <DePor oferta={o.escolhido} ifood={noIfood(o.escolhido.por)} />
                            <Button variant="ghost" size="sm" className="h-7 text-xs mt-1 px-2" onClick={() => updateCombo(c.id, { precoEscolhido: null })}>Limpar</Button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                <div className="flex justify-end">
                  <Button variant="destructive" size="sm" onClick={() => removeCombo(c.id)}><Trash2 className="h-4 w-4 mr-1" />Excluir Combo</Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {combos.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <p>Nenhum combo criado. Clique em "Novo Combo" para começar.</p>
        </div>
      )}
    </div>
  );
}
