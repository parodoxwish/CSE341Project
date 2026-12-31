import { Picture } from '../../illustrations';
import type { RendererProps } from '../../types';

// 是/否判断题渲染器：通过 registry.ts 构建时自动发现，不改动核心引擎 src/App.tsx
function YesNo({ task, disabled, onSubmit }: RendererProps) {
  return (
    <>
      {(task.context || task.contextIcon) && (
        <div className="context-step">
          {task.contextIcon && <Picture name={task.contextIcon} />}
          {task.context && <span>{task.context}</span>}
        </div>
      )}
      <div className="choices" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
        {task.options.map((option) => (
          <button
            className="choice"
            disabled={disabled}
            key={option.id}
            onClick={() => onSubmit(option.id)}
          >
            <Picture name={option.icon} />
            <span>{option.label}</span>
          </button>
        ))}
      </div>
    </>
  );
}

export default { type: 'yes-no', Renderer: YesNo };
