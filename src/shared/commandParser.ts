import type { TransportKind } from './types';

export interface ParsedCommand {
  tool: TransportKind | null;
  args: string[];
  isDestructive: boolean;
  actionKind: 'erase' | 'flash' | 'format' | 'other';
  targetPartition: string | null;
  hasExplicitTarget: boolean;
  explicitSerial: string | null;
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

const DESTRUCTIVE_FASTBOOT = new Set([
  'flash',
  'erase',
  'format',
  'wipe-super',
  'flashing',
  'flashall',
  'update',
  'delete-logical-partition'
]);

/**
 * Tokenize a shell-like command string while preserving quoted paths
 * (including Windows paths with backslashes, spaces, and Cyrillic/Unicode).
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
  if (/[\s"'()&|;<>]/.test(value)) {
    return `"${value.replace(/"/g, '\\"')}"`;
  }
  return value;
}

/**
 * Format tool + args cleanly for terminal header display.
 */
export function formatArgsForDisplay(tool: TransportKind, args: string[]): string {
  if (args.length === 0) return tool;
  return `${tool} ${args.map(quoteArgIfNeeded).join(' ')}`;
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
      actionKind: 'other',
      targetPartition: null,
      hasExplicitTarget: false,
      explicitSerial: null,
      isGlobalCommand: true
    };
  }

  const head = tokens[0].toLowerCase().replace(/\.exe$/, '');
  const tool: TransportKind | null = head === 'adb' ? 'adb' : head === 'fastboot' ? 'fastboot' : null;
  const args = tool ? tokens.slice(1) : tokens;

  let hasExplicitTarget = false;
  let explicitSerial: string | null = null;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '-s' && i + 1 < args.length) {
      hasExplicitTarget = true;
      explicitSerial = args[i + 1];
      break;
    }
    if (arg.startsWith('-s') && arg.length > 2) {
      hasExplicitTarget = true;
      explicitSerial = arg.slice(2);
      break;
    }
    if (arg === '-d' || arg === '-e') {
      hasExplicitTarget = true;
    }
  }

  // Locate the first subcommand and following positional arg, skipping `-s <serial>` and `-*` flags
  let firstSub = '';
  let secondPositional: string | null = null;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-s' && i + 1 < args.length) {
      i++;
      continue;
    }
    if (a.startsWith('-')) {
      continue;
    }
    if (!firstSub) {
      firstSub = a.toLowerCase();
    } else if (!secondPositional) {
      secondPositional = a.toLowerCase();
      break;
    }
  }
  if (!firstSub && args.length > 0) {
    firstSub = args[0].toLowerCase();
  }

  const actionKind: ParsedCommand['actionKind'] =
    tool === 'fastboot' && (firstSub === 'erase' || firstSub === 'flash' || firstSub === 'format')
      ? firstSub
      : 'other';

  const targetPartition = actionKind !== 'other' ? secondPositional : null;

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
    } else if (args.includes('-w')) {
      isDestructive = true;
    } else if (firstSub === 'oem' && (args.includes('unlock') || args.includes('lock'))) {
      isDestructive = true;
    }
  } else if (tool === 'adb') {
    if (firstSub === 'uninstall') {
      isDestructive = true;
    } else if (firstSub === 'shell') {
      const shellSub = args.slice(args.indexOf('shell') + 1).join(' ').toLowerCase();
      if (
        /\bpm\s+(clear|uninstall)\b/.test(shellSub) ||
        /\brm\s+/.test(shellSub) ||
        /\bdd\s+/.test(shellSub)
      ) {
        isDestructive = true;
      }
    }
  }

  return {
    tool,
    args,
    isDestructive,
    actionKind,
    targetPartition,
    hasExplicitTarget,
    explicitSerial,
    isGlobalCommand
  };
}
