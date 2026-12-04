https://animate-ui.com/docs/primitives/animate-ui/tabs


# Tabs (/docs/primitives/animate-ui/tabs)



## Installation [#installation]

```bash
npm install @animate-ui/react motion
```

## Usage [#usage]

```tsx
import {
  Tabs,
  TabsContent,
  TabsContents,
  TabsHighlight,
  TabsHighlightItem,
  TabsList,
  TabsTrigger,
} from '@animate-ui/react/primitives/tabs';

export function Settings() {
  return (
    <Tabs defaultValue="account">
      <TabsHighlight className="absolute inset-0 rounded-md bg-background">
        <TabsList className="flex rounded-lg bg-muted p-1">
          <TabsHighlightItem value="account" className="flex-1">
            <TabsTrigger value="account">Account</TabsTrigger>
          </TabsHighlightItem>
          <TabsHighlightItem value="password" className="flex-1">
            <TabsTrigger value="password">Password</TabsTrigger>
          </TabsHighlightItem>
        </TabsList>
      </TabsHighlight>
      <TabsContents>
        <TabsContent value="account">
          Make changes to your account here.
        </TabsContent>
        <TabsContent value="password">Change your password here.</TabsContent>
      </TabsContents>
    </Tabs>
  );
}
```

Unlike the library tabs, these are Animate UI's own: no Radix UI, Base UI or React Aria underneath. `TabsHighlight` and `TabsHighlightItem` are optional; without them, style the active trigger with `data-state="active"`. Without `defaultValue`, the first trigger is selected.

## Animation [#animation]

* The highlight slides to the selected trigger on a spring (stiffness 300, damping 30): one surface is handed from the previous trigger to the new one, at full opacity ([Highlight](/docs/primitives/animate-ui/highlight)).
* Panels sit side by side and slide to the selected one on a critically damped spring (stiffness 300, damping 35): they glide into place without bouncing past it. The container's height follows the active panel on the same spring. Mounted hidden (in a closed panel, or a tab waiting its turn), the container shows at its height once it's on screen, without growing in. Inactive panels blur (4px, spring with stiffness 300, damping 30) and are `inert`.
* Keyboard: arrow keys move to the next or previous enabled trigger (wrapping) and select it, Home and End jump to the ends; only the selected trigger is in the Tab order. Keyboard selection animates exactly like a click.
* `<AnimateUIProvider tempo>` paces every spring.
* Under reduced motion, the highlight, panels and height change at once.

## API Reference [#api-reference]

### Tabs [#tabs]

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `defaultValue` | `string` |  | The tab selected at first (uncontrolled). Defaults to the first trigger. |
| `value` | `string` |  | The selected tab (controlled). |
| `onValueChange` | `(value: string) => void` |  | Called with the tab to select (controlled). |
| `orientation` | `'horizontal' \| 'vertical'` | `'horizontal'` | Arrow keys that move between triggers: Left/Right (mirrored in RTL) or Up/Down. Sets `aria-orientation` on the list. |
| `...props` | `React.ComponentProps<'div'>` |  | Props of the root. |

### TabsHighlight [#tabshighlight]

Takes the [Highlight](/docs/primitives/animate-ui/highlight#highlight) props, except `controlledItems` and `value`.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `transition` | `Transition` | `{ type: 'spring', stiffness: 300, damping: 30 }` | Transition of the highlight. |

### TabsHighlightItem [#tabshighlightitem]

Takes the [HighlightItem](/docs/primitives/animate-ui/highlight#highlightitem) props.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `value` (required) | `string` |  | Value of the trigger it wraps. |

### TabsList [#tabslist]

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `...props` | `React.ComponentProps<'div'>` |  | Props of the list (`role="tablist"`). |

### TabsTrigger [#tabstrigger]

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `asChild` | `boolean` | `false` | Render the child element instead of a button, merging their props and behavior. |
| `value` (required) | `string` |  | Value of the tab. |
| `...props` | `HTMLMotionProps<'button'>` |  | Props of the button (`role="tab"`, `aria-selected`, `aria-controls`). `disabled` triggers are skipped by the arrow keys; an own `id` is kept and referenced by the panel. |

### TabsContents [#tabscontents]

Holds the panels and animates between them.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `transition` | `Transition` | `{ type: 'spring', stiffness: 300, damping: 35, restDelta: 0.01 }` | Transition of the slide and the height. |
| `...props` | `HTMLMotionProps<'div'>` |  | Props of the container. |

### TabsContent [#tabscontent]

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `asChild` | `boolean` | `false` | Render the child element instead of a div, merging their props and behavior. |
| `value` (required) | `string` |  | Value of the tab. |
| `...props` | `HTMLMotionProps<'div'>` |  | Props of the panel (`role="tabpanel"`, `aria-labelledby`). An own `id` is kept and referenced by the trigger. |

### useTabs [#usetabs]

Returns `activeValue`, `handleValueChange`, `orientation`, and `getTriggerId` / `getContentId` to link your own parts by id.
