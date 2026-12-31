import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { Icon } from '../illustrations';
import './LearnerProgress.css';

export function RenameLearner({
  id,
  name,
  onRenamed,
}: {
  id: string;
  name: string;
  onRenamed: (name: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null),
    [error, setError] = useState(''),
    [saving, setSaving] = useState(false);
  const input = useRef<HTMLInputElement>(null),
    open = useRef<HTMLButtonElement>(null),
    wasEditing = useRef(false);
  const editing = draft !== null;
  // Move focus into the form when it opens, and back to the button when it closes.
  useEffect(() => {
    if (editing) input.current?.select();
    else if (wasEditing.current) open.current?.focus();
    wasEditing.current = editing;
  }, [editing]);
  function close() {
    setDraft(null);
    setError('');
  }
  async function save() {
    setSaving(true);
    setError('');
    try {
      const saved = await api<{ name: string }>('/students/' + id, {
        method: 'PATCH',
        body: JSON.stringify({ name: draft }),
      });
      onRenamed(saved.name);
      close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  if (draft === null)
    return (
      <button
        ref={open}
        className="button secondary rename-button"
        aria-label={'Rename ' + name}
        onClick={() => setDraft(name)}
      >
        <Icon name="pencil" size={19} />
        Rename
      </button>
    );
  return (
    <form
      className="rename-learner"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !saving) close();
      }}
    >
      <label htmlFor={'rename-' + id}>New name for {name}</label>
      <input
        ref={input}
        id={'rename-' + id}
        value={draft}
        maxLength={40}
        required
        onChange={(e) => setDraft(e.target.value)}
      />
      <div>
        <button className="button" disabled={saving || !draft.trim() || draft.trim() === name}>
          Save name
        </button>
        <button type="button" className="button secondary" disabled={saving} onClick={close}>
          Cancel
        </button>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
