import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useApp } from '@/contexts/AppContext';
import {
  BASES, MODALIDADES, PLATAFORMAS, REFERENCIA_DATA, SEM_REFERENCIA, TAXAS, TAXAS_REFERENCIA, atualizarConfig, chaveConfig, usandoReferencia, calcularPreco, configPendente, freteLiquido,
  configVazia, lerConfig, lerNumero, pesoDoProduto, precoComercial, simularBeneficio,
  type Arredondamento, type BaseTaxa, type CalcMarketplaceState, type ConfigPlataforma, type Financiamento,
  type Modalidade, type PlataformaId, type ProdutoCalc, type ResultadoPreco,
} from '@/lib/marketplace';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { AlertTriangle, Bike, Calculator, Copy, Info, Megaphone, Truck } from 'lucide-react';

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const pct = (v: number) => `${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const dec = (v: number | null) => (v == null ? '' : v.toLocaleString('pt-BR', { maximumFractionDigits: 4, useGrouping: false }));

/** Campo numérico que aceita "60,00": guarda o texto enquanto a pessoa digita. */
function Numero({ id, valor, onValor, prefixo, sufixo, opcional, placeholder }: {
  id: string; valor: number | null; onValor: (v: number | null) => void; prefixo?: string; sufixo?: string; opcional?: boolean; placeholder?: string;
}) {
  const [texto, setTexto] = useState(dec(valor));
  const focado = useRef(false);
  useEffect(() => { if (!focado.current) setTexto(dec(valor)); }, [valor]);
  const invalido = texto.trim() !== '' && lerNumero(texto) == null;
  return (
    <div className="relative">
      {prefixo && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{prefixo}</span>}
      <Input
        id={id} inputMode="decimal" autoComplete="off" value={texto} placeholder={placeholder ?? (opcional ? 'opcional' : '0,00')}
        aria-invalid={invalido}
        className={`${prefixo ? 'pl-9' : ''} ${sufixo ? 'pr-8' : ''} ${invalido ? 'border-destructive' : ''}`}
        onFocus={() => { focado.current = true; }}
        onBlur={() => { focado.current = false; setTexto(dec(valor)); }}
        onChange={e => {
          setTexto(e.target.value);
          const n = lerNumero(e.target.value);
          if (e.target.value.trim() === '') onValor(opcional ? null : 0);
          else if (n != null) onValor(n);
        }}
      />
      {sufixo && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{sufixo}</span>}
    </div>
  );
}

function Campo({ id, rotulo, ajuda, children }: { id: string; rotulo: string; ajuda?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{rotulo}</Label>
      {children}
      {ajuda && <p className="text-xs text-muted-foreground">{ajuda}</p>}
    </div>
  );
}

function Opcoes<T extends string>({ valor, opcoes, onValor, rotulo }: { valor: T; opcoes: { id: T; nome: string; d?: string }[]; onValor: (v: T) => void; rotulo: string }) {
  return (
    <div role="radiogroup" aria-label={rotulo} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(opcoes.length, 2)}, minmax(0, 1fr))` }}>
      {opcoes.map(o => (
        <button
          key={o.id} type="button" role="radio" aria-checked={valor === o.id} onClick={() => onValor(o.id)}
          className={`rounded-md border px-3 py-2 text-left text-sm transition-colors ${valor === o.id ? 'border-orange-500 bg-orange-50 text-orange-900 dark:bg-orange-950/40 dark:text-orange-100' : 'hover:bg-muted'}`}
        >
          <span className="font-medium">{o.nome}</span>
          {o.d && <span className="block text-xs text-muted-foreground">{o.d}</span>}
        </button>
      ))}
    </div>
  );
}

function Chave({ id, rotulo, d, marcado, onMarcar, valor, desativado }: { id: string; rotulo: string; d?: string; marcado: boolean; onMarcar: (v: boolean) => void; valor?: string; desativado?: boolean }) {
  return (
    <label htmlFor={id} className={`flex items-center gap-3 rounded-md border px-3 py-2 ${marcado ? 'border-orange-400 bg-orange-50/60 dark:bg-orange-950/30' : ''} ${desativado ? 'opacity-50' : 'cursor-pointer'}`}>
      <Switch id={id} checked={marcado} onCheckedChange={onMarcar} disabled={desativado} />
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-medium">{rotulo}</span>
        {d && <span className="block text-xs text-muted-foreground">{d}</span>}
      </span>
      {valor && <span className="text-sm font-semibold text-orange-600 whitespace-nowrap">{valor}</span>}
    </label>
  );
}

const Linha = ({ rotulo, valor, forte, cor }: { rotulo: string; valor: string; forte?: boolean; cor?: string }) => (
  <div className={`flex items-center justify-between gap-4 py-1 text-sm ${forte ? 'font-semibold border-t mt-1 pt-2' : ''}`}>
    <span className={forte ? '' : 'text-muted-foreground'}>{rotulo}</span>
    <span className={cor}>{valor}</span>
  </div>
);

export default function CalculadoraMarketplace() {
  const { state, dispatch } = useApp();
  const calc = state.calculadoraMarketplace;
  const salvar = (s: CalcMarketplaceState) => dispatch({ type: 'SET_CALC_MARKETPLACE', payload: s });
  const [aba, setAba] = useState<PlataformaId | 'comparar'>(calc.plataforma);

  const plataforma = calc.plataforma;
  const modalidade = calc.modalidade[plataforma];
  const cfg = lerConfig(calc, plataforma, modalidade);
  const nomePlataforma = PLATAFORMAS.find(p => p.id === plataforma)!.nome;
  const mudarProduto = (p: Partial<ProdutoCalc>) => salvar({ ...calc, produto: { ...calc.produto, ...p } });
  const mudarCfg = (mudar: (c: ConfigPlataforma) => ConfigPlataforma) => salvar(atualizarConfig(calc, plataforma, modalidade, mudar));
  const set = <K extends keyof ConfigPlataforma>(k: K, v: ConfigPlataforma[K]) => mudarCfg(c => ({ ...c, [k]: v }));

  const r = calcularPreco(calc.produto, cfg);
  const pendente = configPendente(calc, plataforma, modalidade);
  const referencia = usandoReferencia(calc, plataforma, modalidade);
  const refDisponivel = TAXAS_REFERENCIA[chaveConfig(plataforma, modalidade)];

  function trocarAba(v: string) {
    setAba(v as PlataformaId | 'comparar');
    if (v !== 'comparar') salvar({ ...calc, plataforma: v as PlataformaId });
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold">Calculadora Marketplaces</h1>
        <p className="text-muted-foreground">Quanto anunciar no iFood, Keeta e 99Food para manter o valor do balcão depois das taxas e dos custos do delivery</p>
      </div>

      <Tabs value={aba} onValueChange={trocarAba}>
        <TabsList>
          {PLATAFORMAS.map(p => <TabsTrigger key={p.id} value={p.id}>{p.nome}</TabsTrigger>)}
          <TabsTrigger value="comparar">Comparar</TabsTrigger>
        </TabsList>
      </Tabs>

      {aba === 'comparar' ? <Comparativo calc={calc} /> : (
        <div className="grid gap-6 lg:grid-cols-2 items-start">
          {/* ───── Coluna esquerda: precificação ───── */}
          <div className="space-y-6">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base"><Calculator className="h-4 w-4 text-orange-500" /> Precificação no {nomePlataforma}</CardTitle>
                <CardDescription>O produto vale para as três plataformas; as taxas são de cada uma.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Campo id="cm-nome" rotulo="Nome do produto">
                    <Input id="cm-nome" value={calc.produto.nome} placeholder="opcional" onChange={e => mudarProduto({ nome: e.target.value })} />
                  </Campo>
                  <Campo id="cm-balcao" rotulo="Preço do balcão/salão" ajuda="Valor que você deseja preservar após as taxas e os custos adicionais do delivery.">
                    <Numero id="cm-balcao" prefixo="R$" valor={calc.produto.precoBalcao || null} onValor={v => mudarProduto({ precoBalcao: v ?? 0 })} opcional />
                  </Campo>
                </div>

                <Campo id="cm-modalidade" rotulo="Modalidade de entrega">
                  <Opcoes rotulo="Modalidade de entrega" valor={modalidade} opcoes={MODALIDADES} onValor={(m: Modalidade) => salvar({ ...calc, modalidade: { ...calc.modalidade, [plataforma]: m } })} />
                </Campo>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Taxas ({nomePlataforma}, {modalidade === 'propria' ? 'entrega própria' : 'entrega parceira'})</p>
                    <span className="text-sm font-semibold text-orange-600">{pct(TAXAS.reduce((s, t) => s + (cfg.taxas[t.id] || 0), 0))}</span>
                  </div>
                  {pendente && (
                    <p className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      Configuração pendente: {SEM_REFERENCIA[plataforma] ?? `preencha as taxas do seu contrato com o ${nomePlataforma} nesta modalidade.`}
                    </p>
                  )}
                  {referencia && (
                    <p className="flex items-start gap-2 rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900 dark:bg-sky-950/40 dark:text-sky-100">
                      <Info className="h-4 w-4 shrink-0" />
                      <span>Taxas de referência (pesquisa de {REFERENCIA_DATA}): {referencia.nota} Confira no seu contrato e ajuste se for diferente.</span>
                    </p>
                  )}
                  {!referencia && refDisponivel && !pendente && (
                    <button type="button" className="text-xs text-primary hover:underline"
                      onClick={() => set('taxas', { ...configVazia().taxas, ...refDisponivel.taxas })}>
                      Voltar para as taxas de referência ({TAXAS.filter(t => refDisponivel.taxas[t.id]).map(t => `${t.nome.toLowerCase()} ${pct(refDisponivel.taxas[t.id]!)}`).join(', ')})
                    </button>
                  )}
                  <div className="grid gap-3 sm:grid-cols-2">
                    {TAXAS.map(t => (
                      <div key={t.id} className="space-y-1">
                        <Label htmlFor={`cm-taxa-${t.id}`} className="text-xs text-muted-foreground">{t.nome} (%)</Label>
                        <Numero id={`cm-taxa-${t.id}`} sufixo="%" valor={cfg.taxas[t.id] || (t.opcional ? null : 0)} opcional={t.opcional}
                          onValor={v => set('taxas', { ...cfg.taxas, [t.id]: v ?? 0 })} />
                        {cfg.avancado && (
                          <Select value={cfg.bases[t.id]} onValueChange={(b: BaseTaxa) => set('bases', { ...cfg.bases, [t.id]: b })}>
                            <SelectTrigger className="h-8 text-xs" aria-label={`Base da ${t.nome}`}><SelectValue /></SelectTrigger>
                            <SelectContent>{BASES.map(b => <SelectItem key={b.id} value={b.id}>Sobre: {b.nome}</SelectItem>)}</SelectContent>
                          </Select>
                        )}
                      </div>
                    ))}
                  </div>
                  <Chave id="cm-avancado" rotulo="Taxas com bases diferentes (modo avançado)" marcado={cfg.avancado} onMarcar={v => set('avancado', v)}
                    d={cfg.avancado ? 'Cada taxa incide sobre a base escolhida, e a campanha vira um desconto sobre o preço.' : 'Padrão: todas as taxas incidem sobre o preço anunciado.'} />
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Custos adicionais por unidade</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Campo id="cm-embalagem" rotulo="Embalagem adicional">
                      <Numero id="cm-embalagem" prefixo="R$" valor={calc.produto.embalagem || null} opcional onValor={v => mudarProduto({ embalagem: v ?? 0 })} />
                    </Campo>
                    <Campo id="cm-outros" rotulo="Outros custos adicionais">
                      <Numero id="cm-outros" prefixo="R$" valor={calc.produto.outrosCustos || null} opcional onValor={v => mudarProduto({ outrosCustos: v ?? 0 })} />
                    </Campo>
                  </div>
                </div>

                <div className="space-y-2">
                  <Chave id="cm-campanha" rotulo="Incluir participação em campanha promocional" marcado={cfg.incluirCampanha} onMarcar={v => set('incluirCampanha', v)}
                    d={cfg.avancado ? 'Desconto configurado ao lado' : 'Provisão configurada ao lado'}
                    valor={cfg.incluirCampanha && r.ok ? `+${brl(r.noSugerido.campanha)}` : undefined} />
                  <Chave id="cm-frete" rotulo="Incluir custo de entrega grátis" marcado={cfg.incluirFrete} onMarcar={v => set('incluirFrete', v)}
                    d="Rateio configurado ao lado" valor={cfg.incluirFrete && r.ok ? `+${brl(r.noSugerido.frete)}` : undefined} />
                  <Chave id="cm-acumular" rotulo="Campanha e entrega grátis no mesmo pedido" marcado={cfg.acumular} onMarcar={v => set('acumular', v)}
                    desativado={!(cfg.incluirCampanha && cfg.incluirFrete) || cfg.avancado}
                    d={cfg.acumular ? 'Soma as duas.' : 'Um pedido tem uma ou outra: entra só a maior.'} />
                </div>
              </CardContent>
            </Card>

            <Resultado r={r} produto={calc.produto} onArredondar={a => mudarProduto({ arredondamento: a })} avancado={cfg.avancado} />
          </div>

          {/* ───── Coluna direita: entrega grátis e campanhas ───── */}
          <div className="space-y-6">
            <CardEntrega cfg={cfg} set={set} produto={calc.produto} modalidade={modalidade} r={r} />
            <CardCampanha cfg={cfg} set={set} r={r} />
            <CardSimulador cfg={cfg} set={set} onUsar={loja => mudarCfg(c => ({ ...c, campanhaLoja: loja, campanhaOutras: 0, incluirCampanha: true, avancado: false }))} />
          </div>
        </div>
      )}
    </div>
  );
}

function Resultado({ r, produto, onArredondar, avancado }: { r: ResultadoPreco; produto: ProdutoCalc; onArredondar: (a: Arredondamento) => void; avancado: boolean }) {
  if (!r.ok) {
    return (
      <Card className="border-orange-300">
        <CardContent className="flex items-start gap-3 p-6 text-sm">
          <Info className="h-5 w-5 shrink-0 text-orange-500" />
          <span>{r.erro}</span>
        </CardContent>
      </Card>
    );
  }
  const d = r.noSugerido;
  const opcoes: { id: Arredondamento; nome: string }[] = [
    { id: 'nenhum', nome: 'Sem ajuste' }, { id: '50', nome: 'Terminado em ,50' }, { id: '90', nome: 'Terminado em ,90' },
  ];
  const copiar = () => navigator.clipboard.writeText(r.sugerido.toFixed(2).replace('.', ','))
    .then(() => toast.success('Preço copiado'), () => toast.error('Não foi possível copiar'));
  return (
    <Card className="border-orange-400 shadow-sm" data-resultado-marketplace>
      <CardContent className="space-y-4 p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-orange-600">Preço sugerido</p>
            <p className="text-4xl font-bold text-orange-600 tabular-nums">{brl(r.sugerido)}</p>
            <p className="text-xs text-muted-foreground">Preço mínimo calculado: <strong className="text-foreground">{brl(r.minimo)}</strong> · {r.cenario}</p>
          </div>
          <Button variant="outline" size="sm" onClick={copiar} title="Copiar o preço sugerido"><Copy className="h-4 w-4 mr-1" /> Copiar</Button>
        </div>
        <div role="radiogroup" aria-label="Preço comercial" className="grid grid-cols-3 gap-2">
          {opcoes.map(o => {
            // A opção escolhida mostra o preço já conferido pelo saldo; as outras, a prévia
            const v = o.id === produto.arredondamento ? r.sugerido : precoComercial(r.minimo, o.id);
            return (
              <button key={o.id} type="button" role="radio" aria-checked={produto.arredondamento === o.id} onClick={() => onArredondar(o.id)}
                className={`rounded-md border px-2 py-2 text-center text-xs ${produto.arredondamento === o.id ? 'border-orange-500 bg-orange-50 font-semibold text-orange-900 dark:bg-orange-950/40 dark:text-orange-100' : 'hover:bg-muted'}`}>
                {o.nome}<span className="block text-sm">{brl(v)}</span>
              </button>
            );
          })}
        </div>
        <div>
          <Linha rotulo={`Taxas (${pct(r.taxaTotalPct)}${avancado ? ', bases do modo avançado' : ' sobre o preço anunciado'})`} valor={`− ${brl(d.taxas)}`} />
          {avancado && d.descontoCliente > 0 && <Linha rotulo={`Desconto ao cliente (${brl(d.descontoCliente)}); parte da plataforma`} valor={brl(d.descontoPlataforma)} />}
          <Linha rotulo="Participação da loja nas campanhas" valor={`− ${brl(d.campanha)}`} />
          <Linha rotulo="Entrega grátis atribuída ao produto" valor={`− ${brl(d.frete)}`} />
          <Linha rotulo="Custos adicionais" valor={`− ${brl(d.custosAdicionais)}`} />
          <Linha rotulo="Saldo após taxas e custos adicionais" valor={brl(d.saldo)} forte cor="text-green-600" />
          <Linha rotulo="Aumento sobre o preço do balcão" valor={`+${pct(r.aumentoPct)}`} />
        </div>
        <p className="text-xs text-muted-foreground">
          O saldo é o que sobra do preço depois das taxas da plataforma e dos custos do delivery. Não inclui o custo de produção (CMV), por isso não é lucro.
        </p>
        {r.avisos.map(a => <p key={a} className="flex gap-2 text-xs text-amber-700 dark:text-amber-300"><AlertTriangle className="h-4 w-4 shrink-0" />{a}</p>)}
      </CardContent>
    </Card>
  );
}

type Setter = <K extends keyof ConfigPlataforma>(k: K, v: ConfigPlataforma[K]) => void;

function CardEntrega({ cfg, set, produto, modalidade, r }: { cfg: ConfigPlataforma; set: Setter; produto: ProdutoCalc; modalidade: Modalidade; r: ResultadoPreco }) {
  const e = cfg.entrega;
  const mud = (p: Partial<typeof e>) => set('entrega', { ...e, ...p });
  const peso = pesoDoProduto(produto.precoBalcao, e);
  const liquido = freteLiquido(e);
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base"><Truck className="h-4 w-4 text-orange-500" /> Entrega grátis</CardTitle>
        <CardDescription>
          {modalidade === 'parceira'
            ? 'Na entrega parceira a logística já está na comissão. Preencha aqui só o incentivo de frete grátis que a loja paga.'
            : 'Quanto a loja paga pela entrega quando oferece frete grátis.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Opcoes rotulo="Como informar o custo" valor={e.modo} onValor={m => mud({ modo: m })}
          opcoes={[{ id: 'liquido', nome: 'Informar custo líquido', d: 'o que a loja paga de fato' }, { id: 'detalhado', nome: 'Detalhar custo bruto', d: 'bruto − subsídio − contribuição' }]} />
        {e.modo === 'liquido' ? (
          <Campo id="cm-frete-liquido" rotulo="Custo de entrega pago pela loja, por pedido" ajuda="Já descontados subsídio da plataforma e contribuição do cliente.">
            <Numero id="cm-frete-liquido" prefixo="R$" valor={e.liquido} onValor={v => mud({ liquido: v ?? 0 })} />
          </Campo>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            <Campo id="cm-frete-bruto" rotulo="Custo bruto"><Numero id="cm-frete-bruto" prefixo="R$" valor={e.bruto} onValor={v => mud({ bruto: v ?? 0 })} /></Campo>
            <Campo id="cm-frete-subsidio" rotulo="Subsídio da plataforma"><Numero id="cm-frete-subsidio" prefixo="R$" valor={e.subsidio || null} opcional onValor={v => mud({ subsidio: v ?? 0 })} /></Campo>
            <Campo id="cm-frete-cliente" rotulo="Contribuição do cliente"><Numero id="cm-frete-cliente" prefixo="R$" valor={e.contribuicao || null} opcional onValor={v => mud({ contribuicao: v ?? 0 })} /></Campo>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 rounded-md bg-muted/50 p-3 text-sm">
          <div><p className="text-xs text-muted-foreground">Custo bruto da entrega</p><p className="font-semibold">{e.modo === 'detalhado' ? brl(e.bruto) : 'não informado'}</p></div>
          <div><p className="text-xs text-muted-foreground">Custo líquido da loja</p><p className="font-semibold">{brl(liquido)}</p></div>
        </div>

        <Campo id="cm-rateio" rotulo="Como dividir o custo do pedido entre os produtos">
          <Opcoes rotulo="Rateio" valor={e.distribuicao} onValor={d => mud({ distribuicao: d })}
            opcoes={[{ id: 'proporcional', nome: 'Proporcional ao valor', d: 'padrão' }, { id: 'quantidade', nome: 'Por quantidade de unidades' }]} />
        </Campo>
        {e.distribuicao === 'proporcional' ? (
          <Campo id="cm-ticket" rotulo="Ticket médio dos produtos por pedido" ajuda="Antes dos descontos e sem frete, nos mesmos preços de balcão do produto.">
            <Numero id="cm-ticket" prefixo="R$" valor={e.ticket} onValor={v => mud({ ticket: v ?? 0 })} />
          </Campo>
        ) : (
          <Campo id="cm-qtd" rotulo="Unidades por pedido, em média">
            <Numero id="cm-qtd" valor={e.qtdMedia} onValor={v => mud({ qtdMedia: v ?? 0 })} />
          </Campo>
        )}
        <div className="rounded-md border border-orange-300 bg-orange-50/60 p-3 text-center dark:bg-orange-950/30">
          <p className="text-xs font-semibold uppercase tracking-wide text-orange-600">Entrega atribuída a este produto</p>
          <p className="text-2xl font-bold text-orange-600">{peso != null ? brl(liquido * peso) : '—'}</p>
          <p className="text-xs text-muted-foreground">
            {peso == null ? (e.distribuicao === 'proporcional' ? 'Informe o ticket médio.' : 'Informe as unidades por pedido.')
              : e.distribuicao === 'proporcional'
                ? `${brl(produto.precoBalcao)} ÷ ${brl(e.ticket)} = ${pct(peso * 100)} do pedido. É um rateio estimado pelo valor, não uma contagem real de itens.`
                : `${brl(liquido)} ÷ ${dec(e.qtdMedia)} unidade(s).`}
            {!cfg.incluirFrete && ' Não entra no preço: ligue “Incluir custo de entrega grátis”.'}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function CardCampanha({ cfg, set, r }: { cfg: ConfigPlataforma; set: Setter; r: ResultadoPreco }) {
  const d = cfg.descontoAvancado;
  const mudD = (p: Partial<typeof d>) => set('descontoAvancado', { ...d, ...p });
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base"><Megaphone className="h-4 w-4 text-orange-500" /> Campanhas: provisão no preço</CardTitle>
        <CardDescription>
          {cfg.avancado ? 'Modo avançado: a campanha é um desconto sobre o preço, com a divisão entre loja e plataforma.' : 'Quanto a loja paga, em média, por pedido com campanha. Não supomos valor nem quem paga.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!cfg.avancado ? (<>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo id="cm-camp-loja" rotulo="Participação da loja por pedido">
              <Numero id="cm-camp-loja" prefixo="R$" valor={cfg.campanhaLoja} onValor={v => set('campanhaLoja', v ?? 0)} />
            </Campo>
            <Campo id="cm-camp-outras" rotulo="Outras campanhas acumuláveis">
              <Numero id="cm-camp-outras" prefixo="R$" valor={cfg.campanhaOutras || null} opcional onValor={v => set('campanhaOutras', v ?? 0)} />
            </Campo>
          </div>
          <p className="text-xs text-muted-foreground">
            Rateada como a entrega: {r.ok ? <strong className="text-foreground">{brl(r.campanhaPorUnidade)}</strong> : '—'} por unidade deste produto.
            {!cfg.incluirCampanha && ' Não entra no preço: ligue “Incluir participação em campanha”.'}
          </p>
        </>) : (<>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo id="cm-desc-pct" rotulo="Desconto ao cliente (%)"><Numero id="cm-desc-pct" sufixo="%" valor={d.pct} onValor={v => mudD({ pct: Math.min(Math.max(v ?? 0, 0), 100) })} /></Campo>
            <Campo id="cm-desc-limite" rotulo="Limite do desconto por pedido"><Numero id="cm-desc-limite" prefixo="R$" valor={d.limitePedido} opcional onValor={v => mudD({ limitePedido: v })} /></Campo>
          </div>
          <Campo id="cm-desc-quem" rotulo="Quem paga o desconto">
            <Select value={d.financiamento} onValueChange={(f: ConfigPlataforma['descontoAvancado']['financiamento']) => mudD({ financiamento: f })}>
              <SelectTrigger id="cm-desc-quem"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="loja">Loja paga todo o desconto</SelectItem>
                <SelectItem value="plataforma">Plataforma paga todo o desconto</SelectItem>
                <SelectItem value="teto">Loja paga até um teto, plataforma o resto</SelectItem>
                <SelectItem value="manual">Divisão manual (% da loja)</SelectItem>
              </SelectContent>
            </Select>
          </Campo>
          {d.financiamento === 'teto' && <Campo id="cm-desc-teto" rotulo="Teto da loja por pedido"><Numero id="cm-desc-teto" prefixo="R$" valor={d.tetoLojaPedido} onValor={v => mudD({ tetoLojaPedido: v ?? 0 })} /></Campo>}
          {d.financiamento === 'manual' && <Campo id="cm-desc-manual" rotulo="Parte da loja no desconto (%)"><Numero id="cm-desc-manual" sufixo="%" valor={d.manualLojaPct} onValor={v => mudD({ manualLojaPct: Math.min(Math.max(v ?? 0, 0), 100) })} /></Campo>}
          <p className="text-xs text-muted-foreground">
            Limite e teto são por pedido e entram rateados como a entrega. A provisão fixa do modo padrão não é usada aqui, para não contar a campanha duas vezes.
            Bases: {BASES.map(b => `${b.nome} = ${b.d}`).join('; ')}.
          </p>
        </>)}
      </CardContent>
    </Card>
  );
}

function CardSimulador({ cfg, set, onUsar }: { cfg: ConfigPlataforma; set: Setter; onUsar: (loja: number) => void }) {
  const s = cfg.simulador;
  const mud = (p: Partial<typeof s>) => set('simulador', { ...s, ...p });
  const r = simularBeneficio(s);
  const financiamentos: { id: Financiamento; nome: string }[] = [
    { id: 'loja', nome: 'Loja paga todo o desconto' }, { id: 'plataforma', nome: 'Plataforma paga todo o desconto' },
    { id: 'teto', nome: 'Loja paga até um teto, plataforma o resto' }, { id: 'manual', nome: 'Divisão manual em reais' },
  ];
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base"><Bike className="h-4 w-4 text-orange-500" /> Simulador do benefício ao cliente</CardTitle>
        <CardDescription>Para ver quanto um desconto custa por pedido. Não muda o preço até você clicar em usar.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Campo id="cm-sim-valor" rotulo="Valor do pedido"><Numero id="cm-sim-valor" prefixo="R$" valor={s.valorElegivel} onValor={v => mud({ valorElegivel: v ?? 0 })} /></Campo>
          <Campo id="cm-sim-pct" rotulo="Desconto (%)"><Numero id="cm-sim-pct" sufixo="%" valor={s.pct} onValor={v => mud({ pct: v ?? 0 })} /></Campo>
          <Campo id="cm-sim-limite" rotulo="Limite do desconto"><Numero id="cm-sim-limite" prefixo="R$" valor={s.limite} opcional onValor={v => mud({ limite: v })} /></Campo>
        </div>
        <Campo id="cm-sim-quem" rotulo="Quem paga">
          <Select value={s.financiamento} onValueChange={(f: Financiamento) => mud({ financiamento: f })}>
            <SelectTrigger id="cm-sim-quem"><SelectValue /></SelectTrigger>
            <SelectContent>{financiamentos.map(f => <SelectItem key={f.id} value={f.id}>{f.nome}</SelectItem>)}</SelectContent>
          </Select>
        </Campo>
        {s.financiamento === 'teto' && <Campo id="cm-sim-teto" rotulo="Loja paga até"><Numero id="cm-sim-teto" prefixo="R$" valor={s.tetoLoja} onValor={v => mud({ tetoLoja: v ?? 0 })} /></Campo>}
        {s.financiamento === 'manual' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo id="cm-sim-mloja" rotulo="Parte da loja"><Numero id="cm-sim-mloja" prefixo="R$" valor={s.manualLoja} onValor={v => mud({ manualLoja: v ?? 0 })} /></Campo>
            <Campo id="cm-sim-mplat" rotulo="Parte da plataforma"><Numero id="cm-sim-mplat" prefixo="R$" valor={s.manualPlataforma} onValor={v => mud({ manualPlataforma: v ?? 0 })} /></Campo>
          </div>
        )}
        <div className="grid grid-cols-3 gap-2 rounded-md bg-muted/50 p-3 text-center text-sm">
          <div><p className="text-xs text-muted-foreground">Desconto total</p><p className="font-semibold">{brl(r.descontoTotal)}</p></div>
          <div><p className="text-xs text-muted-foreground">Loja</p><p className="font-semibold text-orange-600">{brl(r.parteLoja)}</p></div>
          <div><p className="text-xs text-muted-foreground">Plataforma</p><p className="font-semibold">{brl(r.partePlataforma)}</p></div>
        </div>
        {r.erro && <p className="text-xs text-destructive">{r.erro}</p>}
        <Button variant="outline" size="sm" disabled={!!r.erro || !(s.valorElegivel > 0)} onClick={() => { onUsar(r.parteLoja); toast.success('Participação da loja levada para a precificação'); }}>
          Usar participação da loja na precificação
        </Button>
        <p className="text-xs text-muted-foreground">Substitui a provisão de campanha (não soma) e volta para o modo padrão.</p>
      </CardContent>
    </Card>
  );
}

function Comparativo({ calc }: { calc: CalcMarketplaceState }) {
  const linhas = PLATAFORMAS.flatMap(p => MODALIDADES.map(m => {
    const c = lerConfig(calc, p.id, m.id);
    return { p, m, pendente: configPendente(calc, p.id, m.id), r: calcularPreco(calc.produto, c) };
  }));
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Comparativo{calc.produto.nome ? `: ${calc.produto.nome}` : ''}</CardTitle>
        <CardDescription>
          Balcão {brl(calc.produto.precoBalcao)}. Cada linha usa as taxas e custos configurados naquela plataforma e modalidade. É só a comparação dos números informados, não uma recomendação.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Plataforma</TableHead>
                <TableHead>Modalidade</TableHead>
                <TableHead className="text-right">Taxas totais</TableHead>
                <TableHead className="text-right">Frete por unidade</TableHead>
                <TableHead className="text-right">Campanha por unidade</TableHead>
                <TableHead className="text-right">Preço sugerido</TableHead>
                <TableHead className="text-right">Saldo final</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {linhas.map(({ p, m, pendente, r }) => (
                <TableRow key={`${p.id}-${m.id}`}>
                  <TableCell className="font-medium">{p.nome}</TableCell>
                  <TableCell className="text-sm">{m.nome}</TableCell>
                  {pendente ? (
                    <TableCell colSpan={5} className="text-right text-sm text-muted-foreground"><Badge variant="outline">Configuração pendente</Badge></TableCell>
                  ) : !r.ok ? (
                    <TableCell colSpan={5} className="text-right text-sm text-destructive">{r.erro}</TableCell>
                  ) : (<>
                    <TableCell className="text-right">{pct(r.taxaTotalPct)}<span className="block text-xs text-muted-foreground">{brl(r.noSugerido.taxas)}</span></TableCell>
                    <TableCell className="text-right">{brl(r.noSugerido.frete)}</TableCell>
                    <TableCell className="text-right">{brl(r.noSugerido.campanha)}</TableCell>
                    <TableCell className="text-right font-semibold text-orange-600">{brl(r.sugerido)}</TableCell>
                    <TableCell className="text-right">{brl(r.noSugerido.saldo)}</TableCell>
                  </>)}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
