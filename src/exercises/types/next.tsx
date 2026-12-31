import Choice from '../Choice';
import { Picture, Icon } from '../../illustrations';
import type { RendererProps } from '../registry';
function Next(props: RendererProps) {
  return (
    <>
      <div className="context-step">
        <Picture name={props.task.contextIcon || 'hands'} />
        <span>{props.task.context}</span>
        <Icon name="arrow" />
      </div>
      <Choice {...props} />
    </>
  );
}
export default { type: 'next', Renderer: Next };
