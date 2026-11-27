// Calculadora Delivery (iFood e cardápio digital): o projeto do Alisson, trazido para o sistema.
// Mesmo cálculo e mesmo visual do original; sem o pixel da Meta e sem o bloqueio de
// ferramentas do navegador, e o arredondamento ,50/,90 nunca fica abaixo do preço calculado.
import { useEffect, useRef, useState } from 'react';
import { useDraftState } from '@/hooks/useDraftState';
import './calculadora-delivery.css';

/* ─────────── ícones ─────────── */
const Ic = {
  calc: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="2" width="16" height="20" rx="2" /><line x1="8" y1="6" x2="16" y2="6" />
      <line x1="8" y1="14" x2="8" y2="14" /><line x1="12" y1="14" x2="12" y2="14" /><line x1="16" y1="14" x2="16" y2="14" />
      <line x1="8" y1="18" x2="8" y2="18" /><line x1="12" y1="18" x2="12" y2="18" /><line x1="16" y1="18" x2="16" y2="18" />
    </svg>
  ),
  truck: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1" y="6" width="13" height="11" rx="1" /><path d="M14 9h4l3 3v5h-7" /><circle cx="6" cy="19" r="2" /><circle cx="17" cy="19" r="2" />
    </svg>
  ),
  menu: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 4h14a1 1 0 0 1 1 1v15l-3-2-2 2-2-2-2 2-2-2-3 2V5a1 1 0 0 1 1-1z" /><line x1="9" y1="9" x2="15" y2="9" /><line x1="9" y1="13" x2="15" y2="13" />
    </svg>
  ),
  copy: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
  ),
  link: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  ),
};

/* ─────────── planos ─────────── */
const plans = [
  { id: 'basico', name: 'Básico', subtitle: 'Entrega Própria', abbr: '🏪',
    extras: [{ label: 'Comissão iFood', value: 12 }, { label: 'Taxa Pgto Online', value: 3.2 }, { label: 'Antecipação Repasse', value: 1.49 }], totalDefault: 16.69 },
  { id: 'entrega', name: 'Entrega', subtitle: 'Logística iFood', abbr: '🛵',
    extras: [{ label: 'Comissão iFood', value: 23 }, { label: 'Taxa Pgto Online', value: 3.2 }, { label: 'Antecipação Repasse', value: 1.49 }], totalDefault: 27.69 },
];

/* auxiliares */
const fmt = (v: number) => Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtPct = fmt;
/** Próximo preço terminado em ,50 ou ,90 que não fica abaixo do valor (o original podia ficar). */
export const roundTo = (v: number, c: number) => {
  const alvo = Math.round(v * 100), candidato = Math.floor(alvo / 100) * 100 + c;
  return (candidato >= alvo ? candidato : candidato + 100) / 100;
};

const prefersReducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Número que corre até o valor novo (300 ms). */
function useAnimado(value: number) {
  const [d, setD] = useState(value);
  const atual = useRef(value);
  atual.current = d;
  useEffect(() => {
    if (prefersReducedMotion()) { setD(value); return; }
    const s = atual.current, e = value, t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      let p = Math.min((now - t0) / 300, 1); p = 1 - Math.pow(1 - p, 3);
      setD(s + (e - s) * p);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return d;
}

function PriceNum({ value }: { value: number }) {
  const [int, cent] = fmt(useAnimado(value)).split(',');
  return <span className="price-num" aria-live="polite"><span className="curr">R$</span>{int}<span className="cent">,{cent}</span></span>;
}
function ResultNum({ value }: { value: number }) {
  return <span className="result-num" aria-live="polite"><span className="curr">R$</span>{fmt(useAnimado(value))}</span>;
}
function AnimNum({ value }: { value: number }) {
  return <>{fmt(useAnimado(value))}</>;
}

function CopyBtn({ value }: { value: number }) {
  const [done, setDone] = useState(false);
  const onClick = async () => {
    const text = fmt(value).replace(/\./g, '');
    try { await navigator.clipboard.writeText(text); } catch {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch { /* sem área de transferência */ }
      document.body.removeChild(ta);
    }
    setDone(true); setTimeout(() => setDone(false), 1400);
  };
  return (
    <button type="button" className={'copy-btn' + (done ? ' done' : '')} onClick={onClick} aria-label={done ? 'valor copiado' : 'copiar valor para a área de transferência'}>
      <span aria-hidden="true">{done ? Ic.check : Ic.copy}</span>
      <span>{done ? 'copiado' : 'copiar'}</span>
    </button>
  );
}

function RoundPills({ price, selected, onSelect }: { price: number; selected: number | null; onSelect: (v: number | null) => void }) {
  return (
    <div className="pills" role="group" aria-label="Arredondar preço">
      {[50, 90].map(c => (
        <button key={c} type="button" aria-pressed={selected === c} className={'pill' + (selected === c ? ' on' : '')} onClick={() => onSelect(selected === c ? null : c)}>
          <span className="lbl">cobrar ,{c}</span>
          <span className="v">R$ {fmt(roundTo(price, c))}</span>
        </button>
      ))}
    </div>
  );
}

function Field({ id, label, hint, prefix, value, onChange }: { id: string; label: string; hint?: string; prefix?: string; value: string; onChange: (v: string) => void }) {
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className="field">
      <label className="sec-label" htmlFor={id}><span>{label}</span></label>
      <div className="field-shell">
        {prefix && <span className="pre" aria-hidden="true">{prefix}</span>}
        <input id={id} type="number" inputMode="decimal" min="0" step="0.01" value={value} onChange={e => onChange(e.target.value)} aria-describedby={hintId} />
      </div>
      {hint && <span className="field-hint" id={hintId}>{hint}</span>}
    </div>
  );
}

const INICIAL = {
  tab: 'ifood', preco: '50.00', planId: 'entrega', customTaxes: {} as Record<string, string>,
  ticket: '45.00', taxaEntrega: '8.00', valorProdutoCard: '25.00',
  addToIfood: false, addCampanha: false, roundIfood: null as number | null, roundCard: null as number | null,
};

export default function CalculadoraMarketplace() {
  // Os valores ficam guardados neste navegador, por conta
  const [v, setV] = useDraftState('calculadora-delivery', INICIAL);
  const s = { ...INICIAL, ...v };
  const mudar = (p: Partial<typeof INICIAL>) => setV(atual => ({ ...INICIAL, ...atual, ...p }));
  const { tab, preco, planId, customTaxes, ticket, taxaEntrega, valorProdutoCard, addToIfood, addCampanha, roundIfood, roundCard } = s;

  const plan = plans.find(p => p.id === planId) ?? plans[1];
  const getTax = (pid: string, idx: number, def: number) => {
    const k = `${pid}-${idx}`;
    return customTaxes[k] !== undefined ? (parseFloat(customTaxes[k]) || 0) : def;
  };
  const setTax = (pid: string, idx: number, val: string) => mudar({ customTaxes: { ...customTaxes, [`${pid}-${idx}`]: val } });

  const taxValues = plan.extras.map((e, i) => getTax(planId, i, e.value));
  const taxa = taxValues.reduce((acc, x) => acc + x, 0);
  const precoBase = parseFloat(preco) || 0;
  const ticketNum = parseFloat(ticket) || 0;
  const entregaNum = parseFloat(taxaEntrega) || 0;

  /* iFood entrega grátis */
  const qtdIfood = precoBase > 0 ? ticketNum / precoBase : 0;
  const itemSuperaIfood = precoBase >= ticketNum && ticketNum > 0;
  const custoIfood = itemSuperaIfood ? entregaNum * 0.8 : (qtdIfood > 0 ? entregaNum / qtdIfood : 0);

  /* cardápio entrega grátis */
  const produtoCard = parseFloat(valorProdutoCard) || 0;
  const qtdCard = produtoCard > 0 ? ticketNum / produtoCard : 0;
  const itemSuperaCard = produtoCard >= ticketNum && ticketNum > 0;
  const custoCard = itemSuperaCard ? entregaNum * 0.8 : (qtdCard > 0 ? entregaNum / qtdCard : 0);
  const precoVendaCard = produtoCard + custoCard;

  /* iFood final */
  const campanhaValor = addCampanha ? 5 : 0;
  const precoComExtras = precoBase + (addToIfood ? custoIfood : 0) + campanhaValor;
  const precoVendaRaw = taxa >= 100 ? 0 : precoComExtras / (1 - taxa / 100);
  const precoVenda = Math.ceil(precoVendaRaw * 100 - 1e-7) / 100;

  const precoVendaFinal = roundIfood ? roundTo(precoVenda, roundIfood) : precoVenda;
  const precoVendaCardFinalRaw = roundCard ? roundTo(precoVendaCard, roundCard) : precoVendaCard;
  const precoVendaCardFinal = Math.ceil(precoVendaCardFinalRaw * 100 - 1e-7) / 100;

  const valorTaxaIfood = precoVendaFinal * taxa / 100;
  const liquidoIfood = precoVendaFinal - valorTaxaIfood - (addToIfood ? custoIfood : 0) - campanhaValor;
  const liquidoCard = precoVendaCardFinal - custoCard;

  return (
    <div className="cd">
      <div className="page">

        <div className="title-block reveal d2">
          <div className="title-pill">
            <div className="pill-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4 L12 20 L20 4" /></svg>
            </div>
            <span className="pill-text">Calculadora Delivery</span>
          </div>
          <h1 className="title">Precificação Inteligente</h1>
          <p className="title-sub">Embutindo taxas + entrega grátis. <strong>Lucre mais!</strong></p>
        </div>

        <div style={{ display: 'flex' }} className="reveal d2">
          <div className="tabs" role="tablist" aria-label="Modos da calculadora">
            <button type="button" role="tab" aria-selected={tab === 'ifood'} className={'tab' + (tab === 'ifood' ? ' active' : '')} onClick={() => mudar({ tab: 'ifood' })}>
              <span aria-hidden="true">{Ic.calc}</span> iFood
            </button>
            <button type="button" role="tab" aria-selected={tab === 'cardapio'} className={'tab' + (tab === 'cardapio' ? ' active' : '')} onClick={() => mudar({ tab: 'cardapio' })}>
              <span aria-hidden="true">{Ic.menu}</span> Cardápio Digital
            </button>
          </div>
        </div>

        {tab === 'ifood' && (
          <div className="grid-2 reveal d3">
            <div className="card">
              <div className="card-head">
                <div className="ico" aria-hidden="true">{Ic.calc}</div>
                <div className="label"><span className="t">Calculadora iFood</span><span className="s">Preço de venda com taxas embutidas</span></div>
              </div>
              <div className="card-body">
                <Field id="if-preco" label="Preço do item" hint="Valor líquido que você quer receber, sem taxas." prefix="R$" value={preco} onChange={x => mudar({ preco: x })} />

                <div className="price-card">
                  <CopyBtn value={precoVendaFinal} />
                  <div className="price-tag">Preço de venda</div>
                  <PriceNum value={precoVendaFinal} />
                  <RoundPills price={precoVenda} selected={roundIfood} onSelect={x => mudar({ roundIfood: x })} />
                </div>

                <p className="hero-explain">
                  Vendendo por <b className="v-acc">R$ {fmt(precoVendaFinal)}</b>, a taxa será de <b className="v-neg">R$ {fmt(valorTaxaIfood)}</b>
                  {addToIfood && custoIfood > 0 && <> + <b className="v-warn">R$ {fmt(custoIfood)}</b> de entrega</>}
                  {addCampanha && <> + <b className="v-warn">R$ 5,00</b> de campanha</>}
                  . Você recebe <b className="v-pos">R$ {fmt(liquidoIfood)}</b> líquido.
                </p>

                <div>
                  <div className="sec-label"><span>Plano iFood</span></div>
                  <div className="plans" role="radiogroup" aria-label="Plano iFood">
                    {plans.map(p => (
                      <button type="button" key={p.id} role="radio" aria-checked={planId === p.id} className={'plan' + (planId === p.id ? ' on' : '')} onClick={() => mudar({ planId: p.id })}>
                        <div className="lt" aria-hidden="true">{p.abbr}</div>
                        <div className="nm">{p.name}</div>
                        <div className="sub">{p.subtitle}</div>
                        <div className="pct">{fmtPct(p.totalDefault)}%</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="sec-label"><span>Taxas — editáveis</span><span className="pct">{fmtPct(taxa)}%</span></div>
                  <div className="taxes">
                    {plan.extras.map((e, i) => {
                      const taxId = `tax-${planId}-${i}`;
                      return (
                        <div key={i} className="tax-row">
                          <label className="nm" htmlFor={taxId}>{e.label}</label>
                          <span className="ip">
                            <input id={taxId} type="number" inputMode="decimal" min="0" max="100" step="0.01" aria-label={`${e.label} em porcentagem`}
                              value={customTaxes[`${planId}-${i}`] !== undefined ? customTaxes[`${planId}-${i}`] : e.value}
                              onChange={ev => setTax(planId, i, ev.target.value)} />
                            <span className="pct" aria-hidden="true">%</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div role="group" aria-label="Extras a incluir no preço">
                  <button type="button" aria-pressed={addToIfood} className={'toggle' + (addToIfood ? ' on' : '')} onClick={() => mudar({ addToIfood: !addToIfood })}>
                    <span className="box" aria-hidden="true">{Ic.check}</span>
                    <span className="info"><span className="nm">Embutir entrega grátis</span><span className="sb">Custo rateado por produto</span></span>
                    <span className="v">+R$ {fmt(custoIfood)}</span>
                  </button>
                  <button type="button" aria-pressed={addCampanha} className={'toggle' + (addCampanha ? ' on' : '')} onClick={() => mudar({ addCampanha: !addCampanha })}>
                    <span className="box" aria-hidden="true">{Ic.check}</span>
                    <span className="info"><span className="nm">Campanha inteligente</span><span className="sb">Desconto promocional fixo</span></span>
                    <span className="v">+R$ 5,00</span>
                  </button>
                </div>

                <div>
                  <div className="sec-label"><span>Resumo</span></div>
                  <div className="summary">
                    <div className="sum-row"><span>Preço de venda</span><span className="v">R$ {fmt(precoVendaFinal)}</span></div>
                    <div className="sum-row neg"><span>Taxa iFood ({fmtPct(taxa)}%)</span><span className="v">−R$ {fmt(valorTaxaIfood)}</span></div>
                    {addToIfood && custoIfood > 0 && <div className="sum-row warn"><span>Entrega embutida</span><span className="v">−R$ {fmt(custoIfood)}</span></div>}
                    {addCampanha && <div className="sum-row warn"><span>Campanha inteligente</span><span className="v">−R$ 5,00</span></div>}
                    <div className="sum-rule" />
                    <div className="sum-row total"><span>Você recebe</span><span className="v">R$ <AnimNum value={liquidoIfood} /></span></div>
                  </div>
                </div>
              </div>
              <div className="card-foot">
                <strong>Fórmula</strong>: preço = (líquido + extras) ÷ (1 − taxa/100). Arredondamento sempre para cima no centavo, garantindo que o líquido nunca fique abaixo do desejado.
              </div>
            </div>

            <div className="card">
              <div className="card-head">
                <div className="ico" aria-hidden="true">{Ic.truck}</div>
                <div className="label"><span className="t">Entrega Grátis</span><span className="s">Quanto adicionar por produto</span></div>
              </div>
              <div className="card-body">
                <Field id="if-ticket" label="Ticket médio" hint="Valor médio dos seus pedidos." prefix="R$" value={ticket} onChange={x => mudar({ ticket: x })} />
                <Field id="if-entrega" label="Taxa de entrega (até 3km)" hint="Custo médio de uma entrega." prefix="R$" value={taxaEntrega} onChange={x => mudar({ taxaEntrega: x })} />
                <div className="field">
                  <span className="sec-label"><span>Valor do produto</span></span>
                  <div className="field-shell locked" aria-label={`Vinculado ao Preço do item: R$ ${fmt(precoBase)}`}>
                    <span className="pre" aria-hidden="true">R$</span>
                    <span className="val">{fmt(precoBase)}</span>
                    <span className="lk" aria-hidden="true">{Ic.link} vinculado</span>
                  </div>
                  <span className="field-hint">Vinculado ao "Preço do item" da calculadora ao lado.</span>
                </div>
                <div className="result-card">
                  <div className="result-tag">Acrescentar por produto</div>
                  <ResultNum value={custoIfood} />
                  <div className="result-sub">para cobrir o custo da entrega grátis</div>
                  {itemSuperaIfood && <div className="result-warn" role="status">item supera o ticket — aplicado 80% da entrega</div>}
                </div>
              </div>
              <div className="card-foot">
                <strong>Como funciona</strong>: dividimos o ticket médio pelo valor do produto para descobrir quantos itens tem em um pedido. Depois, dividimos a entrega pela quantidade de itens — esse é o valor a embutir em cada produto.
              </div>
            </div>
          </div>
        )}

        {tab === 'cardapio' && (
          <div className="grid-1 reveal d3">
            <div className="card">
              <div className="card-head">
                <div className="ico" aria-hidden="true">{Ic.menu}</div>
                <div className="label"><span className="t">Cardápio Digital · Entrega Grátis</span><span className="s">Calcule o preço com a entrega embutida</span></div>
              </div>
              <div className="card-body">
                <Field id="cd-produto" label="Valor do produto" hint="Valor líquido que você quer receber por unidade." prefix="R$" value={valorProdutoCard} onChange={x => mudar({ valorProdutoCard: x })} />
                <div className="price-card">
                  <CopyBtn value={precoVendaCardFinal} />
                  <div className="price-tag">Preço de venda</div>
                  <PriceNum value={precoVendaCardFinal} />
                  <RoundPills price={precoVendaCard} selected={roundCard} onSelect={x => mudar({ roundCard: x })} />
                </div>
                <p className="hero-explain">
                  Vendendo por <b className="v-acc">R$ {fmt(precoVendaCardFinal)}</b>, com <b className="v-warn">R$ {fmt(custoCard)}</b> de entrega embutida.
                  Você recebe <b className="v-pos">R$ {fmt(liquidoCard)}</b> líquido.
                </p>
                <Field id="cd-ticket" label="Ticket médio" hint="Valor médio dos seus pedidos." prefix="R$" value={ticket} onChange={x => mudar({ ticket: x })} />
                <Field id="cd-entrega" label="Taxa de entrega (até 3km)" hint="Custo médio de uma entrega." prefix="R$" value={taxaEntrega} onChange={x => mudar({ taxaEntrega: x })} />
                <div className="result-card">
                  <div className="result-tag">Acrescentar por produto</div>
                  <ResultNum value={custoCard} />
                  <div className="result-sub">para cobrir o custo da entrega grátis</div>
                  {itemSuperaCard && <div className="result-warn" role="status">item supera o ticket — aplicado 80% da entrega</div>}
                </div>
              </div>
              <div className="card-foot">
                <strong>Como funciona</strong>: dividimos o ticket médio pelo valor do produto para descobrir quantos itens tem em um pedido. Depois, dividimos a entrega pela quantidade de itens — esse é o valor a embutir em cada produto.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
