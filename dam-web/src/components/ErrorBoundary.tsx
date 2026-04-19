import { Component, type ReactNode } from 'react'
import { Result, Button } from 'antd'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error?: Error
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: { componentStack: string }) {
    console.error('[ErrorBoundary]', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback
      return (
        <div style={{ padding: 48 }}>
          <Result
            status="error"
            title="页面渲染出错"
            subTitle={this.state.error?.message ?? '未知错误'}
            extra={
              <Button type="primary" onClick={() => this.setState({ hasError: false })}>
                重试
              </Button>
            }
          />
        </div>
      )
    }
    return this.props.children
  }
}
