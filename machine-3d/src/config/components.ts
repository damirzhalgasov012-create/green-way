/**
 * Inspectable component ids. Names and descriptions are translated in
 * src/i18n/content.ts (COMPONENT_TEXT).
 */
export type ComponentId =
  | 'camera'
  | 'loadCell'
  | 'hx711'
  | 'arduino'
  | 'conveyorMotor'
  | 'motorDriver'
  | 'servo'
  | 'gate'
  | 'containers'
  | 'display'
  | 'power';

/** Order shown in the inspection list. */
export const INSPECTABLE_ORDER: ComponentId[] = [
  'camera',
  'loadCell',
  'hx711',
  'arduino',
  'conveyorMotor',
  'motorDriver',
  'servo',
  'gate',
  'containers',
  'display',
  'power',
];
