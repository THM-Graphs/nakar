import type { PhysicalGraph } from 'nakar-core/physics';
import type { PhysicsPerformanceDto } from '../../schema/dtos/PhysicsPerformanceDto';

export interface WTEventPhysicsUpdate {
  type: 'WTEventPhysicsUpdate';
  graph: PhysicalGraph;
  performance: PhysicsPerformanceDto;
}
