import type { RendererProps } from '../src/types';
// Copy this file into src/exercises/types/ and adjust the import to ../../types.
function YesNo({ task, disabled, onSubmit }: RendererProps) {
  return (
    <div className="choices">
      {task.options.map((option) => (
        <button
          className="choice"
          disabled={disabled}
          key={option.id}
          onClick={() => onSubmit(option.id)}
        >
          <span>{option.label}</span>
        </button>
      ))}
    </div>
  );
}
export default { type: 'yes-no', Renderer: YesNo };
