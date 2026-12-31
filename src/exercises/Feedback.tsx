import { Icon, Picture } from '../illustrations';
import type { Task } from '../types';

export function AnswerMark({ correct }: { correct: boolean }) {
  return (
    <span className={'answer-mark ' + (correct ? 'right' : 'retry')} aria-hidden="true">
      <Icon name={correct ? 'check' : 'refresh'} size={24} />
    </span>
  );
}

export function PictureHint({ task }: { task: Task }) {
  const ids = Array.isArray(task.answer) ? task.answer : [task.answer];
  return (
    <div className="picture-hint">
      <div className="hint-pictures" aria-hidden="true">
        {ids.map((id, index) => {
          const option = task.options.find((item) => item.id === id);
          return (
            option && (
              <span key={id}>
                {index > 0 && <Icon name="arrow" size={16} />}
                <Picture name={option.icon} />
              </span>
            )
          );
        })}
      </div>
      <p>{task.hint}</p>
    </div>
  );
}
