import Handlebars from 'handlebars';
import { match } from 'ts-pattern';
import type {
  DatabaseSource,
  NodeConfiguration,
  RamenEdgeTitleRule,
} from '../data/DatabaseSource';
import type { ProjectConfigurationChange } from '../data/ProjectConfiguration';
import type { RoomData } from '../data/RoomData';
import { InvalidDataError } from '../error/InvalidDataError';
import { ForbiddenError } from '../error/ForbiddenError';
import { SSet } from '../internal/set/Set';

function requireText(value: string, field: string): void {
  if (value.trim() === '') {
    throw new InvalidDataError(field + ' must not be blank.');
  }
}

function validateNodeConfigurations(
  configurations: readonly NodeConfiguration[],
): void {
  for (const config of configurations) {
    requireText(config.label, 'Node configuration label');
    requireText(config.property, 'Node configuration property');
    requireText(config.linkTemplate, 'Node configuration URL template');
    try {
      Handlebars.parse(config.linkTemplate);
    } catch {
      throw new InvalidDataError('Invalid node configuration URL template.');
    }
    const pattern: string =
      config.type === 'image' ? (config.valueRegex?.trim() ?? '') : '';
    if (pattern !== '') {
      try {
        new RegExp(pattern);
      } catch {
        throw new InvalidDataError('Invalid node image regular expression.');
      }
    }
  }
}

function validateRamenRules(rules: readonly RamenEdgeTitleRule[]): void {
  const types: SSet<string> = new SSet<string>();
  for (const rule of rules) {
    requireText(rule.annotationType, 'Annotation type');
    if (types.has(rule.annotationType)) {
      throw new InvalidDataError('Annotation types must be unique.');
    }
    types.add(rule.annotationType);
  }
}

export function validateProjectConfigurationChange(
  room: RoomData,
  change: ProjectConfigurationChange,
): void {
  const requireSource = (id: string): DatabaseSource => {
    const source: DatabaseSource | undefined = room.sources.find(
      (entry: DatabaseSource): boolean => entry.id === id,
    );
    if (source === undefined) {
      throw new ForbiddenError('Graph source does not belong to the project.');
    }
    return source;
  };

  match(change)
    .with(
      { type: 'saveSource' },
      (
        input: Extract<ProjectConfigurationChange, { type: 'saveSource' }>,
      ): void => {
        requireText(input.source.id, 'Source ID');
        validateNodeConfigurations(input.source.nodeConfigurations ?? []);
        if (input.source.type === 'ramen') {
          validateRamenRules(input.source.edgeTitleRules);
        }
        if (input.connection !== undefined) {
          const url: URL | null = URL.parse(input.connection.url);
          const protocols: string[] =
            input.source.type === 'neo4j' || input.source.type === 'ramen'
              ? [
                  'bolt:',
                  'bolt+s:',
                  'bolt+ssc:',
                  'neo4j:',
                  'neo4j+s:',
                  'neo4j+ssc:',
                ]
              : ['https:', 'http:'];
          if (
            url === null ||
            url.hostname === '' ||
            !protocols.includes(url.protocol) ||
            url.username !== '' ||
            url.password !== ''
          ) {
            throw new InvalidDataError('Invalid database connection URL.');
          }
        }
      },
    )
    .with(
      { type: 'deleteSource' },
      (
        input: Extract<ProjectConfigurationChange, { type: 'deleteSource' }>,
      ): void => {
        requireSource(input.sourceId);
      },
    )
    .with(
      { type: 'setNodeConfigurations' },
      (
        input: Extract<
          ProjectConfigurationChange,
          { type: 'setNodeConfigurations' }
        >,
      ): void => {
        requireSource(input.sourceId);
        validateNodeConfigurations(input.configurations);
      },
    )
    .with(
      { type: 'setRamenEdgeTitleRules' },
      (
        input: Extract<
          ProjectConfigurationChange,
          { type: 'setRamenEdgeTitleRules' }
        >,
      ): void => {
        if (requireSource(input.sourceId).type !== 'ramen') {
          throw new InvalidDataError('RAMEN rules require a RAMEN source.');
        }
        validateRamenRules(input.rules);
      },
    )
    .with(
      { type: 'setWikidataLanguage' },
      (
        input: Extract<
          ProjectConfigurationChange,
          { type: 'setWikidataLanguage' }
        >,
      ): void => {
        if (requireSource(input.sourceId).type !== 'wikidata') {
          throw new InvalidDataError(
            'A Wikidata language requires a Wikidata source.',
          );
        }
      },
    )
    .with(
      { type: 'saveScenario' },
      (
        input: Extract<ProjectConfigurationChange, { type: 'saveScenario' }>,
      ): void => {
        if (input.scenario.projectId !== room.projectId) {
          throw new ForbiddenError('Scenario does not belong to the project.');
        }
        requireText(input.scenario.id, 'Scenario ID');
        for (const query of input.scenario.queries) {
          requireSource(query.sourceId);
        }
        const parameters: SSet<string> = new SSet<string>();
        for (const parameter of input.scenario.parameters) {
          requireText(parameter.identifier, 'Parameter identifier');
          if (parameters.has(parameter.identifier)) {
            throw new InvalidDataError('Parameter identifiers must be unique.');
          }
          parameters.add(parameter.identifier);
        }
      },
    )
    .with(
      { type: 'deleteScenario' },
      (
        input: Extract<ProjectConfigurationChange, { type: 'deleteScenario' }>,
      ): void => {
        requireText(input.scenarioId, 'Scenario ID');
      },
    )
    .with(
      { type: 'saveScenarioGroup' },
      (
        input: Extract<
          ProjectConfigurationChange,
          { type: 'saveScenarioGroup' }
        >,
      ): void => {
        requireText(input.group.id, 'Scenario group ID');
        for (const id of input.group.scenarioIds) {
          requireText(id, 'Scenario ID');
        }
      },
    )
    .with(
      { type: 'deleteScenarioGroup' },
      (
        input: Extract<
          ProjectConfigurationChange,
          { type: 'deleteScenarioGroup' }
        >,
      ): void => {
        requireText(input.groupId, 'Scenario group ID');
      },
    )
    .with(
      { type: 'setMergeRules' },
      (
        input: Extract<ProjectConfigurationChange, { type: 'setMergeRules' }>,
      ): void => {
        for (const rule of input.rules) {
          requireSource(rule.leftSourceId);
          requireSource(rule.rightSourceId);
          requireText(rule.leftLabel, 'Left node label');
          requireText(rule.rightLabel, 'Right node label');
          requireText(rule.leftProperty, 'Left property');
          requireText(rule.rightProperty, 'Right property');
        }
      },
    )
    .otherwise((): never => {
      throw new InvalidDataError('Unsupported project configuration change.');
    });
}
