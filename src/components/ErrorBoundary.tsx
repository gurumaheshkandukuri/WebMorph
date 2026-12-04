import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  onReset: () => void;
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
    return { hasError: true, message: error.message || 'Unexpected render error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="mx-auto my-8 max-w-xl rounded-[2px] border border-[#A61C1C] bg-[#EFECE6] p-5 text-[#141413]"
        >
          <div className="font-mono text-xs font-semibold text-[#A61C1C]">
            [RECOVERY] Render Error Boundary Triggered
          </div>
          <p className="mt-2 text-xs text-[#52504A]">{this.state.message}</p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              this.props.onReset();
            }}
            className="mt-4 rounded-[2px] border border-[#141413] bg-[#141413] px-3 py-1.5 text-xs font-medium text-[#F6F5F1]"
          >
            Recover to Default 20-Widget Dashboard
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
