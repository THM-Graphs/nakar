import type { EventDelegate } from '../events/EventDelegate';
import type { CanvasEvent } from '../events/CanvasEvent';

export class MockEventDelegate implements EventDelegate {
  public events: CanvasEvent[] = [];

  public error: Error | null = null;

  public handleEvent(event: CanvasEvent): void {
    if (this.error !== null) {
      throw this.error;
    }
    this.events.push(event);
  }
}
