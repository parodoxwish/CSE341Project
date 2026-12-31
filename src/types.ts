export type Option = { id: string; label: string; icon: string };
export type Selection = string | string[];
export type Task = {
  id: string;
  type: string;
  prompt: string;
  audio: string;
  hint: string;
  context?: string;
  contextIcon?: string;
  options: Option[];
  answer: Selection;
};
export type Activity = {
  id: string;
  version: number;
  title: string;
  description: string;
  category: string;
  icon: string;
  duration: string;
  color: string;
  tasks: Task[];
};
export type Student = {
  id: string;
  name: string;
  avatar: string;
  assignments: { activityId: string; version: number }[];
};
export type Bundle = {
  student: Pick<Student, 'id' | 'name' | 'avatar'>;
  activities: Activity[];
  deviceToken: string;
  expires: number;
  preparedAt: string;
};
export type AnswerEvent = {
  taskId: string;
  selected: Selection;
  hintUsed: boolean;
  answeredAt: string;
};
export type Attempt = {
  id: string;
  studentId: string;
  activityId: string;
  version: number;
  startedAt: string;
  completedAt: string;
  events: AnswerEvent[];
  deviceToken: string;
  syncState: 'pending' | 'synced' | 'error' | 'blocked';
  syncError?: string;
};
export type Draft = {
  id: string;
  studentId: string;
  activityId: string;
  version: number;
  startedAt: string;
  index: number;
  events: AnswerEvent[];
  hinted: string[];
};
export type RecordRow = {
  id: string;
  studentId: string;
  studentName: string;
  activityId: string;
  version: number;
  startedAt: string;
  completedAt: string;
  firstCorrect: number;
  totalTasks: number;
  retries: number;
  hints: number;
  points: number;
  receivedAt: string;
};
export type RendererProps = {
  task: Task;
  disabled: boolean;
  onSubmit: (selected: Selection) => void;
};
