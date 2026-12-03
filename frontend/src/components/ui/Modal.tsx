import { useId, useLayoutEffect, useRef } from 'react'
import type { ReactNode, RefObject } from 'react'
import { Button } from './Controls'

type ModalProps = {
  open: boolean
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  initialFocusRef?: RefObject<HTMLElement | null>
  onClose: (reason: 'escape' | 'close-button' | 'backdrop') => void
}

export function Modal({ open, title, description, children, footer, initialFocusRef, onClose }: ModalProps) {
  const id = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const backdropDown = useRef(false)

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!open || !dialog) return
    const trigger = document.activeElement
    dialog.showModal()
    initialFocusRef?.current?.focus()
    return () => {
      dialog.close()
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus()
    }
  }, [open, initialFocusRef])

  return (
    <dialog ref={dialogRef} className="modal" aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined}
      onCancel={(event) => { event.preventDefault(); onClose('escape') }}
      onPointerDown={(event) => { backdropDown.current = event.target === event.currentTarget }}
      onClick={(event) => {
        if (backdropDown.current && event.target === event.currentTarget) onClose('backdrop')
        backdropDown.current = false
      }}>
      <div className="modal__panel">
        <div className="toolbar modal__heading">
          <h2 id={`${id}-title`}>{title}</h2>
          <Button size="sm" onClick={() => onClose('close-button')}>Закрыть</Button>
        </div>
        {description && <p id={`${id}-description`}>{description}</p>}
        {children}
        {footer && <div className="toolbar">{footer}</div>}
      </div>
    </dialog>
  )
}
