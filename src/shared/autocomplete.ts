import { tokenizeCommand } from './commandParser';
import type { AutocompleteResult, AutocompleteSuggestion, Locale } from './types';

interface CatalogNode {
  token: string;
  kind: AutocompleteSuggestion['kind'];
  en: string;
  ru: string;
  dangerous?: boolean;
  appendSpace?: boolean;
  children?: CatalogNode[];
}

const PARTITION_LIST: Array<{ name: string; en: string; ru: string; dangerous?: boolean }> = [
  { name: 'boot', en: 'Kernel & ramdisk boot image', ru: 'Образ ядра и ramdisk (boot)', dangerous: true },
  { name: 'init_boot', en: 'Generic ramdisk partition (Android 13+)', ru: 'Раздел init_boot (Android 13+)', dangerous: true },
  { name: 'vendor_boot', en: 'Vendor boot ramdisk & DTB', ru: 'Раздел vendor_boot', dangerous: true },
  { name: 'recovery', en: 'Recovery environment image', ru: 'Образ режима восстановления (recovery)', dangerous: true },
  { name: 'vbmeta', en: 'Verified Boot metadata (AVB)', ru: 'Метаданные Verified Boot (vbmeta)', dangerous: true },
  { name: 'vbmeta_system', en: 'System Verified Boot metadata', ru: 'Метаданные vbmeta_system', dangerous: true },
  { name: 'dtbo', en: 'Device Tree Blob Overlay', ru: 'Наложение дерева устройств (dtbo)', dangerous: true },
  { name: 'system', en: 'Android system partition', ru: 'Системный раздел Android', dangerous: true },
  { name: 'vendor', en: 'Vendor partition', ru: 'Раздел vendor', dangerous: true },
  { name: 'super', en: 'Dynamic super partition', ru: 'Динамический супер-раздел (super)', dangerous: true },
  { name: 'userdata', en: 'User data & internal storage', ru: 'Пользовательские данные (userdata)', dangerous: true },
  { name: 'cache', en: 'Cache partition', ru: 'Раздел кэша (cache)', dangerous: true },
  { name: 'bootloader', en: 'Device bootloader image', ru: 'Образ загрузчика (bootloader)', dangerous: true },
  { name: 'radio', en: 'Baseband / modem firmware', ru: 'Прошивка модема (radio)', dangerous: true }
];

const PARTITION_NODES: CatalogNode[] = PARTITION_LIST.map((p) => ({
  token: p.name,
  kind: 'partition',
  en: p.en,
  ru: p.ru,
  dangerous: p.dangerous,
  appendSpace: true
}));

const ADB_SHELL_NODES: CatalogNode[] = [
  { token: 'dumpsys battery', kind: 'arg', en: 'Inspect detailed battery & power state', ru: 'Подробное состояние батареи и питания', appendSpace: false },
  { token: 'getprop', kind: 'arg', en: 'Print Android system properties', ru: 'Показать системные свойства Android', appendSpace: true },
  { token: 'pm list packages', kind: 'arg', en: 'List installed packages', ru: 'Список установленных пакетов', appendSpace: true },
  { token: 'pm list packages -3', kind: 'arg', en: 'List third-party user apps', ru: 'Список сторонних приложений', appendSpace: false },
  { token: 'pm clear', kind: 'arg', en: 'Clear app data for package', ru: 'Очистить данные приложения', dangerous: true, appendSpace: true },
  { token: 'wm size', kind: 'arg', en: 'Query or override display resolution', ru: 'Узнать или изменить разрешение экрана', appendSpace: true },
  { token: 'wm density', kind: 'arg', en: 'Query or override display DPI', ru: 'Узнать или изменить DPI экрана', appendSpace: true },
  { token: 'settings list system', kind: 'arg', en: 'List system settings keys', ru: 'Показать системные настройки', appendSpace: false },
  { token: 'settings list global', kind: 'arg', en: 'List global settings keys', ru: 'Показать глобальные настройки', appendSpace: false },
  { token: 'screencap -p /sdcard/screen.png', kind: 'arg', en: 'Capture screenshot to device storage', ru: 'Сохранить скриншот на устройство', appendSpace: false },
  { token: 'input keyevent 26', kind: 'arg', en: 'Send power button keyevent', ru: 'Отправить нажатие кнопки питания', appendSpace: false },
  { token: 'df -h', kind: 'arg', en: 'Show mounted storage space', ru: 'Свободное место на разделах', appendSpace: false },
  { token: 'uname -a', kind: 'arg', en: 'Print Linux kernel version', ru: 'Версия ядра Linux', appendSpace: false },
  { token: 'ip addr', kind: 'arg', en: 'Show network interfaces', ru: 'Сетевые интерфейсы устройства', appendSpace: false }
];

const COMMAND_CATALOG: CatalogNode[] = [
  {
    token: 'adb',
    kind: 'tool',
    en: 'Android Debug Bridge CLI',
    ru: 'Интерфейс отладки Android Debug Bridge (ADB)',
    appendSpace: true,
    children: [
      { token: 'devices', kind: 'subcommand', en: 'List connected ADB devices', ru: 'Список подключённых ADB-устройств', appendSpace: true, children: [{ token: '-l', kind: 'flag', en: 'Include model and USB transport details', ru: 'Показать модель и детали USB', appendSpace: false }] },
      { token: 'shell', kind: 'subcommand', en: 'Run interactive or single shell command on device', ru: 'Выполнить команду в shell устройства', appendSpace: true, children: ADB_SHELL_NODES },
      {
        token: 'reboot',
        kind: 'subcommand',
        en: 'Reboot device into target mode',
        ru: 'Перезагрузить устройство в выбранный режим',
        appendSpace: true,
        children: [
          { token: 'bootloader', kind: 'arg', en: 'Reboot into Fastboot / bootloader mode', ru: 'Перезагрузка в режим Fastboot / bootloader', appendSpace: false },
          { token: 'recovery', kind: 'arg', en: 'Reboot into Recovery mode', ru: 'Перезагрузка в режим Recovery', appendSpace: false },
          { token: 'fastboot', kind: 'arg', en: 'Reboot into userspace fastbootd', ru: 'Перезагрузка в fastbootd (userspace)', appendSpace: false },
          { token: 'sideload', kind: 'arg', en: 'Reboot directly into ADB sideload', ru: 'Перезагрузка в режим ADB sideload', appendSpace: false },
          { token: 'edl', kind: 'arg', en: 'Reboot into Qualcomm EDL mode', ru: 'Перезагрузка в режим EDL', dangerous: true, appendSpace: false }
        ]
      },
      {
        token: 'install',
        kind: 'subcommand',
        en: 'Install an APK package onto device',
        ru: 'Установить APK-пакет на устройство',
        appendSpace: true,
        children: [
          { token: '-r', kind: 'flag', en: 'Replace existing app keeping data', ru: 'Обновить приложение с сохранением данных', appendSpace: true },
          { token: '-d', kind: 'flag', en: 'Allow version code downgrade', ru: 'Разрешить откат версии (downgrade)', appendSpace: true },
          { token: '-g', kind: 'flag', en: 'Grant all runtime permissions', ru: 'Выдать все runtime-разрешения', appendSpace: true },
          { token: '-t', kind: 'flag', en: 'Allow test packages', ru: 'Разрешить тестовые APK', appendSpace: true }
        ]
      },
      { token: 'uninstall', kind: 'subcommand', en: 'Remove app package from device', ru: 'Удалить пакет приложения с устройства', dangerous: true, appendSpace: true },
      { token: 'push', kind: 'subcommand', en: 'Copy local file/directory to device', ru: 'Скопировать файл с ПК на устройство', appendSpace: true },
      { token: 'pull', kind: 'subcommand', en: 'Download file/directory from device', ru: 'Скачать файл с устройства на ПК', appendSpace: true },
      {
        token: 'logcat',
        kind: 'subcommand',
        en: 'Stream or dump system logs',
        ru: 'Просмотр системных логов Android',
        appendSpace: true,
        children: [
          { token: '-d', kind: 'flag', en: 'Dump log buffer and exit', ru: 'Вывести текущий буфер и завершить', appendSpace: false },
          { token: '-c', kind: 'flag', en: 'Clear logcat buffer', ru: 'Очистить буфер логов', appendSpace: false },
          { token: '*:E', kind: 'arg', en: 'Filter errors only', ru: 'Только ошибки (*:E)', appendSpace: false }
        ]
      },
      { token: 'sideload', kind: 'subcommand', en: 'Flash OTA/ROM zip in recovery sideload mode', ru: 'Прошить ZIP-архив через ADB sideload', appendSpace: true },
      { token: 'tcpip', kind: 'subcommand', en: 'Restart ADB daemon listening on TCP port (e.g. 5555)', ru: 'Переключить ADB на работу по Wi-Fi (порт 5555)', appendSpace: true, children: [{ token: '5555', kind: 'arg', en: 'Standard ADB over TCP port', ru: 'Стандартный порт ADB по сети', appendSpace: false }] },
      { token: 'connect', kind: 'subcommand', en: 'Connect to device over TCP/IP (host:port)', ru: 'Подключиться к устройству по IP (host:port)', appendSpace: true },
      { token: 'disconnect', kind: 'subcommand', en: 'Disconnect TCP/IP ADB device', ru: 'Отключить сетевое ADB-устройство', appendSpace: true },
      { token: 'pair', kind: 'subcommand', en: 'Pair Android 11+ wireless debugging (host:port)', ru: 'Сопряжение по Wi-Fi (Android 11+)', appendSpace: true },
      { token: 'forward', kind: 'subcommand', en: 'Forward host socket to device socket', ru: 'Проброс порта с ПК на устройство', appendSpace: true },
      { token: 'reverse', kind: 'subcommand', en: 'Reverse-forward device socket to host', ru: 'Обратный проброс порта с устройства на ПК', appendSpace: true },
      { token: 'bugreport', kind: 'subcommand', en: 'Generate diagnostic bugreport zip', ru: 'Собрать полный отчёт об ошибках (bugreport)', appendSpace: true },
      { token: 'wait-for-device', kind: 'subcommand', en: 'Block until device is online', ru: 'Ждать подключения устройства', appendSpace: false },
      { token: 'root', kind: 'subcommand', en: 'Restart adbd with root permissions', ru: 'Перезапустить adbd с правами root', appendSpace: false },
      { token: 'unroot', kind: 'subcommand', en: 'Restart adbd without root permissions', ru: 'Вернуть обычный режим adbd', appendSpace: false },
      { token: 'kill-server', kind: 'subcommand', en: 'Stop the ADB background daemon', ru: 'Остановить фоновый сервер ADB', appendSpace: false },
      { token: 'start-server', kind: 'subcommand', en: 'Start the ADB background daemon', ru: 'Запустить фоновый сервер ADB', appendSpace: false },
      { token: 'version', kind: 'subcommand', en: 'Show ADB client version', ru: 'Показать версию ADB', appendSpace: false },
      { token: 'get-state', kind: 'subcommand', en: 'Print device state (device/recovery/offline)', ru: 'Показать текущее состояние устройства', appendSpace: false },
      { token: 'get-serialno', kind: 'subcommand', en: 'Print device serial number', ru: 'Вывести серийный номер устройства', appendSpace: false }
    ]
  },
  {
    token: 'fastboot',
    kind: 'tool',
    en: 'Android Bootloader & Partition Flasher',
    ru: 'Утилита загрузчика и прошивки разделов Fastboot',
    appendSpace: true,
    children: [
      { token: 'devices', kind: 'subcommand', en: 'List connected Fastboot devices', ru: 'Список подключённых Fastboot-устройств', appendSpace: false },
      {
        token: 'reboot',
        kind: 'subcommand',
        en: 'Reboot device from bootloader',
        ru: 'Перезагрузить устройство из режима загрузчика',
        appendSpace: true,
        children: [
          { token: 'bootloader', kind: 'arg', en: 'Reboot back into bootloader', ru: 'Перезагрузить снова в bootloader', appendSpace: false },
          { token: 'recovery', kind: 'arg', en: 'Reboot into Recovery', ru: 'Перезагрузить в Recovery', appendSpace: false },
          { token: 'fastboot', kind: 'arg', en: 'Reboot into userspace fastbootd', ru: 'Перезагрузить в fastbootd', appendSpace: false },
          { token: 'emergency', kind: 'arg', en: 'Reboot into EDL mode', ru: 'Перезагрузить в аварийный режим EDL', dangerous: true, appendSpace: false }
        ]
      },
      {
        token: 'flash',
        kind: 'subcommand',
        en: 'Flash partition with an image file',
        ru: 'Прошить указанный раздел образом .img',
        dangerous: true,
        appendSpace: true,
        children: PARTITION_NODES
      },
      {
        token: 'erase',
        kind: 'subcommand',
        en: 'Erase contents of a partition',
        ru: 'Очистить (стереть) выбранный раздел',
        dangerous: true,
        appendSpace: true,
        children: PARTITION_NODES
      },
      {
        token: 'format',
        kind: 'subcommand',
        en: 'Format a partition filesystem',
        ru: 'Отформатировать файловую систему раздела',
        dangerous: true,
        appendSpace: true,
        children: PARTITION_NODES
      },
      { token: 'boot', kind: 'subcommand', en: 'Temporarily boot kernel/recovery image without flashing', ru: 'Временно загрузить образ без прошивки в память', appendSpace: true },
      {
        token: 'getvar',
        kind: 'subcommand',
        en: 'Read bootloader variables & battery sensors',
        ru: 'Прочитать переменные загрузчика и датчики',
        appendSpace: true,
        children: [
          { token: 'all', kind: 'arg', en: 'Dump all bootloader variables', ru: 'Показать все переменные загрузчика', appendSpace: false },
          { token: 'battery-voltage', kind: 'arg', en: 'Read current battery voltage', ru: 'Напряжение аккумулятора', appendSpace: false },
          { token: 'battery-soc-ok', kind: 'arg', en: 'Check if battery charge is safe for flashing', ru: 'Проверка достаточности заряда АКБ', appendSpace: false },
          { token: 'unlocked', kind: 'arg', en: 'Check bootloader unlock state', ru: 'Статус разблокировки загрузчика', appendSpace: false },
          { token: 'current-slot', kind: 'arg', en: 'Show active A/B slot', ru: 'Текущий активный слот A/B', appendSpace: false },
          { token: 'slot-count', kind: 'arg', en: 'Number of A/B slots', ru: 'Количество слотов A/B', appendSpace: false },
          { token: 'is-userspace', kind: 'arg', en: 'Check if running in fastbootd', ru: 'Проверка режима fastbootd', appendSpace: false },
          { token: 'product', kind: 'arg', en: 'Device product codename', ru: 'Кодовое имя продукта', appendSpace: false },
          { token: 'variant', kind: 'arg', en: 'Hardware variant', ru: 'Вариант ревизии устройства', appendSpace: false },
          { token: 'version-bootloader', kind: 'arg', en: 'Bootloader firmware version', ru: 'Версия загрузчика', appendSpace: false },
          { token: 'max-download-size', kind: 'arg', en: 'Max sparse transfer buffer size', ru: 'Макс. размер буфера передачи', appendSpace: false },
          { token: 'secure', kind: 'arg', en: 'Secure boot status', ru: 'Статус Secure Boot', appendSpace: false },
          { token: 'serialno', kind: 'arg', en: 'Device serial number', ru: 'Серийный номер устройства', appendSpace: false }
        ]
      },
      {
        token: 'flashing',
        kind: 'subcommand',
        en: 'Modern bootloader lock/unlock commands',
        ru: 'Управление блокировкой загрузчика',
        dangerous: true,
        appendSpace: true,
        children: [
          { token: 'unlock', kind: 'arg', en: 'Unlock bootloader (wipes userdata)', ru: 'Разблокировать загрузчик (сотрёт данные!)', dangerous: true, appendSpace: false },
          { token: 'lock', kind: 'arg', en: 'Lock bootloader (wipes userdata)', ru: 'Заблокировать загрузчик (сотрёт данные!)', dangerous: true, appendSpace: false },
          { token: 'unlock_critical', kind: 'arg', en: 'Unlock critical partitions', ru: 'Разблокировать критические разделы', dangerous: true, appendSpace: false },
          { token: 'lock_critical', kind: 'arg', en: 'Lock critical partitions', ru: 'Заблокировать критические разделы', dangerous: true, appendSpace: false },
          { token: 'get_unlock_ability', kind: 'arg', en: 'Check OEM unlock permission flag', ru: 'Проверить разрешение OEM unlock', appendSpace: false }
        ]
      },
      {
        token: 'oem',
        kind: 'subcommand',
        en: 'Vendor-specific OEM bootloader command',
        ru: 'Специфичная команда производителя (OEM)',
        appendSpace: true,
        children: [
          { token: 'device-info', kind: 'arg', en: 'Show OEM bootloader & lock status', ru: 'Информация OEM о загрузчике и блокировке', appendSpace: false },
          { token: 'unlock', kind: 'arg', en: 'Legacy OEM bootloader unlock', ru: 'Разблокировка загрузчика (OEM)', dangerous: true, appendSpace: false },
          { token: 'lock', kind: 'arg', en: 'Legacy OEM bootloader lock', ru: 'Блокировка загрузчика (OEM)', dangerous: true, appendSpace: false },
          { token: 'edl', kind: 'arg', en: 'Reboot into EDL mode', ru: 'Переход в режим EDL', dangerous: true, appendSpace: false }
        ]
      },
      {
        token: 'set_active',
        kind: 'subcommand',
        en: 'Switch active A/B boot slot',
        ru: 'Переключить активный загрузочный слот A/B',
        appendSpace: true,
        children: [
          { token: 'a', kind: 'arg', en: 'Activate slot A', ru: 'Выбрать слот A', appendSpace: false },
          { token: 'b', kind: 'arg', en: 'Activate slot B', ru: 'Выбрать слот B', appendSpace: false },
          { token: 'other', kind: 'arg', en: 'Switch to inactive slot', ru: 'Переключить на соседний слот', appendSpace: false }
        ]
      },
      { token: 'update', kind: 'subcommand', en: 'Flash complete update zip package', ru: 'Прошить полный пакет update.zip', dangerous: true, appendSpace: true },
      { token: 'continue', kind: 'subcommand', en: 'Continue normal boot', ru: 'Продолжить обычную загрузку ОС', appendSpace: false },
      { token: '--disable-verity', kind: 'flag', en: 'Disable dm-verity when flashing vbmeta', ru: 'Отключить dm-verity при прошивке vbmeta', appendSpace: true },
      { token: '--disable-verification', kind: 'flag', en: 'Disable AVB verification when flashing vbmeta', ru: 'Отключить проверку AVB при прошивке vbmeta', appendSpace: true },
      { token: '--version', kind: 'flag', en: 'Print fastboot client version', ru: 'Показать версию fastboot', appendSpace: false }
    ]
  }
];

function findActiveNodes(completedTokens: string[]): { nodes: CatalogNode[]; multiTokenPrefix: boolean } {
  if (completedTokens.length === 0) {
    return { nodes: COMMAND_CATALOG, multiTokenPrefix: false };
  }

  let currentNodes = COMMAND_CATALOG;
  let i = 0;

  while (i < completedTokens.length) {
    const tok = completedTokens[i].toLowerCase();
    // Skip optional `-s <serial>` targeting flags transparently so autocomplete still works
    if (tok === '-s' && i + 1 < completedTokens.length) {
      i += 2;
      continue;
    }

    const match = currentNodes.find((n) => n.token.toLowerCase() === tok);
    if (!match || !match.children) {
      return { nodes: [], multiTokenPrefix: false };
    }
    currentNodes = match.children;
    i++;
  }

  // If current level contains multi-word shell recipes (like `dumpsys battery`), indicate multi-token matching
  const multiTokenPrefix = currentNodes.some((n) => n.token.includes(' '));
  return { nodes: currentNodes, multiTokenPrefix };
}

/**
 * Compute ranked autocomplete suggestions and inline ghost suffix for the active input.
 */
export function getCompletions(input: string, locale: Locale): AutocompleteResult {
  const trailingSpace = /\s$/.test(input);
  const trimmedLeft = input.trimStart();

  if (!trimmedLeft) {
    return {
      suggestions: COMMAND_CATALOG.map((node) => ({
        insertText: node.token,
        display: node.token,
        description: node[locale],
        kind: node.kind,
        dangerous: node.dangerous,
        appendSpace: node.appendSpace ?? true
      })),
      ghostSuffix: ''
    };
  }

  const tokens = tokenizeCommand(trimmedLeft);
  const completedTokens = trailingSpace ? tokens : tokens.slice(0, -1);
  const partialRaw = trailingSpace ? '' : tokens[tokens.length - 1] ?? '';

  // Support multi-word shell suggestions after `adb shell ...`
  const { nodes, multiTokenPrefix } = findActiveNodes(completedTokens);
  let activeNodes = nodes;
  let query = partialRaw.toLowerCase();

  // If user typed `adb shell dum` or `adb shell dumpsys bat`, check tail after `shell`
  if (multiTokenPrefix && !trailingSpace) {
    const shellIndex = tokens.findIndex((t) => t.toLowerCase() === 'shell');
    if (shellIndex !== -1 && shellIndex < tokens.length - 1) {
      query = tokens.slice(shellIndex + 1).join(' ').toLowerCase();
    }
  } else if (activeNodes.length === 0 && completedTokens.length >= 2) {
    const shellIndex = completedTokens.findIndex((t) => t.toLowerCase() === 'shell');
    if (shellIndex !== -1) {
      const { nodes: shellNodes } = findActiveNodes(completedTokens.slice(0, shellIndex + 1));
      const tailTokens = trailingSpace
        ? [...completedTokens.slice(shellIndex + 1), '']
        : [...completedTokens.slice(shellIndex + 1), partialRaw];
      query = tailTokens.join(' ').trimStart().toLowerCase();
      activeNodes = shellNodes;
    }
  }

  if (activeNodes.length === 0) {
    return { suggestions: [], ghostSuffix: '' };
  }

  const prefixMatches: CatalogNode[] = [];
  const containsMatches: CatalogNode[] = [];

  for (const node of activeNodes) {
    const candidate = node.token.toLowerCase();
    if (!query) {
      prefixMatches.push(node);
    } else if (candidate.startsWith(query)) {
      prefixMatches.push(node);
    } else if (candidate.includes(query)) {
      containsMatches.push(node);
    }
  }

  const ordered = [...prefixMatches, ...containsMatches].slice(0, 10);
  const suggestions: AutocompleteSuggestion[] = ordered.map((node) => ({
    insertText: node.token,
    display: node.token,
    description: node[locale],
    kind: node.kind,
    dangerous: node.dangerous,
    appendSpace: node.appendSpace ?? true
  }));

  let ghostSuffix = '';
  if (query && prefixMatches.length > 0 && !trailingSpace) {
    const top = prefixMatches[0];
    if (top.token.toLowerCase().startsWith(query) && top.token.length > query.length) {
      ghostSuffix = top.token.slice(query.length);
    }
  }

  return { suggestions, ghostSuffix };
}

/**
 * Apply the selected autocomplete suggestion cleanly to the input string.
 */
export function applyCompletion(input: string, suggestion: AutocompleteSuggestion): string {
  const trailingSpace = /\s$/.test(input);
  const suffixSpace = suggestion.appendSpace ? ' ' : '';

  if (!input.trim()) {
    return `${suggestion.insertText}${suffixSpace}`;
  }

  // Handle multi-word shell completions (`adb shell dumpsys ...`)
  const tokens = tokenizeCommand(input.trimStart());
  const shellIdx = tokens.findIndex((t) => t.toLowerCase() === 'shell');
  if (
    shellIdx !== -1 &&
    (suggestion.insertText.includes(' ') || (tokens.length > shellIdx + 1 && !trailingSpace))
  ) {
    const head = tokens.slice(0, shellIdx + 1).join(' ');
    return `${head} ${suggestion.insertText}${suffixSpace}`;
  }

  if (trailingSpace) {
    return `${input}${suggestion.insertText}${suffixSpace}`;
  }

  // Replace the final partial token while keeping prior whitespace intact
  const lastSpaceIdx = input.search(/\S+$/);
  const prefix = lastSpaceIdx >= 0 ? input.slice(0, lastSpaceIdx) : '';
  return `${prefix}${suggestion.insertText}${suffixSpace}`;
}
