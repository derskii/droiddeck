import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Trash2, Copy, Check, AlertTriangle, CornerDownLeft } from 'lucide-react';
import { applyCompletion, getCompletions } from '../../shared/autocomplete';
import { classifyCommand, quoteArgIfNeeded } from '../../shared/commandParser';
import { useApp } from '../context/AppContext';

export const ConsoleView: React.FC = () => {
  const {
    t,
    settings,
    updateSettings,
    selectedDevice,
    consoleEntries,
    activeRunId,
    executeCommand,
    cancelActiveCommand,
    clearConsole
  } = useApp();

  const [input, setInput] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [historyCursor, setHistoryCursor] = useState<number>(-1);
  const [copied, setCopied] = useState(false);
  const [pendingDangerCmd, setPendingDangerCmd] = useState<string | null>(null);

  const outputRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { suggestions, ghostSuffix } = useMemo(
    () => getCompletions(input, settings.language),
    [input, settings.language]
  );

  useEffect(() => {
    setSelectedIndex(0);
  }, [input]);

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [consoleEntries]);

  const acceptSuggestion = (index: number) => {
    const item = suggestions[index];
    if (!item) return;
    const completed = applyCompletion(input, item);
    setInput(completed);
    setShowSuggestions(true);
    inputRef.current?.focus();
  };

  const submitCommand = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;

    const classified = classifyCommand(trimmed);
    if (classified.isDestructive && pendingDangerCmd !== trimmed) {
      setPendingDangerCmd(trimmed);
      return;
    }

    setPendingDangerCmd(null);
    setHistory((prev) => [trimmed, ...prev.filter((c) => c !== trimmed)].slice(0, 50));
    setHistoryCursor(-1);
    setInput('');
    setShowSuggestions(false);
    void executeCommand(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab') {
      if (suggestions.length > 0) {
        e.preventDefault();
        acceptSuggestion(selectedIndex);
      }
      return;
    }

    if (e.key === 'Escape') {
      setShowSuggestions(false);
      return;
    }

    if (showSuggestions && suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % suggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
        return;
      }
    } else {
      if (e.key === 'ArrowUp' && history.length > 0) {
        e.preventDefault();
        const next = Math.min(history.length - 1, historyCursor + 1);
        setHistoryCursor(next);
        setInput(history[next]);
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (historyCursor <= 0) {
          setHistoryCursor(-1);
          setInput('');
        } else {
          const next = historyCursor - 1;
          setHistoryCursor(next);
          setInput(history[next]);
        }
        return;
      }
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      submitCommand(input);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    if (files.length === 0) return;
    const droppedPath = (files[0] as File & { path?: string }).path || files[0].name;
    const quoted = quoteArgIfNeeded(droppedPath);
    setInput((prev) => (prev.endsWith(' ') || !prev ? `${prev}${quoted}` : `${prev} ${quoted}`));
    inputRef.current?.focus();
  };

  const copyAllLog = () => {
    const text = consoleEntries
      .map((entry) => {
        const body = entry.chunks.map((c) => c.text).join('');
        return `$ ${entry.command}\n${body}`;
      })
      .join('\n');
    void navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      className="console-layout"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      <div className="page-header">
        <div>
          <h1 className="page-title">{t.console.title}</h1>
          <p className="page-subtitle">{t.console.subtitle}</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn btn-sm ${settings.autoTargetDevice ? 'btn-tonal' : 'btn-outlined'}`}
            onClick={() => void updateSettings({ autoTargetDevice: !settings.autoTargetDevice })}
          >
            {settings.autoTargetDevice ? t.console.autoTargetOn : t.console.autoTargetOff}
            {selectedDevice ? `: ${selectedDevice.serial.slice(0, 10)}` : ''}
          </button>
          <button
            type="button"
            className="btn btn-outlined btn-sm"
            disabled={consoleEntries.length === 0}
            onClick={copyAllLog}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {t.console.copyLog}
          </button>
          <button
            type="button"
            className="btn btn-outlined btn-sm"
            disabled={consoleEntries.length === 0}
            onClick={clearConsole}
          >
            <Trash2 size={14} />
            {t.console.clear}
          </button>
        </div>
      </div>

      <div className="terminal-surface" ref={outputRef}>
        {consoleEntries.length === 0 ? (
          <div style={{ color: 'var(--md-on-surface-variant)', padding: '10px 4px' }}>
            {t.console.emptyWelcome}
          </div>
        ) : (
          consoleEntries.map((entry) => (
            <div key={entry.id} className="terminal-entry">
              <div className="terminal-cmd-line">
                <span>$ {entry.command}</span>
                {entry.running ? (
                  <span className="badge badge-fastboot">RUNNING</span>
                ) : (
                  <span
                    className={`badge ${entry.exitCode === 0 ? 'badge-adb' : 'badge-error'}`}
                  >
                    {entry.cancelled
                      ? t.console.cancelled
                      : entry.exitCode === 0
                        ? `${t.console.exitSuccess} · ${entry.durationMs ?? 0}ms`
                        : `${t.console.exitError} ${entry.exitCode ?? 1}`}
                  </span>
                )}
              </div>
              {entry.chunks.map((chunk, idx) => (
                <pre key={idx} className={`terminal-pre ${chunk.stream}`}>
                  {chunk.text}
                </pre>
              ))}
            </div>
          ))
        )}
      </div>

      <div className="chips-row">
        {t.console.quickChips.map((chip) => (
          <button
            key={chip}
            type="button"
            className="quick-chip"
            onClick={() => {
              setInput(chip);
              setShowSuggestions(false);
              inputRef.current?.focus();
            }}
          >
            {chip}
          </button>
        ))}
      </div>

      <div className="command-composer">
        {showSuggestions && suggestions.length > 0 && (
          <div className="suggestions-popover" role="listbox" aria-label="Command suggestions">
            {suggestions.map((item, idx) => (
              <button
                key={`${item.kind}-${item.insertText}`}
                type="button"
                role="option"
                aria-selected={idx === selectedIndex}
                className={`suggestion-row ${idx === selectedIndex ? 'active' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  acceptSuggestion(idx);
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <span className="suggestion-token">{item.display}</span>
                  <span className="suggestion-desc">{item.description}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                  {item.dangerous && (
                    <span className="badge badge-error" style={{ height: 20, fontSize: 10 }}>
                      {t.console.dangerousBadge}
                    </span>
                  )}
                  <span className="kbd-hint">{item.kind}</span>
                </div>
              </button>
            ))}
          </div>
        )}

        <div className="command-bar">
          <span className="mono" style={{ color: 'var(--md-primary)', fontWeight: 700 }}>
            &gt;
          </span>
          <div className="ghost-input-wrap">
            <div className="ghost-layer" aria-hidden="true">
              <span className="ghost-typed">{input}</span>
              <span className="ghost-suffix">{ghostSuffix}</span>
            </div>
            <input
              ref={inputRef}
              type="text"
              className="command-input"
              value={input}
              placeholder={t.console.inputPlaceholder}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 140)}
              onChange={(e) => {
                setInput(e.target.value);
                setShowSuggestions(true);
              }}
              onKeyDown={handleKeyDown}
            />
          </div>

          {ghostSuffix && <span className="kbd-hint">{t.console.tabHint}</span>}

          {activeRunId ? (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => void cancelActiveCommand()}
            >
              <Square size={13} />
              {t.console.stop}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-filled btn-sm"
              disabled={!input.trim()}
              onClick={() => submitCommand(input)}
            >
              <Play size={13} />
              {t.console.run}
              <CornerDownLeft size={12} />
            </button>
          )}
        </div>
      </div>

      {pendingDangerCmd && (
        <div className="modal-backdrop" onClick={() => setPendingDangerCmd(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--md-error)' }}>
              <AlertTriangle size={22} />
              <h3 style={{ margin: 0, fontSize: 17 }}>{t.console.confirmDangerousTitle}</h3>
            </div>
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--md-on-surface-variant)' }}>
              {t.console.confirmDangerousBody}
            </p>
            <div className="kv-tile">
              <span className="mono" style={{ fontSize: 13 }}>
                {pendingDangerCmd}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="btn btn-outlined btn-sm"
                onClick={() => setPendingDangerCmd(null)}
              >
                {t.console.cancel}
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => submitCommand(pendingDangerCmd)}
              >
                {t.console.confirmRun}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
