https://animate-ui.com/docs/primitives/animate-ui/tooltip

# Tooltip (/docs/primitives/animate-ui/tooltip)



## Installation [#installation]

```bash
npm install @animate-ui/react motion
```

The popup is positioned with [Floating UI](https://floating-ui.com), a peer dependency of this primitive:

```bash
npm install @floating-ui/react
```

## Usage [#usage]

```tsx
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@animate-ui/react/primitives/tooltip';

export function Toolbar() {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button aria-label="Bold">B</button>
        </TooltipTrigger>
        <TooltipContent className="rounded-md bg-foreground px-3 py-1.5 text-xs text-background">
          <TooltipArrow className="size-2.5 fill-foreground" />
          <p>Bold</p>
        </TooltipContent>
      </Tooltip>

      <Tooltip side="bottom">
        <TooltipTrigger asChild>
          <button aria-label="Italic">I</button>
        </TooltipTrigger>
        <TooltipContent className="rounded-md bg-foreground px-3 py-1.5 text-xs text-background">
          <TooltipArrow className="size-2.5 fill-foreground" />
          <p>Italic</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
```

Unlike the library tooltips, this one is Animate UI's own: no Radix UI, Base UI or React Aria underneath. `TooltipContent` renders nothing where it is written: it declares what the provider's single popup shows when its trigger is hovered or focused. Its content is laid out in a layer inside the popup (which takes the popup's `display`, flex and grid layout), and its `TooltipArrow` is drawn by the popup itself, outside that layer. The layer keeps the content from stretching while the popup resizes between triggers: no `layout` prop is needed on it (one would correct it twice).

## Animation [#animation]

The motion of Animate UI v1's Tooltip, on a spring a touch calmer than the library tooltips':

* The popup grows from 0.7 and fades in from the point facing its trigger, like the Radix UI, Base UI and React Aria tooltips, on a spring as quick as theirs but a touch calmer (stiffness 400, damping 31: it goes about 2% past its size before it settles, theirs about 4%), and goes back the same way when it closes.
* Hovering the next trigger while a tooltip is showing doesn't close it: the popup and its arrow glide to the new trigger and resize to the new content (a shared layout animation), on the same spring. Right after a tooltip closes (within `closeDelay`), the next one opens without the `openDelay`.
* Meanwhile its content changes in the way the popup goes, like a tab panel: the previous label leaves the other way into a 6px blur, fading out and sliding 40px in 0.13s, and the next one slides 40px in from the side the popup goes to, out of the blur, showing from the start of its slide (0.34s, so its slide outlasts the popup's glide, which goes the other way on screen). Moving right, the previous label leaves to the left and the next comes from the right; moving up, the previous one goes down and the next comes from above. It follows the triggers on screen, so right to left and stacked triggers too. Neither label is ever stretched by the popup resizing: both are shown at their size, around the point the popup grows from, and clipped by the popup. The arrow only glides. Going back and forth faster than that, a label coming back goes on from where it is, and the one that was coming in leaves from where it is. Nothing of this on the first open or the close.
* With `asChild`, the same happens inside the child, which is the popup.
* `<AnimateUIProvider tempo>` paces the spring and the swap.
* Under reduced motion, the popup only fades, and moving between triggers jumps, its content changing at once.

## API Reference [#api-reference]

### TooltipProvider [#tooltipprovider]

Holds the shared popup. Every `Tooltip` must be inside one.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `children` (required) | `React.ReactNode` |  | The tooltips. |
| `id` | `string` |  | Identifies the shared popup (its layout id). Defaults to a generated id. |
| `openDelay` | `number` | `0` | Delay in milliseconds before a tooltip opens. |
| `closeDelay` | `number` | `300` | Delay in milliseconds before a tooltip closes. A tooltip opened within this window after one closed opens at once. |
| `transition` | `Transition` | `{ type: 'spring', stiffness: 400, damping: 31 }` | Transition of the entrance, of the exit and of the move between triggers. |

### Tooltip [#tooltip]

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `children` (required) | `React.ReactNode` |  | The trigger and the content. |
| `side` | `"top" \| "bottom" \| "left" \| "right"` | `"top"` | Which side of the trigger the popup is placed on. It flips when there is no room. |
| `sideOffset` | `number` | `10` | Distance in pixels from the trigger. |
| `align` | `"start" \| "center" \| "end"` | `"center"` | How the popup is aligned on that side. |
| `alignOffset` | `number` | `0` | Offset in pixels from the alignment. |

### TooltipTrigger [#tooltiptrigger]

Opens the tooltip on hover and focus, and closes it on leave, blur, a press, <kbd>Escape</kbd>, scroll and resize. While open, it gets `aria-describedby` pointing at the popup (`role="tooltip"`).

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `asChild` | `boolean` | `false` | Render the child element instead of a div, merging their props and behavior. |
| `...props` | `HTMLMotionProps<'div'>` |  | Props of the trigger. It gets `data-state`, `data-side` and `data-align`. |

### TooltipContent [#tooltipcontent]

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `asChild` | `boolean` | `false` | Render the child element instead of a div, merging their props and behavior. |
| `...props` | `HTMLMotionProps<'div'>` |  | Props of the popup, rendered in a portal. It gets `role="tooltip"`, `data-state`, `data-side` and `data-align`. |

### TooltipArrow [#tooltiparrow]

Place it inside `TooltipContent`.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `withTransition` | `boolean` | `true` | Glide the arrow with the popup when it moves. |
| `...props` | `Omit<React.ComponentProps<typeof motion.create(FloatingArrow)>, 'context'>` |  | Props of Floating UI's arrow (an `<svg>`) and Motion props, except `context`. |

### useGlobalTooltip, useTooltip [#useglobaltooltip-usetooltip]

Return the provider's and the tooltip's state: the current tooltip, `showTooltip`, `hideTooltip`, `hideImmediate`, the `transition` and the reference element; the tooltip's props, side, alignment, offsets and id.
