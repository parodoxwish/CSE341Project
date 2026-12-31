import { Picture } from '../../illustrations';
import type { RendererProps } from '../registry';
import Choice from '../Choice';

// Yes/No exercise renderer: auto-discovered by registry.ts and delegates to Choice for visual feedback marks.
function YesNo(props: RendererProps) {
  const { task } = props;
  return (
    <>
      {(task.context || task.contextIcon) && (
        <div className="context-step">
          {task.contextIcon && <Picture name={task.contextIcon} />}
          {task.context && <span>{task.context}</span>}
        </div>
      )}
      <Choice {...props} />
    </>
  );
}

export default { type: 'yes-no', Renderer: YesNo };
