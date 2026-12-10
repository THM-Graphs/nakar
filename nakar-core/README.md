# NAKAR Core

A core to be embedded in Node.js, a browser, or Electron.

## Contribution Guide

```sh
npm ci
npm run build
npm run test
npm run lint
npm run format
```

### Code conventions

- Use object-oriented design to encapsulate behavior in classes and interfaces. Do not declare consts or functions.
- Avoid classes that merely wrap plain data. Declare every property directly
  on the class.
- Declare every property or parameter as required. Use T | null when its value may be absent.
- Keep each declaration in its own file.
- Use named exports.
- Define plain data structures with Zod schemas.
- Do not use deconstructors.
- Document the public API with TypeDoc-compatible comments.
- Group related files in directories by domain.
- The host application supplies and configures delegates. It can use the
  default implementations provided by the library where available.
- The library supplies and configures adapters.

### Test structure

- Use one test file per class and one top-level `describe` block per class.
- Inside that block, add a `describe` block for each public API endpoint, such as a method, getter, or constructor.
- Add one `it()` test for each code path.
- Use `// given`, `// when`, `// then`.
- Omit `// when`, if you test a funktion/method call for (non-)throwing
