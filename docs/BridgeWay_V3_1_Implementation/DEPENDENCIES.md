# Dependency and compatibility review

This is a static review of the supplied references, not a repository or runtime audit.

1. Inspect package.json, lockfile, components.json, tsconfig paths, CSS/Tailwind setup and current primitive imports in src/bridgeway-web. Confirm Next.js/React versions.
2. Magic UI references use utility classes and most use @/lib/utils cn; verify styling support and Motion. Interactive Hover Button uses lucide-react.
3. Aceternity core Carousel/Card is not supplied; the CLI command and useOutsideClick hook are supplied. Inspect registry contents before installing, including dependencies. Demo appears twice; preserve original raw reference.
4. Animate UI references require @animate-ui/react and motion; Tooltip also explicitly requires @floating-ui/react. Tabs, Copy Button and Tooltip use Animate UI own primitives. Switch and Checkbox samples use Radix; Switch source URL points to Base UI, so resolve discrepancy. Do not install all primitive families.
5. Motion Primitives Popover/Dialog import @/hooks/useClickOutside and @/lib/utils. Hook source is absent; Aceternity hook has a different API and path. Reuse or adapt existing hook after inspection.
6. Stepper uses @hugeicons/react and @hugeicons/core-free-icons, plus Stepper.css. Consider existing icon library instead of adding another if behavior is preserved. Demo input contains misplaced Stepper props.
7. Uiverse HTML/CSS needs React conversion, scoped selectors, accessible names and original attribution. All three supplied Uiverse entries explicitly state MIT; confirm complete license terms and retain notices. Other source licenses are not established by the upload. Verify before commercial use. Demo photos and video are not cleared for reuse merely by inclusion.
8. Do not run extracted shell snippets blindly. Inspect commands, pin compatible versions, use existing package manager, review changes and build/test.
