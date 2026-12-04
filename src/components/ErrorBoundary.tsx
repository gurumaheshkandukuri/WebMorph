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
          className="mx-auto my-8 max-w-xl rounded-[8px] border border-[#FECACA] bg-[#FEE2E2] p-5 text-[#991B1B]"
        >
          <div className="text-[14px] font-semibold">
            Something went wrong while rendering this view
          </div>
          <p className="mt-2 text-[13px]">{this.state.message}</p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              this.props.onReset();
            }}
            className="mt-4 rounded-[4px] bg-[#0F62FE] px-3.5 py-1.5 text-[13px] font-medium text-[#FFFFFF] hover:bg-[#0353E9]"
          >
            Reset to operations overview
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
