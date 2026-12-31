import { Picture } from '../illustrations';
import type { RendererProps } from './registry';
import { AnswerMark } from './Feedback';

export default function Choice({ task, disabled, onSubmit, reviewed }: RendererProps) {
  return (
    <div className={task.options.length === 2 ? 'choices two-options' : 'choices'}>
      {task.options.map((option) => (
        <button
          className="choice"
          key={option.id}
          disabled={disabled}
          onClick={() => onSubmit(option.id)}
        >
          {reviewed === option.id && <AnswerMark correct={task.answer === option.id} />}
          <Picture name={option.icon} />
          <span>{option.label}</span>
        </button>
      ))}
    </div>
  );
}
