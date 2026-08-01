import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { Button, Input } from '@/components'
import { zodResolver } from '@/lib/zodResolver'
import { useAuth } from './AuthContext'
import styles from './login.module.css'

const schema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

export default function LoginPage() {
  const { login, isAuthenticated, status } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [formError, setFormError] = useState('')

  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } })

  useEffect(() => {
    setFocus('email')
  }, [setFocus])

  if (status === 'authenticated' && isAuthenticated) {
    return <Navigate to={location.state?.from || '/'} replace />
  }

  async function onSubmit(values) {
    setFormError('')
    try {
      await login(values)
      navigate(location.state?.from || '/', { replace: true })
    } catch (error) {
      setFormError(error.message || 'Unable to sign in.')
    }
  }

  return (
    <div className={styles.page}>
      <aside className={styles.aside}>
        <img src="/logo-dayedes.png" alt="Dayedes" className={styles.asideLogo} />
        <div>
          <h1 className={styles.asideTitle}>Admin console</h1>
          <p className={styles.asideBody}>
            Catalogue, orders, customer approvals, content and reporting — one modular workspace for the
            Dayedes team.
          </p>
        </div>
        <div className={styles.asideFooter}>Staff access only</div>
      </aside>

      <main className={styles.main}>
        <form className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
          <img src="/logo-dayedes.png" alt="Dayedes" className={styles.logo} />
          <div>
            <h2 className={styles.title}>Sign in</h2>
            <p className={styles.subtitle}>Use your Dayedes staff account.</p>
          </div>

          {formError ? (
            <div className={styles.alert} role="alert" aria-live="polite">
              {formError}
            </div>
          ) : null}

          <Input
            label="Email"
            type="email"
            autoComplete="username"
            placeholder="you@dayedes.com"
            error={errors.email?.message}
            {...register('email')}
          />
          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            error={errors.password?.message}
            {...register('password')}
          />

          <Button type="submit" variant="primary" size="lg" block loading={isSubmitting}>
            Sign in
          </Button>
          <p className={styles.meta}>
            Customer accounts cannot access this console. Storefront sign-in lives on the shop.
          </p>
        </form>
      </main>
    </div>
  )
}
