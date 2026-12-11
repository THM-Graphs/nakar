import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ElementCreationReason, type Node } from 'nakar-core/graph';
import { Scenario } from 'nakar-core/scenario';
import { LiveCanvasData } from './LiveCanvasData';

test('LiveCanvasData restores a snapshot with node scenarios', (): void => {
  const data: LiveCanvasData = new LiveCanvasData();
  const snapshot: ReturnType<LiveCanvasData['toPlain']> = data.toPlain();
  const parsed: ReturnType<LiveCanvasData['toPlain']> =
    LiveCanvasData.schema.parse({
      ...snapshot,
      undoableData: {
        ...snapshot.undoableData,
        nodes: [
          {
            id: 'node',
            nativeId: 'native',
            labels: ['Person'],
            properties: { properties: {} },
            position: { x: 0, y: 0 },
            namesInQuery: [],
            locked: true,
            sourceId: 'database',
            sourceTitle: null,
            compressed: [],
            creationAction: ElementCreationReason.loadScenario,
            url: null,
            coverImageUrl: null,
            noteReferences: [],
            scenarioGroups: [
              {
                id: 'group',
                title: 'Group',
                scenarios: [
                  { id: 'scenario', title: 'Scenario', description: '' },
                ],
              },
            ],
          },
        ],
      },
    });
  data.loadFromPlain(parsed);

  const node: Node | null = data.undoableData.current.nodes.get('node');
  assert.ok(node);
  assert.equal(node.locked, true);
  const scenario: Scenario = node.scenarioGroups[0].scenarios[0];
  assert.ok(scenario instanceof Scenario);
  assert.equal(scenario.id, 'scenario');
  assert.equal(scenario.title, 'Scenario');
  assert.deepEqual(LiveCanvasData.schema.parse(data.toPlain()), parsed);
});
