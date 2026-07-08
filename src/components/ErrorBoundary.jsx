import { Component } from 'react'

class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null, info: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    this.setState({ info })
    console.error('Admin panel crashed:', error, info)
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, info: null })
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '2rem', fontFamily: 'Poppins, sans-serif', maxWidth: 900, margin: '2rem auto' }}>
          <h1 style={{ color: '#dc2626', marginBottom: '0.5rem' }}>Something went wrong</h1>
          <p style={{ color: '#6C6C6C', marginBottom: '1rem' }}>
            The admin panel hit a runtime error. Details below:
          </p>
          <pre
            style={{
              background: '#1f2937',
              color: '#f87171',
              padding: '1rem',
              borderRadius: 8,
              overflow: 'auto',
              fontSize: '0.8rem',
              whiteSpace: 'pre-wrap',
            }}
          >
            {String(this.state.error?.stack || this.state.error || 'Unknown error')}
          </pre>
          <button
            onClick={this.handleReset}
            style={{
              marginTop: '1rem',
              padding: '0.6rem 1.2rem',
              background: '#C49A00',
              color: '#fff',
              border: 'none',
              borderRadius: 8,
              cursor: 'pointer',
            }}
          >
            Try again
          </button>
        </div>
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary
