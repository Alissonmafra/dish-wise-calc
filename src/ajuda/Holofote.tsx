import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { acharAlvo } from './alvo';
import type { Guia } from './conteudo';

/** Mostra cada passo do guia na própria tela, iluminando o botão ou campo citado. */
export default function Holofote({ guia, onFechar }: { guia: Guia; onFechar: () => void }) {
  const [i, setI] = useState(0);
  const [caixas, setCaixas] = useState<DOMRect[]>([]);
  const passo = guia.passos[i];

  // Confere de tempos em tempos: o alvo pode estar numa janela que a pessoa vai abrir agora.
  useEffect(() => {
    let rolou = false;
    const medir = () => {
      const els = (passo.m || []).map(acharAlvo).filter(Boolean) as Element[];
      if (els[0] && !rolou) { els[0].scrollIntoView({ block: 'center', inline: 'nearest' }); rolou = true; }
      setCaixas(els.map(e => e.getBoundingClientRect()));
    };
    medir();
    const t = setInterval(medir, 350);
    window.addEventListener('scroll', medir, true);
    return () => { clearInterval(t); window.removeEventListener('scroll', medir, true); };
  }, [passo]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onFechar();
    };
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  }, [onFechar]);

  const larg = Math.min(340, window.innerWidth - 24);
  // O balão fica fora de tudo o que está marcado; se não couber, desvia só do primeiro.
  const todas = caixas.length > 0 && { left: Math.min(...caixas.map(c => c.left)), top: Math.min(...caixas.map(c => c.top)), bottom: Math.max(...caixas.map(c => c.bottom)) };
  const b = todas && (todas.bottom + 220 < window.innerHeight || todas.top > 240) ? todas : caixas[0];
  const estilo: React.CSSProperties = b
    ? {
      width: larg,
      left: Math.max(12, Math.min(b.left, window.innerWidth - larg - 12)),
      ...(b.bottom + 220 < window.innerHeight ? { top: b.bottom + 14 } : b.top > 240 ? { bottom: window.innerHeight - b.top + 14 } : { bottom: 16 }),
    }
    : { width: larg, left: '50%', bottom: 24, transform: 'translateX(-50%)' };

  return createPortal(
    <div data-ajuda="holofote">
      {caixas.map((c, n) => (
        <div key={n} className="fixed z-[100] pointer-events-none rounded-md border-2 border-primary"
          style={{ left: c.left - 5, top: c.top - 5, width: c.width + 10, height: c.height + 10, boxShadow: n === 0 ? '0 0 0 9999px rgba(15,23,42,.45)' : undefined }}>
          {caixas.length > 1 && <span className="absolute -top-3 -left-3 h-6 w-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">{n + 1}</span>}
        </div>
      ))}
      <div data-ajuda="balao" role="status" className="fixed z-[101] rounded-lg border bg-card text-card-foreground shadow-xl p-4 space-y-2" style={{ ...estilo, pointerEvents: 'auto' }}
        // Sem isto, clicar aqui contaria como "clique fora" e fecharia a janela aberta.
        onPointerDown={e => e.nativeEvent.stopPropagation()} onMouseDown={e => e.preventDefault()}>
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs text-muted-foreground">{guia.t} · passo {i + 1} de {guia.passos.length}</p>
          <button type="button" aria-label="Fechar ajuda" onClick={onFechar}><X className="h-4 w-4" /></button>
        </div>
        <p className="font-semibold text-sm">{passo.t}</p>
        <p className="text-sm text-muted-foreground">{passo.d}</p>
        {!b && !!passo.m?.length && <p className="text-xs rounded bg-muted px-2 py-1">Este passo fica em outra parte da tela: faça o passo anterior para ele aparecer.</p>}
        <div className="flex justify-between pt-1">
          <Button size="sm" variant="ghost" disabled={i === 0} onClick={() => setI(i - 1)}><ArrowLeft className="h-4 w-4 mr-1" /> Voltar</Button>
          {i < guia.passos.length - 1
            ? <Button size="sm" onClick={() => setI(i + 1)}>Próximo <ArrowRight className="h-4 w-4 ml-1" /></Button>
            : <Button size="sm" onClick={onFechar}>Concluir</Button>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
