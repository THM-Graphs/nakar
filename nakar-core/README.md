# NAKAR Core

Der Kern verwaltet pro Instanz einen Canvas mit Graph, Szenarien,
Visualisierung, Sitzungen und Physik. Die einbettende Anwendung stellt
Berechtigungsprüfung, Persistenz, Abfrageausführung, Ereignisverarbeitung und
Laufzeitfunktionen über Delegate-Schnittstellen bereit. Damit lässt sich der Kern in Node.js, im
Browser oder in Electron einbetten.

## Contribution Guide

```sh
npm ci
npm run build
npm run test
npm run lint
npm run format
```

## Verwendung

[`src/index.ts`](./src/index.ts) definiert die öffentliche Schnittstelle für den Canvas, die Aktionen und
die Delegate-Schnittstellen.

```ts
import {
  CanvasUser,
  LiveCanvas,
  LoadScenarioAction,
  type CanvasDelegates,
} from 'nakar-core';

declare const delegates: CanvasDelegates;

const canvas = new LiveCanvas(
  { id: 'canvas-id', title: 'Untersuchung' },
  delegates,
);
const actor = new CanvasUser({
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
  // Snapshot und Histogramm an die Oberfläche übergeben.
} finally {
  await canvas.destroy();
}
```
