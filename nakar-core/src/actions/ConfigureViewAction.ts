import { match } from 'ts-pattern';
import type { ScenarioActionData } from '../scenario/ScenarioActionData';
import { CanvasAction } from './CanvasAction';
import type { CanvasActionContext } from './CanvasActionContext';

/**
 * Applies one scenario visualization instruction to the draft view settings.
 */
export class ConfigureViewAction extends CanvasAction {
  /**
   * Display title of the object or action.
   */
  public readonly title: string = 'Configure view';

  /**
   * Requested follow-up physics duration policy for the action.
   */
  public override readonly physics: CanvasAction['physics'] = 'short';

  /** Visualization instructions preserve graph history and redo entries. */
  public override readonly history: boolean = false;

  /**
   * Retains one serialized visualization instruction for later application.
   * @param _data - Data object or snapshot used to initialize the operation.
   */
  public constructor(
    private readonly _data: Exclude<
      ScenarioActionData,
      {
        /**
         * Discriminator selecting the concrete event, operation or relationship type.
         */
        type:
          | 'layout'
          | 'compressNodes'
          | 'connectResultNodes'
          | 'compressRelationships'
          | 'resetVisualization';
      }
    >,
  ) {
    super();
  }

  /**
   * Applies one scenario visualization instruction to the draft view settings.
   * @param context - Isolated draft and delegates used by this action.
   */
  public override apply(context: CanvasActionContext): void {
    const data: typeof this._data = this._data;
    type Instruction<T extends typeof data.type> = typeof data & { type: T };
    match(data)
      .with(
        { type: 'setGrowNodesBasedOnDegree' },
        (action: Instruction<'setGrowNodesBasedOnDegree'>): void => {
          context.settings.setFactor('grow', action.factor);
        },
      )
      .with(
        { type: 'setRelationshipClusterSize' },
        (action: Instruction<'setRelationshipClusterSize'>): void => {
          context.settings.setFactor('relationships', action.factor);
        },
      )
      .with(
        { type: 'setNodeColor' },
        (action: Instruction<'setNodeColor'>): void => {
          context.settings.label(action.label).colorIndex = action.colorIndex;
        },
      )
      .with(
        { type: 'setNodeRadius' },
        (action: Instruction<'setNodeRadius'>): void => {
          context.settings.label(action.label).radius = action.radius;
          context.settings.label(action.label).customRadius = true;
        },
      )
      .with(
        { type: 'setNodeTitleProperty' },
        (action: Instruction<'setNodeTitleProperty'>): void => {
          context.settings.label(action.label).titleProperty = action.property;
          context.settings.label(action.label).customTitleProperty = true;
        },
      )
      .with(
        { type: 'setRelationshipColor' },
        (action: Instruction<'setRelationshipColor'>): void => {
          context.settings.edge(action.edgeType).colorIndex = action.colorIndex;
          context.settings.edge(action.edgeType).customColor = true;
        },
      )
      .with(
        { type: 'setRelationshipWidth' },
        (action: Instruction<'setRelationshipWidth'>): void => {
          context.settings.edge(action.edgeType).width = action.width;
          context.settings.edge(action.edgeType).customWidth = true;
        },
      )
      .exhaustive((): undefined => undefined);
  }
}
