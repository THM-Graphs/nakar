import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ViewSettings } from 'nakar-core/view-settings';
import { Node } from './index';
import { GraphTestData } from './testing/GraphTestData.test';

describe('Node', (): void => {
  describe('getTitle', (): void => {
    it('uses the first nonblank configured property', (): void => {
      // given
      const node: Node = Node.fromPlain({
        ...GraphTestData.node('n'),
        properties: { properties: { blank: ' ', name: 'Ada', alias: 'A' } },
      });
      const settings: ViewSettings = ViewSettings.fromPlain({
        labelSettings: {
          person: {
            customTitleProperty: true,
            titleProperty: 'blank, name, alias',
          },
        },
      });

      // when
      const title: string = node.getTitle(settings);

      // then
      assert.equal(title, 'Ada');
    });
    it('gives an exact property name precedence over splitting on commas', (): void => {
      // given
      const exactProperty: string = 'name,alias';
      const node: Node = Node.fromPlain({
        ...GraphTestData.node('n'),
        properties: {
          properties: { [exactProperty]: 'Exact title', name: 'Ada' },
        },
      });
      const settings: ViewSettings = ViewSettings.fromPlain({
        labelSettings: {
          person: { customTitleProperty: true, titleProperty: 'name,alias' },
        },
      });

      // when
      const title: string = node.getTitle(settings);

      // then
      assert.equal(title, 'Exact title');
    });
    it('uses the cluster title for a compressed node', (): void => {
      // given
      const node: Node = Node.fromPlain({
        ...GraphTestData.node('n'),
        compressed: ['a', 'b'],
      });
      const settings: ViewSettings = ViewSettings.default();

      // when
      const title: string = node.getTitle(settings);

      // then
      assert.equal(title, 'person Cluster');
    });
    it('falls back to labels when no property provides a title', (): void => {
      // given
      const node: Node = Node.fromPlain({
        ...GraphTestData.node('n'),
        properties: { properties: {} },
      });
      const settings: ViewSettings = ViewSettings.default();

      // when
      const title: string = node.getTitle(settings);

      // then
      assert.equal(title, 'person');
    });
  });
  describe('fromPlain', (): void => {
    it('restores valid URLs and ignores invalid URLs', (): void => {
      // given
      const plain: ReturnType<Node['toPlain']> = {
        ...GraphTestData.node('n'),
        url: 'https://example.org/person',
        coverImageUrl: 'invalid',
      };

      // when
      const node: Node = Node.fromPlain(plain);

      // then
      assert.equal(node.url?.href, plain.url);
      assert.equal(node.coverImageUrl, null);
    });
  });
  describe('copy', (): void => {
    it('keeps positions and property maps independent', (): void => {
      // given
      const node: Node = Node.fromPlain(GraphTestData.node('n'));

      // when
      const copied: Node = node.copy();
      copied.position.x = 50;
      copied.properties.properties.set('name', 'Changed');

      // then
      assert.equal(node.position.x, 2);
      assert.equal(node.properties.getStringValueOfProperty('name'), 'n');
    });
  });
});
