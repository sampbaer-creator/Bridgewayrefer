https://animate-ui.com/docs/primitives/animate-ui/copy-button

# Copy Button (/docs/primitives/animate-ui/copy-button)



## Installation [#installation]

```bash
npm install @animate-ui/react motion
```

## Usage [#usage]

```tsx
import {
  CopyButton,
  CopyButtonIcon,
} from '@animate-ui/react/primitives/buttons/copy';

export function CopyCommand() {
  return (
    <CopyButton content="npx animate-ui init" aria-label="Copy">
      <CopyButtonIcon icon={<CopyIcon />} copiedIcon={<CheckIcon />} />
    </CopyButton>
  );
}
```

A click writes `content` to the clipboard (`navigator.clipboard.writeText`). Once it's written, the button is copied (`data-copied`) for `delay` milliseconds, then goes back. Copying again restarts the delay. Read the state in your own parts with `useCopyButton()`.

## Animation [#animation]

* Once copied, the copy icon shrinks to half its size into a light blur (`blur(2px)`) as it fades out, while the check grows out of the same blur in its place, over 0.15s with an ease-out (`cubic-bezier(0.23, 1, 0.32, 1)`). It swaps back the same way after `delay`. Nothing animates on mount.
* Pressing scales the button to `tapScale` (0.97), on Motion's spring for scale (`stiffness: 550, damping: 30`). It doesn't scale on hover, unless you set `hoverScale`.
* `<AnimateUIProvider tempo>` paces the swap and the press spring (not `delay`).
* Under reduced motion, the icons crossfade through their blur without scaling, and the button doesn't scale.

## API Reference [#api-reference]

### CopyButton [#copybutton]

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `content` (required) | `string` |  | The text written to the clipboard on click. |
| `copied` | `boolean` |  | Whether the content was just copied (controlled). While it is `true`, clicks copy nothing. |
| `defaultCopied` | `boolean` | `false` | Whether the content was just copied, initially. |
| `onCopiedChange` | `(copied: boolean, content?: string) => void` |  | Called with `true` and the content once it is copied, and with `false` once `delay` has passed. |
| `delay` | `number` | `3000` | Time the button stays copied, in milliseconds. |
| `hoverScale` | `number` | `1` | Scale of the button on hover. The buttons answer the press, not the hover: none unless you set one. |
| `tapScale` | `number` | `0.97` | Scale of the button while pressed. |
| `transition` | `Transition` | `{ type: 'spring', stiffness: 550, damping: 30, restSpeed: 10 }` | Transition of the tap (and hover) scale. |
| `asChild` | `boolean` | `false` | Render your child element instead of a `button`. |
| `...props` | `HTMLMotionProps<'button'>` |  | Props of the button. |

### CopyButtonIcon [#copybuttonicon]

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `icon` (required) | `React.ReactNode` |  | The icon shown until the content is copied. |
| `copiedIcon` (required) | `React.ReactNode` |  | The icon shown once the content is copied. |
| `transition` | `Transition` | `{ duration: 0.15, ease: [0.23, 1, 0.32, 1] }` | Transition of the swap. |
| `...props` | `React.ComponentProps<'span'>` |  | Props of the span holding the icons. |

### Data attributes [#data-attributes]

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `data-copied` | `present` |  | On the button while the content is copied. |
