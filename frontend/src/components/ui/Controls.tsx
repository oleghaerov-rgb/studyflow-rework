import type { ComponentPropsWithoutRef, ReactNode, Ref } from 'react'
import type { TaskStatus } from '../../api/client'
import { statusLabels } from '../taskStatus'

type ButtonProps = Omit<ComponentPropsWithoutRef<'button'>, 'children' | 'aria-busy'> & {
  children: ReactNode
  variant?: 'primary' | 'secondary' | 'danger'
  size?: 'sm' | 'md'
  loading?: boolean
  loadingLabel?: string
  ref?: Ref<HTMLButtonElement>
}

export function Button({
  children, variant = 'secondary', size = 'md', type = 'button',
  loading, loadingLabel, disabled, className = '', ...props
}: ButtonProps) {
  return (
    <button {...props} type={type} className={`button button--${variant} button--${size} ${className}`}
      disabled={disabled || loading} aria-busy={loading || undefined}>
      {loading ? loadingLabel ?? children : children}
    </button>
  )
}

type FieldProps = {
  id: string
  label: string
  value: string
  onValueChange: (value: string) => void
  hint?: string
  error?: string
}

type FieldPresentation = Pick<FieldProps, 'id' | 'label' | 'hint' | 'error'>

function Field({ id, label, hint, error, children }: FieldPresentation & { children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
      {error && <small className="field-error" id={`${id}-error`} role="alert">{error}</small>}
    </div>
  )
}

function descriptions(id: string, hint?: string, error?: string, external?: string) {
  return [external, hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined
}

type InputProps = FieldProps & Omit<ComponentPropsWithoutRef<'input'>,
  keyof FieldProps | 'defaultValue' | 'onChange' | 'children' | 'type' | 'aria-invalid'> & {
  type?: 'text' | 'datetime-local'
}

export function Input({ id, label, hint, error, onValueChange, type = 'text', ...props }: InputProps) {
  return (
    <Field {...{ id, label, hint, error }}>
      <input {...props} id={id} type={type} aria-invalid={Boolean(error) || undefined}
        aria-describedby={descriptions(id, hint, error, props['aria-describedby'])}
        onChange={(event) => onValueChange(event.target.value)} />
    </Field>
  )
}

type SelectProps = FieldProps & Omit<ComponentPropsWithoutRef<'select'>,
  keyof FieldProps | 'defaultValue' | 'onChange' | 'children' | 'multiple' | 'aria-invalid'> & {
  options: readonly { value: string; label: string; disabled?: boolean }[]
}

export function Select({ id, label, hint, error, options, onValueChange, ...props }: SelectProps) {
  return (
    <Field {...{ id, label, hint, error }}>
      <select {...props} id={id} aria-invalid={Boolean(error) || undefined}
        aria-describedby={descriptions(id, hint, error, props['aria-describedby'])}
        onChange={(event) => onValueChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>
        ))}
      </select>
    </Field>
  )
}

type CardProps = { children: ReactNode; title?: string; headingLevel?: 2 | 3; actions?: ReactNode }

export function Card({ children, title, headingLevel = 3, actions }: CardProps) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  return (
    <div className="card">
      {title && <Heading>{title}</Heading>}
      {children}
      {actions && <div className="toolbar">{actions}</div>}
    </div>
  )
}

export function Badge({ status }: { status: TaskStatus }) {
  return <span className={`badge badge--${status}`}>{statusLabels[status]}</span>
}

type SpinnerProps = { size?: 'sm' | 'md' } & (
  | { decorative: true; label?: never }
  | { decorative?: false; label: string }
)

export function Spinner({ size = 'md', decorative, label }: SpinnerProps) {
  return (
    <span className="spinner" role={decorative ? undefined : 'status'} aria-hidden={decorative || undefined}>
      <span className={`spinner__mark spinner__mark--${size}`} aria-hidden="true" />
      {label && <span>{label}</span>}
    </span>
  )
}
