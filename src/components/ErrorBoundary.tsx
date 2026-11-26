import React from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface State { error: Error | null }

/**
 * Sem isto, qualquer erro de renderização desmonta o app inteiro e deixa a tela branca.
 * Com ele, a tela com problema mostra um aviso (o menu continua funcionando) e o erro
 * aparece no console para diagnóstico. Use `key` com a rota para limpar o erro ao navegar.
 */
export default class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Erro na tela:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="min-h-[50vh] flex items-center justify-center p-6">
        <div className="max-w-md text-center space-y-3">
          <AlertTriangle className="h-8 w-8 text-destructive mx-auto" />
          <h2 className="text-lg font-semibold">Esta tela encontrou um erro</h2>
          <p className="text-sm text-muted-foreground">
            Seus dados estão salvos. Recarregue a página ou use o menu para ir para outra tela.
          </p>
          <p className="text-xs text-muted-foreground font-mono break-words">{this.state.error.message}</p>
          <Button onClick={() => window.location.reload()}>
            <RotateCw className="h-4 w-4 mr-1" /> Recarregar
          </Button>
        </div>
      </div>
    );
  }
}
