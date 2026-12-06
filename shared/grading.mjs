export function correctAnswer(task, selected) {
  return Array.isArray(task.answer)
    ? Array.isArray(selected) &&
        selected.length === task.answer.length &&
        selected.every((v, i) => v === task.answer[i])
    : typeof selected === 'string' && selected === task.answer;
}

export function gradeAttempt(activity, events) {
  if (!Array.isArray(events) || events.length > 300 || events.length < activity.tasks.length)
    throw new Error('Invalid response history.');
  const allowed = new Set(activity.tasks.map((t) => t.id));
  if (
    events.some(
      (e) =>
        !e ||
        !allowed.has(e.taskId) ||
        typeof e.hintUsed !== 'boolean' ||
        !(
          typeof e.selected === 'string' ||
          (Array.isArray(e.selected) && e.selected.every((s) => typeof s === 'string'))
        ),
    )
  )
    throw new Error('Invalid response.');
  let first = 0,
    retries = 0,
    hints = 0;
  for (const task of activity.tasks) {
    const responses = events.filter((e) => e.taskId === task.id);
    if (!responses.length || !correctAnswer(task, responses.at(-1).selected))
      throw new Error('Complete every task before syncing.');
    if (correctAnswer(task, responses[0].selected)) first++;
    retries += responses.length - 1;
    if (responses.some((e) => e.hintUsed)) hints++;
  }
  return { firstCorrect: first, totalTasks: activity.tasks.length, retries, hints, points: 10 };
}
