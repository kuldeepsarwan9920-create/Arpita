import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while loading this section.';
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string };
        if (parsed?.error) friendly = parsed.error;
      } catch {
        if (this.state.message.length < 180) friendly = this.state.message;
      }

      return (
        <div className="min-h-screen bg-[#FAF7F2] text-[#2B1E16] flex items-center justify-center px-6 py-16">
          <div className="max-w-lg w-full bg-[#F2EBE0] border border-[#DDD1BE] p-8 md:p-10 text-center">
            <h1 className="font-display text-3xl font-semibold text-[#1D3C34] mb-3">
              Musafir Cafe
            </h1>
            <p className="text-sm text-[#5E4738] leading-relaxed mb-6">{friendly}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.hash = '';
                window.location.reload();
              }}
              className="px-6 py-2.5 bg-[#1D3C34] text-[#FAF7F2] text-sm font-medium hover:bg-[#142B25] transition-colors cursor-pointer"
            >
              Return Home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
