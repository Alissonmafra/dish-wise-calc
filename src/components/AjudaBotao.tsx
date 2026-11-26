import { lazy, Suspense, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Sheet } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { CircleHelp } from 'lucide-react';
import type { Guia } from '@/ajuda/conteudo';

// Os textos e o índice de fotos só são baixados quando alguém pede ajuda.
const PainelAjuda = lazy(() => import('@/ajuda/PainelAjuda'));
const Holofote = lazy(() => import('@/ajuda/Holofote'));

export default function AjudaBotao({ admin }: { admin: boolean }) {
  const { pathname } = useLocation();
  const [aberto, setAberto] = useState(false);
  const [guia, setGuia] = useState<Guia | null>(null);

  useEffect(() => { setGuia(null); setAberto(false); }, [pathname]);

  return (
    <>
      <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" title="Ajuda" onClick={() => { setGuia(null); setAberto(true); }}>
        <CircleHelp className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Ajuda</span>
      </Button>
      <Sheet open={aberto} onOpenChange={setAberto}>
        <Suspense fallback={null}>
          {aberto && <PainelAjuda rota={pathname} admin={admin} onFechar={() => setAberto(false)} onMostrar={g => { setAberto(false); setGuia(g); }} />}
        </Suspense>
      </Sheet>
      <Suspense fallback={null}>{guia && <Holofote guia={guia} onFechar={() => setGuia(null)} />}</Suspense>
    </>
  );
}
