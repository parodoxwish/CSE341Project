import { useState } from 'react';
import { Picture, Icon } from '../../illustrations';
import type { RendererProps } from '../../types';
function Sequence({ task, disabled, onSubmit }: RendererProps) {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <>
      <p className="sequence-help">Tap a picture for step 1, then step 2, and so on.</p>
      <div className="choices sequence">
        {task.options.map((o) => {
          const index = selected.indexOf(o.id);
          return (
            <button
              className={'choice ' + (index >= 0 ? 'chosen' : '')}
              aria-pressed={index >= 0}
              key={o.id}
              disabled={disabled}
              onClick={() =>
                setSelected(index >= 0 ? selected.filter((v) => v !== o.id) : [...selected, o.id])
              }
            >
              <span className="order-number">{index >= 0 ? index + 1 : '–'}</span>
              <Picture name={o.icon} />
              <span>{o.label}</span>
            </button>
          );
        })}
      </div>
      <div className="sequence-actions">
        <button
          className="button secondary"
          disabled={disabled || !selected.length}
          onClick={() => setSelected([])}
        >
          <Icon name="refresh" /> Start again
        </button>
        <button
          className="button"
          disabled={disabled || selected.length !== task.options.length}
          onClick={() => onSubmit(selected)}
        >
          Check order <Icon name="check" />
        </button>
      </div>
    </>
  );
}
export default { type: 'sequence', Renderer: Sequence };
