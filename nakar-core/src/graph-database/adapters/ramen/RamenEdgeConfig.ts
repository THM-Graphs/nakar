/** Selects the property used to title a collapsed Ramen annotation edge. */
export interface RamenEdgeConfig {
  /** Type of annotation to collapse. */
  annotationType: string;

  /** Property name for the edge title. A null or blank name uses the type. */
  titleProperty: string | null;
}
