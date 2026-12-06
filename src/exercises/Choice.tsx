import { Picture } from '../illustrations';
import type { RendererProps } from '../types';
export default function Choice({ task, disabled, onSubmit }: RendererProps) {
  return (
    <div className="choices">
      {task.options.map((o) => (
        <button className="choice" key={o.id} disabled={disabled} onClick={() => onSubmit(o.id)}>
          <Picture name={o.icon} />
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  );
}
