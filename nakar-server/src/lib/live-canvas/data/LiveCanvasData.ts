import { Graph } from 'nakar-core/graph';
import { UndoWrapper } from 'nakar-core/undo';
import { ViewSettings } from 'nakar-core/view-settings';
import type { LiveCanvasUser } from './LiveCanvasUser';
import z from 'zod';

export class LiveCanvasData {
  // eslint-disable-next-line @typescript-eslint/typedef
  public static readonly schema = z.object({
    undoableData: Graph.schema,
    viewSettings: ViewSettings.schema,
  });

  private readonly _undoableData: UndoWrapper<Graph>;
  private _viewSettings: ViewSettings;
  private readonly _users: LiveCanvasUser[];

  public constructor() {
    this._undoableData = new UndoWrapper<Graph>(
      Graph.empty(),
      (dataToCopy: Graph): Graph => {
        return dataToCopy.copy();
      },
      { maximumStackSize: 10 },
    );
    this._viewSettings = ViewSettings.default();
    this._users = [];
  }

  public get undoableData(): UndoWrapper<Graph> {
    return this._undoableData;
  }

  public get viewSettings(): ViewSettings {
    return this._viewSettings;
  }

  public get users(): LiveCanvasUser[] {
    return this._users;
  }

  public set viewSettings(newValue: ViewSettings) {
    this._viewSettings = newValue;
  }

  public loadFromPlain(data: z.infer<typeof LiveCanvasData.schema>): void {
    this.undoableData.reset(Graph.fromPlain(data.undoableData));
    this.viewSettings = ViewSettings.fromPlain(data.viewSettings);
  }

  public toPlain(): z.infer<typeof LiveCanvasData.schema> {
    return {
      undoableData: this._undoableData.current.toPlain(),
      viewSettings: this._viewSettings.toPlain(),
    };
  }
}
