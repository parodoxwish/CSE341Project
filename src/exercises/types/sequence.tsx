import { useState } from 'react';
import { Picture, Icon } from '../../illustrations';
import type { RendererProps } from '../registry';
import { AnswerMark } from '../Feedback';

function Sequence({ task, disabled, onSubmit, reviewed }: RendererProps) {
  const [selected, setSelected] = useState<string[]>(Array.isArray(reviewed) ? reviewed : []);
  // Editing creates a new array, so marks only describe the submitted order.
  const checked = selected === reviewed;
  return (
    <>
      <div className="choices sequence">
        {task.options.map((option) => {
          const index = selected.indexOf(option.id);
          const correct = task.answer[index] === option.id;
          return (
            <button
              className={'choice ' + (index >= 0 ? 'chosen' : '')}
              aria-pressed={index >= 0}
              aria-description={checked ? (correct ? 'Correct step' : 'Try again') : undefined}
              key={option.id}
              disabled={disabled}
              onClick={() =>
                setSelected(
                  index >= 0 ? selected.filter((v) => v !== option.id) : [...selected, option.id],
                )
              }
            >
              <span className="order-number">{index >= 0 ? index + 1 : '–'}</span>
              {checked && <AnswerMark correct={correct} />}
              <Picture name={option.icon} />
              <span>{option.label}</span>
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
