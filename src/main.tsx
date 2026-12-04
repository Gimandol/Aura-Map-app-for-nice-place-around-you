import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || '알 수 없는 오류가 발생했습니다.' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Aura render error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 bg-brand-white text-brand-black flex flex-col items-center justify-center p-6 text-center gap-5">
          <h1 className="text-3xl font-display font-semibold tracking-tight">Aura</h1>
          <p className="text-sm text-gray-600 max-w-sm">
            화면을 표시하는 중 일시적인 오류가 발생했습니다.
          </p>
          <p className="text-xs font-mono text-gray-400 max-w-md break-all">
            {this.state.message}
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-3 bg-brand-black text-white rounded-full text-xs font-display font-semibold hover:bg-brand-accent transition-colors"
          >
            다시 불러오기
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
