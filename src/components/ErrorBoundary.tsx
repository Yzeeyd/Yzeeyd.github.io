import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ErrorState } from './ui/Primitives';

interface Props {
  children: ReactNode;
  resetKey?: string;
  fallback?: ReactNode;
}
interface State {
  error: Error | null;
  key?: string;
}

/** Contains rendering errors to one window/page instead of the whole OS. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, key: this.props.resetKey };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    if (props.resetKey !== state.key) return { error: null, key: props.resetKey };
    return null;
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) console.error('[ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return this.props.fallback ?? (
        <div className="p-6">
          <ErrorState error={this.state.error} onRetry={() => this.setState({ error: null })} />
        </div>
      );
    }
    return this.props.children;
  }
}
