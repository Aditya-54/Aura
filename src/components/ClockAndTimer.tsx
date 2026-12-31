import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ambientAudio } from '../lib/ambientAudio';

const FOCUS_SEC = 25 * 60;
const BREAK_SEC = 5 * 60;

interface ClockAndTimerProps {
  compact?: boolean;
  onNotify?: (msg: string) => void;
}

export function ClockAndTimer({ compact = false, onNotify }: ClockAndTimerProps) {
  const [now, setNow] = useState(() => new Date());
  const [use24h, setUse24h] = useState(() => localStorage.getItem('aura.clock24h') === '1');

  const [mode, setMode] = useState<'focus' | 'break'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(FOCUS_SEC);
  const [running, setRunning] = useState(false);

  // Clock tick
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Pomodoro tick
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          const nextMode = mode === 'focus' ? 'break' : 'focus';
          setMode(nextMode);
          setRunning(false);
          ambientAudio.playGentleChime();
          onNotify?.(
            nextMode === 'break'
              ? 'Focus session complete — take a 5-minute breather.'
              : 'Break over — ready for another calm focus block?'
          );
          return nextMode === 'focus' ? FOCUS_SEC : BREAK_SEC;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode, onNotify]);

  const toggleClockFormat = () => {
    setUse24h((prev) => {
      const next = !prev;
      localStorage.setItem('aura.clock24h', next ? '1' : '0');
      return next;
    });
  };

  const handleReset = () => {
    setRunning(false);
    setSecondsLeft(mode === 'focus' ? FOCUS_SEC : BREAK_SEC);
  };

  const handleSkip = () => {
    const nextMode = mode === 'focus' ? 'break' : 'focus';
    setRunning(false);
    setMode(nextMode);
    setSecondsLeft(nextMode === 'focus' ? FOCUS_SEC : BREAK_SEC);
  };

  const formattedTime = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: !use24h,
  });
  const formattedDate = now.toLocaleDateString([], {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const totalSec = mode === 'focus' ? FOCUS_SEC : BREAK_SEC;
  const progress = 1 - secondsLeft / totalSec;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const radius = 14;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className={`clock-widget ${compact ? 'is-compact' : ''}`}>
      <button
        type="button"
        className="clock-face"
        onClick={toggleClockFormat}
        title="Click to toggle 12h / 24h"
      >
        <span className="clock-digits">{formattedTime}</span>
        {!compact && <span className="clock-date">{formattedDate}</span>}
      </button>

      <div className="focus-pill" role="group" aria-label="Focus timer">
        <svg className="focus-ring" width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
          <circle cx="17" cy="17" r={radius} className="focus-ring-bg" />
          <circle
            cx="17"
            cy="17"
            r={radius}
            className="focus-ring-progress"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - progress)}
          />
        </svg>

        <div className="focus-meta">
          <span className="focus-label">{mode === 'focus' ? 'Focus' : 'Break'}</span>
          <span className="focus-digits">
            {mm}:{ss}
          </span>
        </div>

        <div className="focus-actions">
          <button
            type="button"
            className="focus-btn"
            onClick={() => setRunning((r) => !r)}
            title={running ? 'Pause timer' : 'Start timer'}
            aria-label={running ? 'Pause focus timer' : 'Start focus timer'}
          >
            {running ? <Pause size={13} /> : <Play size={13} />}
          </button>
          <button
            type="button"
            className="focus-btn fade-ui"
            onClick={handleReset}
            title="Reset timer"
            aria-label="Reset focus timer"
          >
            <RotateCcw size={12} />
          </button>
          <button
            type="button"
            className="focus-btn fade-ui"
            onClick={handleSkip}
            title={mode === 'focus' ? 'Switch to 5m break' : 'Switch to 25m focus'}
            aria-label="Switch focus or break mode"
          >
            <SkipForward size={12} />
          </button>
        </div>
      </div>
    </div>
  );
}
