import { Component, Fragment } from "react";
import type { ReactNode } from "react";
import { Button } from "./Button";

type ErrorBoundaryProps = {
  children: ReactNode;
  title?: string;
};

type ErrorBoundaryState = {
  hasError: boolean;
  retryCount: number;
};

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, retryCount: 0 };

  static getDerivedStateFromError(): Pick<ErrorBoundaryState, "hasError"> {
    return { hasError: true };
  }

  private retry = () => {
    this.setState((state) => ({ hasError: false, retryCount: state.retryCount + 1 }));
  };

  render() {
    if (this.state.hasError) {
      return (
        <section className="feature-error" role="alert">
          <h2>{this.props.title ?? "This section couldn't load"}</h2>
          <p>Something went wrong while loading this part of My Bank. Try again, or return to the dashboard.</p>
          <Button onClick={this.retry}>Try again</Button>
        </section>
      );
    }

    return <Fragment key={this.state.retryCount}>{this.props.children}</Fragment>;
  }
}
