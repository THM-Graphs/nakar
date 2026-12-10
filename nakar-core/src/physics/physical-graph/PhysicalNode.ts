/** Geometry and movement state of a node in a physical graph. */
export interface PhysicalNode {
  /** Unique node identifier. */
  readonly id: string;

  /** Radius used for layout and collision calculations. */
  readonly radius: number;

  /** Horizontal position. */
  positionX: number;

  /** Vertical position. */
  positionY: number;

  /** Whether the physics simulation holds the node in place. */
  locked: boolean;

  /** Horizontal velocity. */
  velocityX: number;

  /** Vertical velocity. */
  velocityY: number;
}
