# NAKAR Core

For each instance, the core manages a canvas with a graph, scenarios,
visualization, sessions, and physics. The embedding application provides
permission checks, persistence, query execution, event handling, and runtime
functionality through delegate interfaces. This allows the core to be embedded
in Node.js, a browser, or Electron.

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

## Usage

[`src/index.ts`](./src/index.ts) defines the public interface for the canvas, actions, and
delegate interfaces.

```ts
import { Canvas, User, LoadScenarioAction, type Delegates } from 'nakar-core';

declare const delegates: Delegates;

const canvas = new Canvas(
  { id: 'canvas-id', title: 'Investigation' },
  delegates,
);
const actor = new User({
  id: 'user-id',
  sessionId: 'session-id',
  username: 'Name',
  position: null,
});

try {
  await canvas.bootstrap();
  await canvas.addUser(actor);
  await canvas.execute(actor, new LoadScenarioAction('scenario-id'));

  const histogram = await canvas.getHistogram(actor);
  // Pass the snapshot and histogram to the UI.
} finally {
  await canvas.destroy();
}
```
