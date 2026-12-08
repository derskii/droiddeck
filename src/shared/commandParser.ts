import type { TransportKind } from './types';

export interface ParsedCommand {
  tool: TransportKind | null;
  args: string[];
  isDestructive: boolean;
  hasExplicitTarget: boolean;
  isGlobalCommand: boolean;
}

const GLOBAL_ADB_COMMANDS = new Set([
  'devices',
  'kill-server',
  'start-server',
  'version',
  'connect',
  'disconnect',
  'pair',
  'help'
]);

const GLOBAL_FASTBOOT_COMMANDS = new Set(['devices', 'help', '--version', '-v']);

const DESTRUCTIVE_FASTBOOT = new Set(['flash', 'erase', 'format', 'wipe-super', 'flashing']);

/**
 * Tokenize a shell-like command string while preserving quoted paths
 * (including Windows paths with backslashes and spaces).
 */
export function tokenizeCommand(input: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  let hasToken = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];

    if (quote) {
      if (ch === '\\' && quote === '"' && i + 1 < input.length && input[i + 1] === '"') {
        current += '"';
        i++;
        continue;
      }
      if (ch === quote) {
        quote = null;
        continue;
      }
      current += ch;
      hasToken = true;
      continue;
    }

    if (ch === '"' || ch === "'") {
      quote = ch;
      hasToken = true;
      continue;
    }

    if (/\s/.test(ch)) {
      if (hasToken || current.length > 0) {
        tokens.push(current);
        current = '';
        hasToken = false;
      }
      continue;
    }

    current += ch;
    hasToken = true;
  }

  if (hasToken || current.length > 0) {
    tokens.push(current);
  }

  return tokens;
}

/**
 * Format an argument safely for display or insertion into the command bar.
 */
export function quoteArgIfNeeded(value: string): string {
  if (!value) return '""';
  if (/[\s"'()]/.test(value)) {
    return `"${value.replace(/"/g, '\\"')}"`;
  }
  return value;
}

/**
 * Classify raw user input into an executable adb/fastboot invocation.
 */
export function classifyCommand(input: string): ParsedCommand {
  const tokens = tokenizeCommand(input.trim());
  if (tokens.length === 0) {
    return {
      tool: null,
      args: [],
      isDestructive: false,
      hasExplicitTarget: false,
      isGlobalCommand: true
    };
  }

  const head = tokens[0].toLowerCase().replace(/\.exe$/, '');
  const tool: TransportKind | null = head === 'adb' ? 'adb' : head === 'fastboot' ? 'fastboot' : null;
  const args = tool ? tokens.slice(1) : tokens;

  const hasExplicitTarget = args.some((arg, index) => {
    if (arg === '-s' && index + 1 < args.length) return true;
    if (arg === '-d' || arg === '-e') return true;
    return false;
  });

  const firstSub = args.find((a) => !a.startsWith('-')) ?? args[0] ?? '';

  const isGlobalCommand =
    tool === 'adb'
      ? GLOBAL_ADB_COMMANDS.has(firstSub) || args.length === 0
      : tool === 'fastboot'
        ? GLOBAL_FASTBOOT_COMMANDS.has(firstSub) || args.length === 0
        : true;

  let isDestructive = false;
  if (tool === 'fastboot') {
    if (DESTRUCTIVE_FASTBOOT.has(firstSub)) {
      isDestructive = !(firstSub === 'flashing' && args.includes('get_unlock_ability'));
    } else if (firstSub === 'oem' && (args.includes('unlock') || args.includes('lock'))) {
      isDestructive = true;
    }
  } else if (tool === 'adb') {
    if (firstSub === 'uninstall' || (firstSub === 'shell' && args.includes('clear'))) {
      isDestructive = true;
    }
  }

  return {
    tool,
    args,
    isDestructive,
    hasExplicitTarget,
    isGlobalCommand
  };
}
