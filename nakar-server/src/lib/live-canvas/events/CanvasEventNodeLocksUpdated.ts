import type { SMap } from 'nakar-core/map';
import type { LiveCanvas } from '../LiveCanvas';

export interface CanvasEventNodeLocksUpdated {
  type: 'CanvasEventNodeLocksUpdated';
  canvas: LiveCanvas;
  locks: SMap<string, boolean>;
}
