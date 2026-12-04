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
