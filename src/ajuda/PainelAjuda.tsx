import { useNavigate } from 'react-router-dom';
import { SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { BookOpen, LifeBuoy, Map, MousePointerClick } from 'lucide-react';
import { ATLAS, type Guia } from './conteudo';
import { guiasDaRota } from './util';

/** Conteúdo do botão Ajuda: só os guias da tela em que a pessoa está. */
export default function PainelAjuda({ rota, admin, onMostrar, onFechar }: { rota: string; admin: boolean; onMostrar: (g: Guia) => void; onFechar: () => void }) {
  const navigate = useNavigate();
  const tela = ATLAS.find(t => t.rota === rota);
  const guias = guiasDaRota(rota, admin);
  const ir = (l: string) => { onFechar(); navigate(l); };
  return (
    <SheetContent data-ajuda="painel" className="w-full sm:max-w-md overflow-y-auto">
      <SheetHeader className="text-left">
        <SheetTitle>Ajuda: {tela?.t ?? 'sistema'}</SheetTitle>
        <SheetDescription>{tela?.d ?? 'Escolha um guia na Central de Ajuda.'}</SheetDescription>
      </SheetHeader>
      <div className="space-y-3 py-4">
        {guias.map(g => (
          <div key={g.id} className="rounded-lg border p-3 space-y-2">
            <div>
              <p className="text-sm font-semibold">{g.t}</p>
              <p className="text-xs text-muted-foreground">{g.s}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => onMostrar(g)}><MousePointerClick className="h-4 w-4 mr-1" /> Mostrar na tela</Button>
              <Button size="sm" variant="outline" onClick={() => ir(`/ajuda/guia/${g.id}`)}><BookOpen className="h-4 w-4 mr-1" /> Ler com imagens</Button>
            </div>
          </div>
        ))}
        {guias.length === 0 && <p className="text-sm text-muted-foreground">Esta tela ainda não tem guia próprio.</p>}
      </div>
      <div className="grid grid-cols-2 gap-2 border-t pt-4">
        <Button variant="outline" onClick={() => ir('/ajuda')}><LifeBuoy className="h-4 w-4 mr-1" /> Central de Ajuda</Button>
        <Button variant="outline" onClick={() => ir(tela ? `/ajuda/atlas/${tela.id}` : '/ajuda/atlas')}><Map className="h-4 w-4 mr-1" /> Ver no Atlas</Button>
      </div>
    </SheetContent>
  );
}
