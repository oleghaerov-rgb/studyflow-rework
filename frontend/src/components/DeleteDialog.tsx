import { useRef } from 'react'
import { Button } from './ui/Controls'
import { Modal } from './ui/Modal'

export function DeleteDialog({ title, name, cancel, confirm }: {
  title: string
  name: string | null
  cancel: () => void
  confirm: () => void
}) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  return (
    <Modal open={name !== null} title={title} description={name === null ? undefined : `«${name}»`}
      onClose={cancel} initialFocusRef={cancelRef} footer={
        <>
          <Button ref={cancelRef} onClick={cancel}>Отмена</Button>
          <Button variant="danger" onClick={confirm}>Удалить</Button>
        </>
      }>
      <p>Удалённую запись нельзя восстановить.</p>
    </Modal>
  )
}
