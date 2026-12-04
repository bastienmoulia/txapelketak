---
description: 'Conventions for Angular source files in this repository.'
applyTo: 'src/**/*.{ts,html,css,scss}'
---

# Angular and TypeScript

- Follow the strict TypeScript settings in `tsconfig.json`; avoid `any`.
- Use standalone Angular components and directives. In this Angular version, omit `standalone: true`.
- Use signals for local state and `computed()` for derived state. Keep transformations pure; update signals with `set()` or `update()`.
- Use `input()` and `output()` for component APIs, and `inject()` for dependency injection.
- Lazy-load feature routes. Keep services focused and use `providedIn: 'root'` for application-wide singletons.
- Keep the default change-detection behavior. Add an explicit strategy only when profiling justifies it.
- Prefer Angular's built-in control flow (`@if`, `@for`, `@switch`) and class/style bindings over `ngClass` and `ngStyle`.
- Keep template expressions inexpensive; move substantial or repeated calculations into component state, computed signals, or pipes.
- Prefer reactive forms. Keep components focused, and use relative paths for component templates and styles.
- Use `NgOptimizedImage` for static image assets when applicable; it does not support inline base64 images.

# Accessibility

- Use semantic HTML, keyboard-accessible controls, visible focus, sufficient contrast, and meaningful accessible names.
- Give every icon-only button—including buttons that become icon-only at smaller screen sizes—a translated `ariaLabel` and translated `pTooltip`.
- Preserve focus and provide clear feedback when dialogs open, close, or report validation errors.
