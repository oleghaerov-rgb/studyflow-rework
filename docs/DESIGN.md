# StudyFlow — дизайн и контракты компонентов

Утверждённая спецификация ЛР № 7. Основа:
[`index.css`](../frontend/src/index.css), [макеты](ui-mockups.md) и
FR-010–FR-012 в [PRD](PRD.md).

## Цветовые токены

| Токен | Значение | Назначение |
|---|---|---|
| `canvas`, `surface` | `#f5f7fa`, `#ffffff` | Фон страницы и карточки/поля |
| `surface-subtle`, `surface-hover` | `#eef2f7`, `#f0f4f8` | Форма, ожидание и наведение на вторичные действия |
| `surface-selected` | `#dceaff` | Выбранная вкладка или действие с `aria-pressed` |
| `text`, `text-muted` | `#1f2933`, `#52606d` | Основной текст, подсказки и placeholder |
| `border`, `divider` | `#657789`, `#e4e7eb` | Видимая граница контролов и декоративный разделитель |
| `primary`, `primary-hover`, `primary-active` | `#315f96`, `#244a76`, `#193859` | Основное действие с белой надписью |
| `focus` | `#315f96` | Кольцо `:focus-visible`, 2 px с отступом 2 px |
| `pending-text`, `pending-bg` | `#3e4c59`, `#eef2f7` | Ожидание, нейтральный статус |
| `success-text`, `success-bg` | `#146c43`, `#e6f6ec` | Успех, «Готово» |
| `danger`, `danger-bg` | `#b02a37`, `#fdecec` | Ошибка/граница поля и фон ошибки |
| `danger-hover`, `danger-active` | `#90222e`, `#741a24` | Наведение и нажатие опасного действия с белой надписью |
| `backdrop` | `rgb(15 23 42 / 45%)` | Затемнение за модальным окном |

Граница прототипа `#9aa8b5` давала 2,43:1 на белом; `border`
даёт 4,61:1. `divider` остаётся декоративным. `Badge`: `todo` — нейтральная
пара, `in_progress` — `primary` на `surface-selected`, `done` — успех.
Статус всегда подписан: «К выполнению», «В работе», «Готово».

## Типографика и размеры

- Семейство: `'Segoe UI', system-ui, -apple-system, sans-serif`.
- `h1`: 32/40 px, вес 700, трекинг `-0.02em`; `h2`: 24/32 px, 700;
  `h3`: 18/26 px, 600. Основной текст и контролы: 16/24 px, 400;
  подписи полей: 16/24 px, 600; статус и подсказки: 14/20 px, 400–600.
- Шкала отступов: 4, 8, 12, 16, 24, 32, 36 px. Между подписью и полем — 4,
  между контролами — 12, внутри карточки и формы — 16, между секциями — 24.
  Контейнер повторяет прототип: максимум 900 px, внешние поля не меньше 16 px,
  внутренний отступ `clamp(16px, 4vw, 36px)`.
- Радиусы: 6 px для контролов, 8 px для карточек, 16 px для основного
  контейнера и модального окна. У кнопки и поля минимальная высота 44 px.
  Панель фильтров переносится на новую строку; модальное окно шириной
  не более 480 px помещается в viewport с полями 16 px и прокручивается внутри.

## Состояния и доступность

| Состояние | Представление и поведение |
|---|---|
| Обычное / наведение / нажатие | Основная и опасная кнопки используют свои токены; вторичная — `surface`, `surface-hover`, `surface-selected`. Текст контрастный, поведение доступно без наведения. |
| Фокус / выбранное | Кольцо видно при навигации с клавиатуры. Выбранное состояние обозначается фоном и `aria-pressed` для кнопок-переключателей; состояния полей используют нативные контролы. |
| Заблокировано / запрос | Нативный `disabled`, фон `surface-subtle`, текст `text-muted`, без hover. Сохранение блокирует повторную отправку; показываются «Сохраняем…» и состояние `aria-busy` у формы. |
| Ошибка поля / формы | `aria-invalid`, подпись ошибки и `aria-describedby`; цвет дополняет текст. Ответ API показывается над формой через `role="alert"`, введённое остаётся. |
| Загрузка / пусто / ошибка списка | `Spinner` с текстом при загрузке, отдельная карточка с действием при пустом списке; для пустой выборки с фильтрами — «Сбросить». При ошибке — сообщение и «Повторить» с прежними параметрами. |
| Заполнено | Доступны фильтры, редактирование и пагинация. Дедлайн отображается в локальном времени; отсутствие срока подписано. |
| Подтверждение удаления | Диалог называет запись, фокус начинает с «Отмена». Esc и клик по фону равнозначны отмене. После отмены фокус возвращается к кнопке открытия; после успешного удаления кнопки уже нет, поэтому фокус переходит к заголовку списка. |

## Контракты пропсов

Типы для React 19. `Button` и поля сохраняют нативное клавиатурное
поведение; компоненты не выполняют сетевые запросы. Поля получают управляемые
значения, контролы формы принимают нативные `name`, `required` и `disabled`.

```ts
import type { ComponentPropsWithoutRef, ReactNode, Ref, RefObject } from 'react'

type ButtonProps = Omit<ComponentPropsWithoutRef<'button'>, 'children' | 'aria-busy'> & {
  children: ReactNode
  variant?: 'primary' | 'secondary' | 'danger'
  size?: 'sm' | 'md'
  loading?: boolean
  loadingLabel?: string
  ref?: Ref<HTMLButtonElement>
}

type FieldProps = {
  id: string
  label: string
  value: string
  onValueChange: (value: string) => void
  hint?: string
  error?: string
}

type InputProps = FieldProps & Omit<ComponentPropsWithoutRef<'input'>,
  keyof FieldProps | 'defaultValue' | 'onChange' | 'children' | 'type' | 'aria-invalid'> & {
  type?: 'text' | 'datetime-local'
}

type SelectProps = FieldProps & Omit<ComponentPropsWithoutRef<'select'>,
  keyof FieldProps | 'defaultValue' | 'onChange' | 'children' | 'multiple' | 'aria-invalid'> & {
  options: readonly { value: string; label: string; disabled?: boolean }[]
}

type CardProps = {
  children: ReactNode
  title?: string
  headingLevel?: 2 | 3
  actions?: ReactNode
}

type BadgeProps = {
  status: 'todo' | 'in_progress' | 'done'
}

type SpinnerProps = { size?: 'sm' | 'md' } & (
  | { decorative: true; label?: never }
  | { decorative?: false; label: string }
)

type ModalProps = {
  open: boolean
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  initialFocusRef?: RefObject<HTMLElement | null>
  onClose: (reason: 'escape' | 'close-button' | 'backdrop') => void
}
```

| Компонент | Правила контракта |
|---|---|
| `Button` | По умолчанию `type="button"`, `variant="secondary"`, `size="md"`. Размер `sm` уменьшает текст и горизонтальный отступ, но сохраняет высоту от 44 px. `loading` включает `disabled` и `aria-busy`; надпись берётся из `loadingLabel`, иначе сохраняется `children`. |
| `Input` | По умолчанию `type="text"`. Дедлайн принимает локальное значение, преобразование в UTC делает экран. Описание задачи остаётся многострочным `textarea` с теми же правилами подписи и ошибки. |
| `Select` | Нативный одиночный выбор. Пустая опция передаётся явно: «Все» для фильтра, «Выберите дисциплину» для формы. |
| `Card` | Нейтральная поверхность, без собственной интерактивности; заголовок по умолчанию `h3`. Действия передаются в `actions`. |
| `Badge` | Неинтерактивная метка с подписью по статусу; изменение статуса — через `Select`. |
| `Spinner` | При самостоятельном использовании — `role="status"` и читаемая подпись. Рядом с уже озвучиваемым текстом — `decorative` и `aria-hidden`. При `prefers-reduced-motion` остаётся статичный индикатор. |
| `Modal` | Нативный `<dialog>` с `showModal()`, привязкой названия/описания и фокусом внутри. Escape, клик по фону и кнопка закрытия вызывают `onClose` без подтверждения. Родитель управляет `open`. Подтверждение задаётся обычной кнопкой в `footer`. |

`Input` и `Select` связывают уникальный `id` с видимой подписью.
`aria-describedby` объединяет переданные извне ссылки с ID подсказки
и ошибки, если эти сообщения показаны.

## Контраст: пары для ручной проверки

WCAG AA: обычный текст ≥ 4,5:1; граница контролов и индикатор фокуса ≥ 3:1
к соседнему фону. Декоративный разделитель не обозначает границу контрола.

| Пара: передний план / фон | Отношение |
|---|---:|
| `#1f2933` / `#ffffff`, `#f5f7fa`, `#f0f4f8`, `#eef2f7`, `#dceaff` | 14,76 / 13,75 / 13,35 / 13,12 / 12,12 |
| `#52606d` / `#ffffff`, `#eef2f7` | 6,46 / 5,74 |
| `#ffffff` / `#315f96`, `#244a76`, `#193859` | 6,55 / 9,07 / 11,99 |
| `#ffffff` / `#b02a37`, `#90222e`, `#741a24` | 6,50 / 8,56 / 10,96 |
| `#3e4c59` / `#eef2f7`; `#146c43` / `#e6f6ec`; `#b02a37` / `#fdecec` | 7,84 / 5,76 / 5,69 |
| `#b02a37` / `#ffffff`, `#eef2f7` (ошибка поля) | 6,50 / 5,78 |
| `#657789` / `#ffffff`, `#eef2f7`, `#f0f4f8`, `#dceaff` (граница) | 4,61 / 4,10 / 4,17 / 3,79 |
| `#315f96` / `#ffffff`, `#f5f7fa`, `#eef2f7`, `#f0f4f8`, `#dceaff` (фокус / «В работе») | 6,55 / 6,10 / 5,82 / 5,92 / 5,38 |

Команда для ручной проверки одной пары в Node.js (подставьте две строки
HEX без `#`):

```powershell
node -e "const L=h=>h.match(/../g).reduce((a,c,i)=>{const s=parseInt(c,16)/255;return a+(s<=.04045?s/12.92:((s+.055)/1.055)**2.4)*[.2126,.7152,.0722][i]},0);const [a,b]=process.argv.slice(1).map(L);console.log(((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(2)+':1')" 315f96 ffffff
```

Фактический вывод команды в текущей сессии для `#315f96` и `#ffffff`:

```text
6.55:1
```
