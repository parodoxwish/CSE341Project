import type { ComponentType } from 'react';
import type { RendererProps as BaseProps, Selection } from '../types';
export type RendererProps = BaseProps & { reviewed?: Selection };
export type ExerciseModule = { type: string; Renderer: ComponentType<RendererProps> };
const modules = import.meta.glob<ExerciseModule>('./types/*.tsx', {
  eager: true,
  import: 'default',
});
export const renderers = Object.fromEntries(
  Object.values(modules).map((module) => [module.type, module.Renderer]),
);
