import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(readable);
      if (parsed && typeof parsed.error === 'string') {
        readable = parsed.error;
      }
    } catch {
      // Keep original error message if not JSON
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6EFE7] text-[#231A16] flex items-center justify-center p-6">
          <div className="max-w-xl w-full bg-[#FBF7F2] border border-[#DFD1C1] rounded-xl p-8 space-y-5">
            <p className="text-base font-medium text-[#8B4A32]">Reading Room Notice</p>
            <h1 className="text-3xl font-serif font-medium text-[#231A16]">
              Something interrupted your shelf view
            </h1>
            <p className="text-lg text-[#4B3D35] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-3 rounded-lg bg-[#8B4A32] text-[#FBF7F2] text-base font-medium hover:bg-[#733B27] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B4A32]"
            >
              Reload Library
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
