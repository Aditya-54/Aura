import { Check, CheckSquare, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { TodoItem } from '../types/aura';

const STORAGE_KEY = 'aura.todos';

function loadTodos(): TodoItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface TodoListProps {
  onClose: () => void;
}

export function TodoList({ onClose }: TodoListProps) {
  const [todos, setTodos] = useState<TodoItem[]>(() => loadTodos());
  const [draft, setDraft] = useState('');

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
  }, [todos]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setTodos((prev) => [
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, text, done: false },
      ...prev,
    ]);
    setDraft('');
  };

  const toggleTodo = (id: string) => {
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const removeTodo = (id: string) => {
    setTodos((prev) => prev.filter((t) => t.id !== id));
  };

  const completedCount = todos.filter((t) => t.done).length;

  return (
    <section className="tool-card">
      <div className="tool-card-head">
        <div className="panel-title-group">
          <CheckSquare size={14} className="panel-accent-icon" />
          <span>Tonight’s list</span>
        </div>
        <div className="tool-head-actions">
          {completedCount > 0 && (
            <button
              type="button"
              className="text-btn"
              onClick={() => setTodos((prev) => prev.filter((t) => !t.done))}
            >
              Clear done
            </button>
          )}
          <button type="button" className="icon-close" onClick={onClose} aria-label="Close to-do list">
            <X size={14} />
          </button>
        </div>
      </div>

      <form onSubmit={handleAdd} className="todo-form">
        <input
          type="text"
          className="field-input"
          placeholder="Add a quiet task…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={120}
        />
        <button type="submit" className="icon-btn-primary" aria-label="Add task">
          <Plus size={15} />
        </button>
      </form>

      <div className="todo-list">
        {todos.length === 0 ? (
          <p className="panel-muted">Nothing pending. Pick one calm goal for tonight.</p>
        ) : (
          todos.map((item) => (
            <div key={item.id} className={`todo-row ${item.done ? 'is-done' : ''}`}>
              <button
                type="button"
                className="todo-check"
                onClick={() => toggleTodo(item.id)}
                aria-label={item.done ? 'Mark incomplete' : 'Mark complete'}
              >
                {item.done && <Check size={11} />}
              </button>
              <span className="todo-text">{item.text}</span>
              <button
                type="button"
                className="todo-delete"
                onClick={() => removeTodo(item.id)}
                aria-label="Delete task"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
