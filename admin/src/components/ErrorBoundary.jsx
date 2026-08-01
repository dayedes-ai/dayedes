import { Component } from 'react'
import Button from './Button'
import styles from './surface.module.css'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
    this.reset = this.reset.bind(this)
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('[admin] render error', error, info)
  }

  reset() {
    this.setState({ error: null })
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <div className={styles.errorState} role="alert">
        <div className={styles.emptyTitle}>This section failed to render</div>
        <p className={styles.errorMessage}>{error.message}</p>
        <div className={styles.pageActions}>
          <Button variant="secondary" size="sm" onClick={this.reset}>
            Try again
          </Button>
          <Button variant="ghost" size="sm" onClick={() => window.location.reload()}>
            Reload page
          </Button>
        </div>
      </div>
    )
  }
}
