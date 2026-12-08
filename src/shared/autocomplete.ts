import { tokenizeCommand } from './commandParser';
import { PARTITIONS } from './partitions';
import type {
  AutocompleteContext,
  AutocompleteResult,
  AutocompleteSuggestion,
  Locale,
  PartitionRisk,
  TransportKind
} from './types';

interface CatalogNode {
  token: string;
  kind: AutocompleteSuggestion['kind'];
  en: string;
  ru: string;
  detailsEn?: string;
  detailsRu?: string;
  risk?: PartitionRisk;
  backupable?: boolean;
  backupHintEn?: string;
  backupHintRu?: string;
  dangerous?: boolean;
  appendSpace?: boolean;
  children?: CatalogNode[];
}

const PARTITION_NODES: CatalogNode[] = PARTITIONS.map((p) => ({
  token: p.name,
  kind: 'partition',
  en: p.en,
  ru: p.ru,
  detailsEn: p.detailsEn,
  detailsRu: p.detailsRu,
  risk: p.risk,
  backupable: p.backupable,
  backupHintEn: p.backupHintEn,
  backupHintRu: p.backupHintRu,
  dangerous: p.caution ?? true,
  appendSpace: true
}));

const ERASE_PARTITION_NODES: CatalogNode[] = [
  ...PARTITIONS.filter((p) => p.commonForErase),
  ...PARTITIONS.filter((p) => !p.commonForErase)
].map((p) => ({
  token: p.name,
  kind: 'partition',
  en: p.en,
  ru: p.ru,
  detailsEn: p.detailsEn,
  detailsRu: p.detailsRu,
  risk: p.risk,
  backupable: p.backupable,
  backupHintEn: p.backupHintEn,
  backupHintRu: p.backupHintRu,
  dangerous: p.caution ?? true,
  appendSpace: false
}));

const ADB_SHELL_NODES: CatalogNode[] = [
  { token: 'dumpsys battery', kind: 'arg', en: 'Detailed battery & power state', ru: 'Подробные датчики батареи и питания', detailsEn: 'Prints Android BatteryService dump: charge %, temperature (tenths °C), voltage, charger type, and health.', detailsRu: 'Выводит полный отчёт BatteryService: заряд, температуру, напряжение, тип зарядки и состояние АКБ.', appendSpace: false },
  { token: 'dumpsys window displays', kind: 'arg', en: 'Active display size & DPI', ru: 'Параметры дисплея и активных окон', detailsEn: 'Shows physical screen dimensions, density, rotation, and active display cutouts.', detailsRu: 'Показывает физическое разрешение, DPI, ориентацию и вырезы экрана.', appendSpace: false },
  { token: 'getprop', kind: 'arg', en: 'Print Android system properties', ru: 'Системные свойства Android (build.prop)', detailsEn: 'Lists all ro.* and persist.* properties: model, Android version, ABI, bootloader state.', detailsRu: 'Выводит все системные свойства (модель, версия Android, патч безопасности, ABI).', appendSpace: true },
  { token: 'getprop ro.product.model', kind: 'arg', en: 'Print device model name', ru: 'Показать модель устройства', appendSpace: false },
  { token: 'getprop ro.build.version.release', kind: 'arg', en: 'Print Android OS version', ru: 'Показать версию Android', appendSpace: false },
  { token: 'pm list packages', kind: 'arg', en: 'List all installed packages', ru: 'Список всех установленных приложений', detailsEn: 'Lists package IDs for every app on the phone. Add -3 for user apps or -s for system apps.', detailsRu: 'Показывает ID всех пакетов на телефоне. Добавьте -3 для своих приложений или -s для системных.', appendSpace: true },
  { token: 'pm list packages -3', kind: 'arg', en: 'List third-party user apps', ru: 'Только пользовательские (сторонние) приложения', appendSpace: false },
  { token: 'pm list packages -s', kind: 'arg', en: 'List system apps', ru: 'Только системные приложения', appendSpace: false },
  { token: 'pm path', kind: 'arg', en: 'Find APK path on device for package', ru: 'Узнать путь к APK-файлу пакета', appendSpace: true },
  { token: 'pm clear', kind: 'arg', en: 'Wipe app data & cache for package', ru: 'Стереть данные и кэш приложения', detailsEn: 'Resets the target app back to a fresh install state (logs out and deletes local app data).', detailsRu: 'Сбрасывает выбранное приложение до состояния «только что установлено» (удаляет кэш, логин и настройки).', dangerous: true, appendSpace: true },
  { token: 'pm uninstall --user 0', kind: 'arg', en: 'Remove preinstalled app for user 0', ru: 'Удалить системный пакет для пользователя 0', detailsEn: 'Safely disables/uninstalls bloatware for the main user without root. Reinstalled on factory reset.', detailsRu: 'Удаляет предустановленный хлам без root только для текущего пользователя (после сброса вернётся).', dangerous: true, appendSpace: true },
  { token: 'wm size', kind: 'arg', en: 'Query or override display resolution', ru: 'Текущее или новое разрешение экрана', detailsEn: 'Run without args to view resolution, pass WxH (e.g. 1080x2400) to override, or `reset`.', detailsRu: 'Без аргументов покажет разрешение; можно задать 1080x2400 или сбросить командой reset.', appendSpace: true },
  { token: 'wm density', kind: 'arg', en: 'Query or override display DPI', ru: 'Текущий или новый DPI экрана', detailsEn: 'Run without args to inspect DPI, pass a number (e.g. 420) to scale UI, or `reset`.', detailsRu: 'Показывает или меняет масштаб интерфейса (DPI); сброс — `wm density reset`.', appendSpace: true },
  { token: 'settings list system', kind: 'arg', en: 'List system settings keys', ru: 'Список системных параметров', appendSpace: false },
  { token: 'settings list secure', kind: 'arg', en: 'List secure settings keys', ru: 'Список защищённых параметров', appendSpace: false },
  { token: 'settings list global', kind: 'arg', en: 'List global settings keys', ru: 'Список глобальных параметров', appendSpace: false },
  { token: 'svc wifi enable', kind: 'arg', en: 'Turn Wi-Fi radio on', ru: 'Включить Wi-Fi на устройстве', appendSpace: false },
  { token: 'svc wifi disable', kind: 'arg', en: 'Turn Wi-Fi radio off', ru: 'Отключить Wi-Fi на устройстве', appendSpace: false },
  { token: 'svc data enable', kind: 'arg', en: 'Turn mobile data on', ru: 'Включить мобильный интернет', appendSpace: false },
  { token: 'screencap -p /sdcard/screen.png', kind: 'arg', en: 'Save screenshot to device storage', ru: 'Сохранить скриншот в память устройства', appendSpace: false },
  { token: 'input keyevent 26', kind: 'arg', en: 'Press hardware Power key', ru: 'Нажать кнопку питания (Power)', appendSpace: false },
  { token: 'df -h', kind: 'arg', en: 'Show storage mount usage', ru: 'Свободное место на разделах', appendSpace: false },
  { token: 'uname -a', kind: 'arg', en: 'Show Linux kernel version', ru: 'Версия ядра Linux', appendSpace: false },
  { token: 'ip addr', kind: 'arg', en: 'Show network interfaces & local IP', ru: 'Сетевые интерфейсы и IP-адреса', appendSpace: false },
  { token: 'top -n 1', kind: 'arg', en: 'Snapshot running processes & CPU usage', ru: 'Снимок активных процессов и нагрузки CPU', appendSpace: false }
];

const COMMAND_CATALOG: CatalogNode[] = [
  {
    token: 'adb',
    kind: 'tool',
    en: 'Android Debug Bridge — live OS & recovery tools',
    ru: 'Android Debug Bridge — работа с системой и рекавери',
    detailsEn: 'Communicate with Android booted normally or in Recovery/Sideload: run shell commands, install APKs, grab logs, and reboot modes.',
    detailsRu: 'Утилита для работы с запущенным Android и Recovery: установка APK, shell-команды, логи, скриншоты и перезагрузка в загрузчик.',
    appendSpace: true,
    children: [
      { token: 'devices', kind: 'subcommand', en: 'List connected ADB devices', ru: 'Список подключённых ADB-устройств', detailsEn: 'DroidDeck polls this automatically in the background, so you only need it to inspect raw USB transport IDs.', detailsRu: 'DroidDeck опрашивает устройства сам, но команду можно запустить вручную для проверки сырого вывода и transport_id.', appendSpace: true, children: [{ token: '-l', kind: 'flag', en: 'Include model and USB details', ru: 'Показать модель и детали USB', appendSpace: false }] },
      { token: 'shell', kind: 'subcommand', en: 'Run a command inside Android shell', ru: 'Выполнить команду внутри Android shell', detailsEn: 'Executes a Linux/Android command directly on the device (e.g. dumpsys, getprop, pm, wm).', detailsRu: 'Запускает команду прямо в оболочке телефона (dumpsys, getprop, pm, wm и т.д.).', appendSpace: true, children: ADB_SHELL_NODES },
      {
        token: 'reboot',
        kind: 'subcommand',
        en: 'Reboot device into another mode',
        ru: 'Перезагрузить устройство в нужный режим',
        detailsEn: 'Cleanly restarts into OS (no arg), bootloader/fastboot, recovery, userspace fastbootd, or sideload.',
        detailsRu: 'Безопасная перезагрузка: без аргументов — в систему, либо в bootloader, recovery, fastbootd или sideload.',
        appendSpace: true,
        children: [
          { token: 'bootloader', kind: 'arg', en: 'Reboot to Fastboot / Bootloader', ru: 'Перезагрузить в Fastboot / Bootloader', appendSpace: false },
          { token: 'recovery', kind: 'arg', en: 'Reboot to Recovery mode', ru: 'Перезагрузить в Recovery', appendSpace: false },
          { token: 'fastboot', kind: 'arg', en: 'Reboot to userspace fastbootd', ru: 'Перезагрузить в режим fastbootd', appendSpace: false },
          { token: 'sideload', kind: 'arg', en: 'Reboot straight into ADB Sideload', ru: 'Перезагрузить в режим ADB Sideload', appendSpace: false },
          { token: 'sideload-auto-reboot', kind: 'arg', en: 'Reboot to sideload & auto-reboot when finished', ru: 'Sideload с автоперезагрузкой после прошивки', appendSpace: false },
          { token: 'edl', kind: 'arg', en: 'Reboot to Qualcomm EDL emergency mode', ru: 'Перезагрузить в аварийный режим EDL', detailsEn: 'Boots Qualcomm SoCs into Emergency Download Mode (9008) for unbricking with QFIL/firehose.', detailsRu: 'Переводит Qualcomm-смартфон в сервисный режим 9008 (экран будет чёрным — это нормально для EDL).', dangerous: true, appendSpace: false }
        ]
      },
      {
        token: 'install',
        kind: 'subcommand',
        en: 'Install an APK package',
        ru: 'Установить APK-файл на устройство',
        detailsEn: 'Pushes and installs a local .apk file. Drop an .apk file onto the console to insert its path automatically.',
        detailsRu: 'Устанавливает локальный .apk на телефон. Просто перетащите APK-файл мышкой в консоль, чтобы вставить путь.',
        appendSpace: true,
        children: [
          { token: '-r', kind: 'flag', en: 'Replace existing app keeping data', ru: 'Обновить приложение с сохранением данных', appendSpace: true },
          { token: '-d', kind: 'flag', en: 'Allow version downgrade', ru: 'Разрешить откат на старую версию (-d)', appendSpace: true },
          { token: '-g', kind: 'flag', en: 'Grant all runtime permissions on install', ru: 'Выдать все runtime-разрешения сразу', appendSpace: true },
          { token: '-t', kind: 'flag', en: 'Allow test-only APKs', ru: 'Разрешить тестовые сборки APK', appendSpace: true },
          { token: '--bypass-low-target-sdk-block', kind: 'flag', en: 'Bypass Android 14+ low targetSdk block', ru: 'Обойти ограничение старого targetSdk (Android 14+)', appendSpace: true }
        ]
      },
      { token: 'install-multiple', kind: 'subcommand', en: 'Install split APKs (.apk set)', ru: 'Установить набор split-APK файлов', appendSpace: true },
      { token: 'uninstall', kind: 'subcommand', en: 'Uninstall an app package by ID', ru: 'Удалить приложение по имени пакета', dangerous: true, appendSpace: true, children: [{ token: '-k', kind: 'flag', en: 'Keep app data & cache directories', ru: 'Сохранить данные и кэш приложения (-k)', appendSpace: true }] },
      { token: 'push', kind: 'subcommand', en: 'Send local file/folder to device', ru: 'Отправить файл с ПК на устройство', detailsEn: 'Syntax: adb push <local-file> /sdcard/...', detailsRu: 'Синтаксис: adb push <файл_на_ПК> /sdcard/...', appendSpace: true },
      { token: 'pull', kind: 'subcommand', en: 'Download file/folder from device', ru: 'Скачать файл с устройства на ПК', detailsEn: 'Syntax: adb pull /sdcard/file <local-destination>', detailsRu: 'Синтаксис: adb pull /sdcard/файл <папка_на_ПК>', appendSpace: true },
      {
        token: 'logcat',
        kind: 'subcommand',
        en: 'Inspect Android system logs',
        ru: 'Просмотр системных логов logcat',
        detailsEn: 'Use -d to dump current logs and return, or run live and hit Stop whenever you captured the crash.',
        detailsRu: 'Добавьте -d чтобы получить срез логов и сразу завершить, либо запустите в реальном времени и нажмите Стоп.',
        appendSpace: true,
        children: [
          { token: '-d', kind: 'flag', en: 'Dump log buffer and exit', ru: 'Вывести накопленный лог и завершить', appendSpace: false },
          { token: '-c', kind: 'flag', en: 'Clear logcat buffer', ru: 'Очистить буфер логов', appendSpace: false },
          { token: '*:E', kind: 'arg', en: 'Show error-level entries only', ru: 'Показывать только ошибки (*:E)', appendSpace: false },
          { token: '-b crash', kind: 'arg', en: 'Show crash buffer only', ru: 'Показать лог падений приложений (crash)', appendSpace: false }
        ]
      },
      { token: 'sideload', kind: 'subcommand', en: 'Flash OTA/ROM .zip in recovery sideload', ru: 'Прошить OTA или ROM (.zip) через ADB Sideload', detailsEn: 'Put the phone into Apply Update -> ADB Sideload in recovery first, then pass the .zip path.', detailsRu: 'Сначала включите на телефоне в Recovery пункт ADB Sideload, затем укажите путь к .zip.', appendSpace: true },
      { token: 'tcpip', kind: 'subcommand', en: 'Enable ADB over Wi-Fi on port 5555', ru: 'Переключить ADB на работу по Wi-Fi (порт 5555)', appendSpace: true, children: [{ token: '5555', kind: 'arg', en: 'Default ADB TCP port', ru: 'Стандартный TCP-порт ADB', appendSpace: false }] },
      { token: 'usb', kind: 'subcommand', en: 'Switch ADB daemon back to USB mode', ru: 'Вернуть ADB обратно в режим USB', appendSpace: false },
      { token: 'connect', kind: 'subcommand', en: 'Connect to Wi-Fi ADB device (host:port)', ru: 'Подключиться по Wi-Fi (host:port)', appendSpace: true },
      { token: 'disconnect', kind: 'subcommand', en: 'Disconnect Wi-Fi ADB device', ru: 'Отключить Wi-Fi ADB устройство', appendSpace: true },
      { token: 'pair', kind: 'subcommand', en: 'Pair Android 11+ wireless debugging', ru: 'Сопряжение беспроводной отладки (Android 11+)', appendSpace: true },
      { token: 'forward', kind: 'subcommand', en: 'Forward host port to device port', ru: 'Пробросить порт с ПК на устройство', appendSpace: true },
      { token: 'reverse', kind: 'subcommand', en: 'Reverse-forward device port to host', ru: 'Обратный проброс порта с устройства на ПК', appendSpace: true },
      { token: 'bugreport', kind: 'subcommand', en: 'Collect full diagnostic bugreport archive', ru: 'Собрать полный диагностический отчёт (bugreport)', appendSpace: true },
      { token: 'wait-for-device', kind: 'subcommand', en: 'Wait until device comes online', ru: 'Ждать подключения устройства в ADB', appendSpace: false },
      { token: 'root', kind: 'subcommand', en: 'Restart adbd with root privileges (userdebug/eng)', ru: 'Перезапустить adbd с правами root', appendSpace: false },
      { token: 'unroot', kind: 'subcommand', en: 'Restart adbd without root privileges', ru: 'Вернуть обычный режим adbd без root', appendSpace: false },
      { token: 'remount', kind: 'subcommand', en: 'Remount system/vendor partitions read-write', ru: 'Перемонтировать системные разделы на запись', dangerous: true, appendSpace: false },
      { token: 'kill-server', kind: 'subcommand', en: 'Stop local ADB background daemon', ru: 'Остановить фоновый сервер ADB', appendSpace: false },
      { token: 'start-server', kind: 'subcommand', en: 'Start local ADB background daemon', ru: 'Запустить фоновый сервер ADB', appendSpace: false },
      { token: 'version', kind: 'subcommand', en: 'Print ADB client version', ru: 'Показать версию ADB', appendSpace: false },
      { token: 'get-state', kind: 'subcommand', en: 'Print connection state', ru: 'Текущий статус устройства (device/recovery)', appendSpace: false },
      { token: 'get-serialno', kind: 'subcommand', en: 'Print device serial number', ru: 'Вывести серийный номер устройства', appendSpace: false },
      { token: '-s', kind: 'flag', en: 'Target specific device by serial', ru: 'Выбрать конкретное устройство по серийнику (-s)', appendSpace: true }
    ]
  },
  {
    token: 'fastboot',
    kind: 'tool',
    en: 'Fastboot — bootloader flashing, erase & variables',
    ru: 'Fastboot — прошивка, очистка разделов и работа с загрузчиком',
    detailsEn: 'Low-level bootloader protocol for flashing .img partitions, erasing frp/userdata, switching A/B slots, and reading hardware vars.',
    detailsRu: 'Низкоуровневая работа с загрузчиком: прошивка .img образов, стирание разделов (включая frp и userdata), переключение слотов A/B и чтение переменных.',
    appendSpace: true,
    children: [
      { token: 'devices', kind: 'subcommand', en: 'List connected Fastboot devices', ru: 'Список подключённых Fastboot-устройств', appendSpace: false },
      {
        token: 'reboot',
        kind: 'subcommand',
        en: 'Reboot device out of bootloader',
        ru: 'Перезагрузить устройство из загрузчика',
        detailsEn: 'Run `fastboot reboot` to boot Android normally, or target `recovery`, `bootloader`, or `fastboot` (fastbootd).',
        detailsRu: 'Обычный `fastboot reboot` загрузит систему; аргументы `recovery`, `bootloader` или `fastboot` переведут в нужный режим.',
        appendSpace: true,
        children: [
          { token: 'bootloader', kind: 'arg', en: 'Reboot back into Bootloader', ru: 'Перезагрузить снова в Bootloader', appendSpace: false },
          { token: 'recovery', kind: 'arg', en: 'Reboot into Recovery', ru: 'Перезагрузить в Recovery', appendSpace: false },
          { token: 'fastboot', kind: 'arg', en: 'Reboot into userspace fastbootd', ru: 'Перезагрузить в fastbootd', appendSpace: false },
          { token: 'emergency', kind: 'arg', en: 'Reboot into emergency EDL mode', ru: 'Перезагрузить в аварийный режим EDL', dangerous: true, appendSpace: false }
        ]
      },
      {
        token: 'flash',
        kind: 'subcommand',
        en: 'Write an .img file onto a partition',
        ru: 'Прошить образ .img в выбранный раздел',
        detailsEn: 'Requires an unlocked bootloader (or fastbootd for dynamic partitions). Double-check the partition and image match your exact model.',
        detailsRu: 'Прошивает локальный .img в память устройства. Нужен разблокированный загрузчик; всегда проверяйте соответствие модели.',
        dangerous: true,
        appendSpace: true,
        children: PARTITION_NODES
      },
      {
        token: 'erase',
        kind: 'subcommand',
        en: 'Erase partition contents (e.g. frp, userdata, cache)',
        ru: 'Очистить раздел (например: frp, userdata, cache, metadata)',
        detailsEn: 'Wipes a partition clean. Safe/common for frp, cache, misc, userdata; FATAL for bootloader stages (abl, xbl, preloader) and CRITICAL for IMEI/persist!',
        detailsRu: 'Полностью стирает выбранный раздел. Обычно используют для frp, cache, userdata, metadata; НИКОГДА не стирайте abl/xbl/preloader и делайте копию efs/nvram/persist!',
        dangerous: true,
        appendSpace: true,
        children: ERASE_PARTITION_NODES
      },
      {
        token: 'format',
        kind: 'subcommand',
        en: 'Format partition filesystem (ext4 / f2fs)',
        ru: 'Отформатировать файловую систему раздела',
        detailsEn: 'Erases and writes a clean filesystem table (commonly used for `userdata` or `cache` when changing ROMs).',
        detailsRu: 'Стирает раздел и создаёт новую файловую систему (обычно применяют к userdata или cache после смены прошивки).',
        dangerous: true,
        appendSpace: true,
        children: ERASE_PARTITION_NODES
      },
      { token: 'boot', kind: 'subcommand', en: 'Live-boot kernel/recovery .img without flashing', ru: 'Загрузить .img в ОЗУ без прошивки в память', detailsEn: 'Great for testing TWRP or a patched boot.img once — if something fails, a simple reboot restores your device.', detailsRu: 'Удобно для безопасной проверки TWRP или патченного boot.img: после перезагрузки всё вернётся как было.', appendSpace: true },
      {
        token: 'fetch',
        kind: 'subcommand',
        en: 'Read a partition image from device to PC (newer bootloaders)',
        ru: 'Скачать копию раздела с телефона на ПК (новые загрузчики)',
        detailsEn: 'Syntax: `fastboot fetch <partition> <output.img>`. Works on newer Android bootloaders to back up boot, init_boot, vbmeta, etc. before modifying.',
        detailsRu: 'Синтаксис: `fastboot fetch <раздел> <файл.img>`. Работает на новых загрузчиках (Pixel/GKI и др.) и позволяет сохранить копию раздела перед прошивкой.',
        appendSpace: true
      },
      {
        token: 'getvar',
        kind: 'subcommand',
        en: 'Read bootloader variables & battery voltage',
        ru: 'Прочитать переменные загрузчика и датчики АКБ',
        detailsEn: 'Reads safe read-only diagnostics from the bootloader (unlock status, active A/B slot, anti-rollback, battery-voltage).',
        detailsRu: 'Безопасное чтение параметров загрузчика: статус блокировки, активный слот A/B, напряжение АКБ и защита от отката.',
        appendSpace: true,
        children: [
          { token: 'all', kind: 'arg', en: 'Dump all bootloader variables', ru: 'Вывести все переменные загрузчика', appendSpace: false },
          { token: 'battery-voltage', kind: 'arg', en: 'Read current battery voltage (mV)', ru: 'Напряжение аккумулятора в мВ', appendSpace: false },
          { token: 'battery-soc-ok', kind: 'arg', en: 'Check if charge level allows flashing', ru: 'Проверка достаточности заряда для прошивки', appendSpace: false },
          { token: 'unlocked', kind: 'arg', en: 'Check bootloader unlock state', ru: 'Статус разблокировки загрузчика', appendSpace: false },
          { token: 'current-slot', kind: 'arg', en: 'Show active A/B slot', ru: 'Активный загрузочный слот (a/b)', appendSpace: false },
          { token: 'slot-count', kind: 'arg', en: 'Number of A/B slots', ru: 'Количество слотов A/B', appendSpace: false },
          { token: 'is-userspace', kind: 'arg', en: 'Check if running in fastbootd', ru: 'Проверка режима userspace (fastbootd)', appendSpace: false },
          { token: 'product', kind: 'arg', en: 'Device product codename', ru: 'Кодовое имя модели (product)', appendSpace: false },
          { token: 'variant', kind: 'arg', en: 'Hardware revision / board variant', ru: 'Вариант ревизии платы', appendSpace: false },
          { token: 'version-bootloader', kind: 'arg', en: 'Bootloader version string', ru: 'Версия загрузчика', appendSpace: false },
          { token: 'anti', kind: 'arg', en: 'Xiaomi anti-rollback index (ARB)', ru: 'Индекс защиты от отката (ARB / anti)', appendSpace: false },
          { token: 'max-download-size', kind: 'arg', en: 'Max sparse image chunk size', ru: 'Макс. размер буфера передачи образа', appendSpace: false },
          { token: 'secure', kind: 'arg', en: 'Secure Boot status', ru: 'Статус Secure Boot', appendSpace: false },
          { token: 'serialno', kind: 'arg', en: 'Device serial number', ru: 'Серийный номер устройства', appendSpace: false }
        ]
      },
      {
        token: 'flashing',
        kind: 'subcommand',
        en: 'Modern bootloader unlock/lock controls',
        ru: 'Разблокировка и блокировка загрузчика',
        dangerous: true,
        appendSpace: true,
        children: [
          { token: 'unlock', kind: 'arg', en: 'Unlock bootloader (wipes userdata)', ru: 'Разблокировать загрузчик (стирает данные!)', dangerous: true, appendSpace: false },
          { token: 'lock', kind: 'arg', en: 'Lock bootloader (wipes userdata)', ru: 'Заблокировать загрузчик (стирает данные!)', dangerous: true, appendSpace: false },
          { token: 'unlock_critical', kind: 'arg', en: 'Unlock critical bootloader partitions', ru: 'Разблокировать критические разделы', dangerous: true, appendSpace: false },
          { token: 'lock_critical', kind: 'arg', en: 'Lock critical bootloader partitions', ru: 'Заблокировать критические разделы', dangerous: true, appendSpace: false },
          { token: 'get_unlock_ability', kind: 'arg', en: 'Check OEM unlock permission flag', ru: 'Проверить разрешение OEM unlock', appendSpace: false }
        ]
      },
      {
        token: 'oem',
        kind: 'subcommand',
        en: 'Vendor OEM bootloader commands',
        ru: 'Спецкоманды производителя (OEM)',
        appendSpace: true,
        children: [
          { token: 'device-info', kind: 'arg', en: 'Print OEM bootloader & tamper flags', ru: 'OEM-информация о загрузчике и разблокировке', appendSpace: false },
          { token: 'unlock', kind: 'arg', en: 'Legacy OEM bootloader unlock', ru: 'Разблокировка загрузчика (OEM)', dangerous: true, appendSpace: false },
          { token: 'lock', kind: 'arg', en: 'Legacy OEM bootloader lock', ru: 'Блокировка загрузчика (OEM)', dangerous: true, appendSpace: false },
          { token: 'edl', kind: 'arg', en: 'Reboot into Qualcomm EDL mode', ru: 'Перевод в режим EDL', dangerous: true, appendSpace: false },
          { token: 'off-mode-charge', kind: 'arg', en: 'Toggle offline charging behavior', ru: 'Настройка зарядки на выключенном устройстве', appendSpace: true }
        ]
      },
      {
        token: 'set_active',
        kind: 'subcommand',
        en: 'Switch active A/B slot',
        ru: 'Переключить активный загрузочный слот A/B',
        detailsEn: 'Switches which slot (`a` or `b`) boots next. Useful if an OTA update failed on one slot and you want to fall back.',
        detailsRu: 'Переключает активный слот (a или b). Выручает, если после неудачного OTA телефон не грузится из текущего слота.',
        appendSpace: true,
        children: [
          { token: 'a', kind: 'arg', en: 'Switch to slot A', ru: 'Выбрать слот A', appendSpace: false },
          { token: 'b', kind: 'arg', en: 'Switch to slot B', ru: 'Выбрать слот B', appendSpace: false },
          { token: 'other', kind: 'arg', en: 'Switch to opposite slot', ru: 'Переключить на соседний слот', appendSpace: false }
        ]
      },
      { token: '-w', kind: 'flag', en: 'Wipe userdata & cache (factory reset)', ru: 'Полный сброс userdata и кэша (-w)', dangerous: true, appendSpace: false },
      { token: 'update', kind: 'subcommand', en: 'Flash complete update .zip package', ru: 'Прошить полный пакет update.zip', dangerous: true, appendSpace: true },
      { token: 'wipe-super', kind: 'subcommand', en: 'Reset dynamic partitions inside super', ru: 'Очистить динамические разделы внутри super', dangerous: true, appendSpace: true },
      { token: 'create-logical-partition', kind: 'subcommand', en: 'Create dynamic partition inside super (fastbootd)', ru: 'Создать динамический раздел в super (fastbootd)', dangerous: true, appendSpace: true },
      { token: 'delete-logical-partition', kind: 'subcommand', en: 'Delete dynamic partition inside super (fastbootd)', ru: 'Удалить динамический раздел в super (fastbootd)', dangerous: true, appendSpace: true },
      { token: 'continue', kind: 'subcommand', en: 'Continue normal Android boot', ru: 'Продолжить обычную загрузку системы', appendSpace: false },
      { token: '--disable-verity', kind: 'flag', en: 'Disable dm-verity when flashing vbmeta', ru: 'Отключить dm-verity при прошивке vbmeta', appendSpace: true },
      { token: '--disable-verification', kind: 'flag', en: 'Disable AVB verification when flashing vbmeta', ru: 'Отключить проверку подписи AVB (vbmeta)', appendSpace: true },
      { token: '--slot=all', kind: 'flag', en: 'Flash both A & B slots', ru: 'Прошить сразу оба слота A и B', appendSpace: true },
      { token: '--version', kind: 'flag', en: 'Print fastboot client version', ru: 'Показать версию fastboot', appendSpace: false },
      { token: '-s', kind: 'flag', en: 'Target specific device by serial', ru: 'Выбрать устройство по серийному номеру (-s)', appendSpace: true }
    ]
  }
];

const TRANSPARENT_PRE_SUB_FLAGS = new Set([
  '--disable-verity',
  '--disable-verification',
  '--slot=all',
  '--force',
  '-w'
]);

function findActiveNodes(completedTokens: string[]): { nodes: CatalogNode[]; multiTokenPrefix: boolean } {
  if (completedTokens.length === 0) {
    return { nodes: COMMAND_CATALOG, multiTokenPrefix: false };
  }

  let currentNodes = COMMAND_CATALOG;
  let i = 0;

  while (i < completedTokens.length) {
    const tok = completedTokens[i].toLowerCase();
    if (tok === '-s' && i + 1 < completedTokens.length) {
      i += 2;
      continue;
    }
    if (i >= 1 && TRANSPARENT_PRE_SUB_FLAGS.has(tok) && completedTokens[0].toLowerCase() === 'fastboot') {
      i++;
      continue;
    }

    const match = currentNodes.find((n) => n.token.toLowerCase() === tok);
    if (!match || !match.children) {
      return { nodes: [], multiTokenPrefix: false };
    }
    currentNodes = match.children;
    i++;
  }

  const multiTokenPrefix = currentNodes.some((n) => n.token.includes(' '));
  return { nodes: currentNodes, multiTokenPrefix };
}

/**
 * Compute device-aware autocomplete suggestions and inline ghost suffix.
 */
export function getCompletions(
  input: string,
  locale: Locale,
  context?: AutocompleteContext
): AutocompleteResult {
  const trailingSpace = /\s$/.test(input);
  const trimmedLeft = input.trimStart();
  const selectedDevice = context?.selectedDevice ?? null;
  const devices = context?.devices ?? [];

  if (!trimmedLeft) {
    const orderedRoot = [...COMMAND_CATALOG].sort((a, b) => {
      if (!selectedDevice) return 0;
      if (a.token === selectedDevice.transport && b.token !== selectedDevice.transport) return -1;
      if (b.token === selectedDevice.transport && a.token !== selectedDevice.transport) return 1;
      return 0;
    });
    return {
      suggestions: orderedRoot.map((node) => ({
        insertText: node.token,
        display: node.token,
        description: node[locale],
        details: locale === 'ru' ? node.detailsRu : node.detailsEn,
        kind: node.kind,
        dangerous: node.dangerous,
        deviceHint: selectedDevice?.transport === node.token,
        appendSpace: node.appendSpace ?? true
      })),
      ghostSuffix: ''
    };
  }

  const tokens = tokenizeCommand(trimmedLeft);
  const completedTokens = trailingSpace ? tokens : tokens.slice(0, -1);
  const partialRaw = trailingSpace ? '' : tokens[tokens.length - 1] ?? '';
  const queryLower = partialRaw.toLowerCase();

  const lastCompleted = completedTokens[completedTokens.length - 1]?.toLowerCase();
  if (lastCompleted === '-s' && completedTokens.length >= 2) {
    const rootTool = completedTokens[0].toLowerCase().replace(/\.exe$/, '') as TransportKind;
    const candidates = devices.filter(
      (d) => (rootTool !== 'adb' && rootTool !== 'fastboot') || d.transport === rootTool
    );
    const matchedDevices = candidates.filter(
      (d) =>
        !queryLower ||
        d.serial.toLowerCase().startsWith(queryLower) ||
        (d.model && d.model.toLowerCase().includes(queryLower))
    );
    const suggestions: AutocompleteSuggestion[] = matchedDevices.map((d) => ({
      insertText: d.serial,
      display: d.serial,
      description: `${d.model || d.product || d.serial} (${d.mode.toUpperCase()})`,
      kind: 'device',
      deviceHint: selectedDevice?.serial === d.serial,
      appendSpace: true
    }));
    const first = matchedDevices[0];
    const ghostSuffix =
      queryLower &&
      first &&
      !trailingSpace &&
      first.serial.toLowerCase().startsWith(queryLower) &&
      first.serial.length > queryLower.length
        ? first.serial.slice(queryLower.length)
        : '';
    return { suggestions, ghostSuffix };
  }

  const { nodes, multiTokenPrefix } = findActiveNodes(completedTokens);
  let activeNodes = nodes;
  let query = queryLower;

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

  const isDevicePreferred = (node: CatalogNode): boolean => {
    if (!selectedDevice) return false;
    if (completedTokens.length === 0 && node.token === selectedDevice.transport) return true;
    if (selectedDevice.mode === 'sideload' && node.token === 'sideload') return true;
    if (selectedDevice.mode === 'recovery' && (node.token === 'sideload' || node.token === 'reboot')) {
      return true;
    }
    if (
      selectedDevice.transport === 'fastboot' &&
      completedTokens.length === 1 &&
      completedTokens[0].toLowerCase() === 'fastboot' &&
      (node.token === 'getvar' || node.token === 'erase' || node.token === 'flash')
    ) {
      return true;
    }
    return false;
  };

  const prefixMatches: CatalogNode[] = [];
  const containsMatches: CatalogNode[] = [];

  for (const node of activeNodes) {
    const candidate = node.token.toLowerCase();
    if (!query || candidate.startsWith(query)) {
      prefixMatches.push(node);
    } else if (candidate.includes(query)) {
      containsMatches.push(node);
    }
  }

  prefixMatches.sort((a, b) => {
    const pa = isDevicePreferred(a) ? 0 : 1;
    const pb = isDevicePreferred(b) ? 0 : 1;
    return pa - pb;
  });

  const ordered = [...prefixMatches, ...containsMatches].slice(0, 12);
  const suggestions: AutocompleteSuggestion[] = ordered.map((node) => ({
    insertText: node.token,
    display: node.token,
    description: node[locale],
    details: locale === 'ru' ? node.detailsRu : node.detailsEn,
    risk: node.risk,
    backupable: node.backupable,
    backupHint: locale === 'ru' ? node.backupHintRu : node.backupHintEn,
    kind: node.kind,
    dangerous: node.dangerous,
    deviceHint: isDevicePreferred(node),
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

  const lastSpaceIdx = input.search(/\S+$/);
  const prefix = lastSpaceIdx >= 0 ? input.slice(0, lastSpaceIdx) : '';
  return `${prefix}${suggestion.insertText}${suffixSpace}`;
}
