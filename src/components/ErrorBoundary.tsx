import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Une erreur inattendue est survenue.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Application ErrorBoundary:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      let friendlyMessage =
        'Une erreur de synchronisation est survenue lors du chargement des données.';
      try {
        const parsed = JSON.parse(this.state.errorMessage) as {
          error?: string;
        };
        if (
          parsed.error &&
          parsed.error.toLowerCase().includes('permission')
        ) {
          friendlyMessage =
            'Accès refusé par les règles de sécurité. Vérifiez votre compte autorisé.';
        }
      } catch {
        // Keep friendly fallback message
      }

      return (
        <div className="min-h-screen bg-[#fbf8fc] text-[#1b1b1e] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#eae7eb] rounded-2xl p-6 shadow-sm flex flex-col items-center text-center gap-4">
            <div className="w-12 h-12 rounded-full bg-[#ffdad6] text-[#93000a] flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-lg font-bold text-[#1b1b1e]">
              Oups, interruption momentanée
            </h1>
            <p className="text-xs text-[#57423b] leading-relaxed">
              {friendlyMessage}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="min-h-[44px] px-5 rounded-xl bg-[#9f3c16] hover:bg-[#bf542c] text-white text-xs font-bold flex items-center gap-2 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Actualiser la page</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
