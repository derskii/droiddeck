import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Square,
  Trash2,
  Copy,
  Check,
  AlertTriangle,
  CornerDownLeft,
  Search,
  X,
  ArrowDown,
  History,
  Download
} from 'lucide-react';
import { applyCompletion, getCompletions } from '../../shared/autocomplete';
import { classifyCommand, quoteArgIfNeeded } from '../../shared/commandParser';
import { findPartitionInfo } from '../../shared/partitions';
import { classifyOutputLine } from '../../shared/parsers';
import { checkTargetSafety } from '../../shared/validation';
import { useApp } from '../context/AppContext';
import { triggerRipple } from '../utils/ripple';

function highlightSearchMatches(line: string, query: string): React.ReactNode {
  if (!query) return line;
  const lower = line.toLowerCase();
  const q = query.toLowerCase();
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  let matchIdx = lower.indexOf(q, cursor);
  let key = 0;

  while (matchIdx !== -1) {
    if (matchIdx > cursor) {
      parts.push(line.slice(cursor, matchIdx));
    }
    parts.push(
      <mark key={key++} className="log-mark">
        {line.slice(matchIdx, matchIdx + q.length)}
      </mark>
    );
    cursor = matchIdx + q.length;
    matchIdx = lower.indexOf(q, cursor);
  }
  if (cursor < line.length) {
    parts.push(line.slice(cursor));
  }
  return parts.length > 0 ? parts : line;
}

export const ConsoleView: React.FC = () => {
  const {
    t,
    settings,
    updateSettings,
    devices,
    selectedDevice,
    commandHistory,
    recordHistory,
    clearCommandHistory,
    consoleEntries,
    activeRunId,
    executeCommand,
    cancelActiveCommand,
    clearConsole
  } = useApp();

  const [input, setInput] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [historyCursor, setHistoryCursor] = useState<number>(-1);
  const [copied, setCopied] = useState(false);
  const [pendingDangerCmd, setPendingDangerCmd] = useState<string | null>(null);
  const [fatalConfirmInput, setFatalConfirmInput] = useState('');

  const [autoScroll, setAutoScroll] = useState(true);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const outputRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const suggestionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const { suggestions, ghostSuffix } = useMemo(
    () =>
      getCompletions(input, settings.language, {
        selectedDevice,
        devices
      }),
    [input, settings.language, selectedDevice, devices]
  );

  useEffect(() => {
    setSelectedIndex(0);
    setHoveredIndex(null);
  }, [input]);

  useEffect(() => {
    if (showSuggestions && suggestionRefs.current[selectedIndex]) {
      suggestionRefs.current[selectedIndex]?.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex, showSuggestions]);

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setSearchOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 20);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, []);

  useEffect(() => {
    if (autoScroll && isAtBottom && outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [consoleEntries, autoScroll, isAtBottom]);

  const handleTerminalScroll = () => {
    const el = outputRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    setIsAtBottom(distance < 28);
  };

  const jumpToBottom = () => {
    if (!outputRef.current) return;
    outputRef.current.scrollTop = outputRef.current.scrollHeight;
    setIsAtBottom(true);
    setAutoScroll(true);
  };

  const acceptSuggestion = (index: number) => {
    const item = suggestions[index];
    if (!item) return;
    const completed = applyCompletion(input, item);
    setInput(completed);
    setShowSuggestions(true);
    inputRef.current?.focus();
  };

  const inspectedSuggestion =
    suggestions[hoveredIndex !== null ? hoveredIndex : selectedIndex] ?? suggestions[0] ?? null;

  const dangerMeta = useMemo(() => {
    if (!pendingDangerCmd) return null;
    const classified = classifyCommand(pendingDangerCmd);
    const safety = classified.tool
      ? checkTargetSafety({
          tool: classified.tool,
          isDestructive: classified.isDestructive,
          isGlobalCommand: classified.isGlobalCommand,
          hasExplicitTarget: classified.hasExplicitTarget,
          explicitSerial: classified.explicitSerial,
          autoTargetDevice: settings.autoTargetDevice,
          selectedSerial: selectedDevice?.serial ?? null,
          devices
        })
      : null;
    const partitionInfo = classified.targetPartition
      ? findPartitionInfo(classified.targetPartition)
      : undefined;
    return { classified, safety, partitionInfo };
  }, [pendingDangerCmd, settings.autoTargetDevice, selectedDevice, devices]);

  const submitCommand = (raw: string, forceConfirmed = false) => {
    const trimmed = raw.trim();
    if (!trimmed) return;

    const classified = classifyCommand(trimmed);
    if (classified.isDestructive && !forceConfirmed) {
      setFatalConfirmInput('');
      setPendingDangerCmd(trimmed);
      return;
    }

    setPendingDangerCmd(null);
    setFatalConfirmInput('');
    void recordHistory(trimmed);
    setHistoryCursor(-1);
    setInput('');
    setShowSuggestions(false);
    setAutoScroll(true);
    setIsAtBottom(true);
    void executeCommand(trimmed);
  };

  const handleBackupPartition = async (partitionName: string) => {
    if (!window.droiddeck) return;
    const targetPath = await window.droiddeck.saveFile({
      title: t.console.backupBtn,
      defaultName: `${partitionName}-backup.img`,
      filters: [{ name: 'Partition Image', extensions: ['img'] }]
    });
    if (!targetPath) return;
    setPendingDangerCmd(null);
    setFatalConfirmInput('');
    void executeCommand(`fastboot fetch ${partitionName} ${quoteArgIfNeeded(targetPath)}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab') {
      if (suggestions.length > 0) {
        e.preventDefault();
        acceptSuggestion(selectedIndex);
      }
      return;
    }

    if (
      e.key === 'ArrowRight' &&
      ghostSuffix &&
      e.currentTarget.selectionStart === input.length &&
      e.currentTarget.selectionEnd === input.length
    ) {
      e.preventDefault();
      acceptSuggestion(0);
      return;
    }

    if (e.key === 'Escape') {
      if (showSuggestions) {
        e.preventDefault();
        setShowSuggestions(false);
      } else if (searchOpen) {
        e.preventDefault();
        setSearchOpen(false);
        setSearchQuery('');
      }
      return;
    }

    if (showSuggestions && suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHoveredIndex(null);
        setSelectedIndex((prev) => (prev + 1) % suggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHoveredIndex(null);
        setSelectedIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
        return;
      }
    } else {
      if (e.key === 'ArrowUp' && commandHistory.length > 0) {
        e.preventDefault();
        const next = Math.min(commandHistory.length - 1, historyCursor + 1);
        setHistoryCursor(next);
        setInput(commandHistory[next]);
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
          setInput(commandHistory[next]);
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
    const droppedPath = window.droiddeck?.getPathForFile
      ? window.droiddeck.getPathForFile(files[0])
      : (files[0] as File & { path?: string }).path || files[0].name;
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

  const matchCount = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return 0;
    let total = 0;
    for (const entry of consoleEntries) {
      for (const chunk of entry.chunks) {
        let idx = chunk.text.toLowerCase().indexOf(q);
        while (idx !== -1) {
          total++;
          idx = chunk.text.toLowerCase().indexOf(q, idx + q.length);
        }
      }
    }
    return total;
  }, [consoleEntries, searchQuery]);

  const isFatalDanger = dangerMeta?.partitionInfo?.risk === 'fatal';
  const isCriticalDanger = dangerMeta?.partitionInfo?.risk === 'critical';
  const fatalUnlocked =
    !isFatalDanger ||
    fatalConfirmInput.trim().toLowerCase() ===
      (dangerMeta?.partitionInfo?.name ?? '').toLowerCase();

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
            title={t.console.tooltips.autoTarget}
            className={`btn btn-sm has-ripple ${settings.autoTargetDevice ? 'btn-tonal' : 'btn-outlined'}`}
            onClick={(e) => {
              triggerRipple(e);
              void updateSettings({ autoTargetDevice: !settings.autoTargetDevice });
            }}
          >
            {settings.autoTargetDevice ? t.console.autoTargetOn : t.console.autoTargetOff}
            {selectedDevice ? `: ${selectedDevice.serial.slice(0, 10)}` : ''}
          </button>
          <button
            type="button"
            title={t.console.tooltips.autoScroll}
            className={`btn btn-sm has-ripple ${autoScroll ? 'btn-tonal' : 'btn-outlined'}`}
            onClick={(e) => {
              triggerRipple(e);
              setAutoScroll((v) => !v);
            }}
          >
            {t.console.autoScrollOn}
          </button>
          <button
            type="button"
            title={t.console.tooltips.search}
            className={`btn btn-sm has-ripple ${searchOpen ? 'btn-tonal' : 'btn-outlined'}`}
            onClick={(e) => {
              triggerRipple(e);
              setSearchOpen((v) => !v);
              setTimeout(() => searchInputRef.current?.focus(), 20);
            }}
          >
            <Search size={14} />
            {t.console.searchToggle}
          </button>
          <button
            type="button"
            title={t.console.tooltips.copyLog}
            className="btn btn-outlined btn-sm has-ripple"
            disabled={consoleEntries.length === 0}
            onClick={(e) => {
              triggerRipple(e);
              copyAllLog();
            }}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {t.console.copyLog}
          </button>
          <button
            type="button"
            title={t.console.tooltips.clearLog}
            className="btn btn-outlined btn-sm has-ripple"
            disabled={consoleEntries.length === 0}
            onClick={(e) => {
              triggerRipple(e);
              clearConsole();
            }}
          >
            <Trash2 size={14} />
            {t.console.clear}
          </button>
          {commandHistory.length > 0 && (
            <button
              type="button"
              className="btn btn-outlined btn-sm has-ripple"
              title={t.console.tooltips.clearHistory}
              onClick={(e) => {
                triggerRipple(e);
                void clearCommandHistory();
                setHistoryCursor(-1);
              }}
            >
              <History size={14} />
              {commandHistory.length}
            </button>
          )}
        </div>
      </div>

      {searchOpen && (
        <div className="console-search-bar">
          <Search size={15} style={{ color: 'var(--md-on-surface-variant)', flexShrink: 0 }} />
          <input
            ref={searchInputRef}
            type="text"
            className="md-input"
            style={{ border: 'none', background: 'transparent', height: 28, padding: 0 }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setSearchOpen(false);
                setSearchQuery('');
              }
            }}
            placeholder={t.console.searchPlaceholder}
          />
          {searchQuery && (
            <span className="badge badge-neutral mono">
              {matchCount} {t.console.searchMatches}
            </span>
          )}
          <button
            type="button"
            className="win-btn"
            style={{ width: 26, height: 26 }}
            onClick={() => {
              setSearchOpen(false);
              setSearchQuery('');
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      <div className="terminal-wrap">
        <div className="terminal-surface" ref={outputRef} onScroll={handleTerminalScroll}>
          {consoleEntries.length === 0 ? (
            <div style={{ color: 'var(--md-on-surface-variant)', padding: '10px 4px', lineHeight: 1.6 }}>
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
                {entry.chunks.map((chunk, idx) => {
                  const lines = chunk.text.split('\n');
                  return (
                    <div key={idx}>
                      {lines.map((line, lIdx) => {
                        if (lIdx === lines.length - 1 && line === '') return null;
                        const tone = classifyOutputLine(line, chunk.stream);
                        const toneCls = tone === 'normal' ? '' : `line-${tone}`;
                        return (
                          <div key={lIdx} className={`terminal-line ${toneCls}`}>
                            {highlightSearchMatches(line, searchQuery.trim())}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
                {entry.disconnected && (
                  <div className="terminal-line line-warn" style={{ marginTop: 4 }}>
                    ⚠ {t.console.disconnectedWarn}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {!isAtBottom && consoleEntries.length > 0 && (
          <button
            type="button"
            className="btn btn-filled btn-sm jump-bottom-btn has-ripple"
            onClick={(e) => {
              triggerRipple(e);
              jumpToBottom();
            }}
          >
            <ArrowDown size={14} />
            {t.console.jumpToBottom}
          </button>
        )}
      </div>

      <div className="chips-row">
        {t.console.quickChips.map((chip) => (
          <button
            key={chip}
            type="button"
            className="quick-chip has-ripple"
            onClick={(e) => {
              triggerRipple(e);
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
            {suggestions.map((item, idx) => {
              const isActive = idx === (hoveredIndex ?? selectedIndex);
              const riskBadgeText =
                item.risk === 'fatal'
                  ? t.console.riskLabels.fatal
                  : item.risk === 'critical'
                    ? t.console.riskLabels.critical
                    : item.dangerous
                      ? t.console.dangerousBadge
                      : null;
              return (
                <button
                  key={`${item.kind}-${item.insertText}`}
                  ref={(el) => {
                    suggestionRefs.current[idx] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={idx === selectedIndex}
                  title={item.details || item.description}
                  className={`suggestion-row ${isActive ? 'active' : ''}`}
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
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
                    {item.deviceHint && (
                      <span className="badge badge-primary" style={{ height: 20, fontSize: 10 }}>
                        {t.console.devicePreferredBadge}
                      </span>
                    )}
                    {riskBadgeText && (
                      <span
                        className={`badge ${item.risk === 'critical' ? 'badge-fastboot' : 'badge-error'}`}
                        style={{ height: 20, fontSize: 10 }}
                      >
                        {riskBadgeText}
                      </span>
                    )}
                    <span className="kbd-hint">{item.kind}</span>
                  </div>
                </button>
              );
            })}

            {inspectedSuggestion && (inspectedSuggestion.details || inspectedSuggestion.backupHint) && (
              <div className="suggestion-detail-bar">
                {inspectedSuggestion.details && (
                  <div>{inspectedSuggestion.details}</div>
                )}
                {inspectedSuggestion.risk === 'fatal' && (
                  <div style={{ color: 'var(--md-error)', fontWeight: 600 }}>
                    ⛔ {t.console.backupNoteFatal}
                  </div>
                )}
                {inspectedSuggestion.backupHint && (
                  <div style={{ color: 'var(--md-primary)', fontSize: 12 }}>
                    💾 {inspectedSuggestion.backupHint}
                  </div>
                )}
              </div>
            )}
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
              onBlur={() => setTimeout(() => setShowSuggestions(false), 160)}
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
              className="btn btn-danger btn-sm has-ripple"
              onClick={(e) => {
                triggerRipple(e);
                void cancelActiveCommand();
              }}
            >
              <Square size={13} />
              {t.console.stop}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-filled btn-sm has-ripple"
              disabled={!input.trim()}
              onClick={(e) => {
                triggerRipple(e);
                submitCommand(input);
              }}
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

            {isFatalDanger && (
              <div className="risk-banner-fatal">
                <strong>⛔ {t.console.fatalTitle}</strong>
                <span>{t.console.fatalBody}</span>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                  <span style={{ fontWeight: 600 }}>
                    {t.console.fatalTypePrompt}{' '}
                    <code className="mono">{dangerMeta?.partitionInfo?.name}</code>
                  </span>
                  <input
                    type="text"
                    className="md-input mono"
                    value={fatalConfirmInput}
                    onChange={(e) => setFatalConfirmInput(e.target.value)}
                    placeholder={dangerMeta?.partitionInfo?.name}
                  />
                </label>
              </div>
            )}

            {isCriticalDanger && dangerMeta?.partitionInfo && (
              <div className="risk-banner-critical">
                <strong>⚠ {t.console.criticalTitle}</strong>
                <span>{t.console.criticalBody}</span>
                {dangerMeta.partitionInfo.backupable && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12, opacity: 0.9 }}>
                      {settings.language === 'ru'
                        ? dangerMeta.partitionInfo.backupHintRu
                        : dangerMeta.partitionInfo.backupHintEn}
                    </span>
                    <button
                      type="button"
                      className="btn btn-tonal btn-sm"
                      onClick={() => void handleBackupPartition(dangerMeta.partitionInfo!.name)}
                    >
                      <Download size={13} />
                      {t.console.backupBtn}
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="kv-tile">
              <span className="kv-label">{t.console.confirmTargetLabel}</span>
              {dangerMeta?.safety && dangerMeta.safety.ok && dangerMeta.safety.targetDevice ? (
                <span className="kv-value mono" style={{ fontSize: 13 }}>
                  {dangerMeta.safety.targetDevice.model ||
                    dangerMeta.safety.targetDevice.product ||
                    'Android'}{' '}
                  · {dangerMeta.safety.targetDevice.serial} (
                  {dangerMeta.safety.targetDevice.mode.toUpperCase()})
                </span>
              ) : (
                <span className="kv-value" style={{ fontSize: 13, color: 'var(--md-error)' }}>
                  {t.console.confirmNoTargetWarn}
                </span>
              )}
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
                disabled={!dangerMeta?.safety || !dangerMeta.safety.ok || !fatalUnlocked}
                onClick={() => submitCommand(pendingDangerCmd, true)}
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
