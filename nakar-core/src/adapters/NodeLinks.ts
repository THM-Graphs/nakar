import Handlebars from 'handlebars';
import type { NodeConfiguration } from '../data/DatabaseSource';
import type { NodeData } from '../data/NodeData';

interface CompiledNodeConfiguration {
  config: NodeConfiguration;
  template: HandlebarsTemplateDelegate;
  regex: RegExp | null;
}

/** Applies ordered link and image rules to source nodes after their properties have been resolved. */
export function applyNodeLinks(
  nodes: readonly NodeData[],
  configurations: readonly NodeConfiguration[],
): void {
  const rules: CompiledNodeConfiguration[] = [];
  for (const config of configurations) {
    try {
      const pattern: string =
        config.type === 'image' ? (config.valueRegex?.trim() ?? '') : '';
      rules.push({
        config,
        template: Handlebars.compile(config.linkTemplate),
        regex: pattern === '' ? null : new RegExp(pattern),
      });
    } catch {
      continue;
    }
  }

  for (const node of nodes) {
    node.url = null;
    node.coverImageUrl = null;
    for (const rule of rules) {
      const field: 'url' | 'coverImageUrl' =
        rule.config.type === 'image' ? 'coverImageUrl' : 'url';
      const value: unknown = node.properties[rule.config.property];
      if (
        node[field] !== null ||
        !node.labels.includes(rule.config.label) ||
        typeof value !== 'string' ||
        (rule.regex !== null && !rule.regex.test(value))
      ) {
        continue;
      }
      try {
        const url: URL = new URL(
          rule.template({
            value:
              rule.config.urlEncode === true
                ? encodeURIComponent(value)
                : value,
          }),
        );
        if (url.protocol === 'https:' || url.protocol === 'http:') {
          node[field] = url.href;
        }
      } catch {
        continue;
      }
    }
  }
}
