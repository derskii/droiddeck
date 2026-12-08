import type { PartitionInfo } from './types';

export const PARTITIONS: PartitionInfo[] = [
  {
    name: 'frp',
    en: 'Factory Reset Protection state',
    ru: 'Блокировка Factory Reset Protection (FRP)',
    detailsEn:
      'Stores Google FRP lock state. Commonly erased after clean flashing or on your own test phone so setup does not ask for an old account.',
    detailsRu:
      'Хранит флаг привязки Google FRP. Обычно стирают (fastboot erase frp) после чистой прошивки или на своём тестовом устройстве, чтобы сбросить старую привязку.',
    risk: 'moderate',
    caution: true,
    commonForErase: true
  },
  {
    name: 'boot',
    en: 'Kernel and primary ramdisk',
    ru: 'Ядро и основной ramdisk (boot)',
    detailsEn:
      'Contains the Linux kernel (and ramdisk on Android 12 and older). Flash boot.img to update kernels, restore stock boot, or install Magisk/KernelSU on pre-GKI devices.',
    detailsRu:
      'Содержит ядро Linux и ramdisk (на Android 12 и ниже). Прошивают при смене ядра, возврате стока или установке root на устройствах без отдельного init_boot.',
    risk: 'moderate',
    caution: true,
    backupable: true,
    backupHintEn: 'Can be dumped via `fastboot fetch` (newer bootloaders) or pulled from your stock firmware zip.',
    backupHintRu: 'Можно попробовать выгрузить через fastboot fetch (на новых загрузчиках) либо взять из архива стоковой прошивки.',
    commonForFlash: true
  },
  {
    name: 'init_boot',
    en: 'Generic ramdisk (Android 13+ root target)',
    ru: 'Отдельный ramdisk (Android 13+, для root)',
    detailsEn:
      'Separated ramdisk introduced in Android 13. On modern Pixels, Xiaomi, and OnePlus phones, patch init_boot.img (not boot.img) for Magisk/APatch.',
    detailsRu:
      'Начиная с Android 13 именно здесь лежит ramdisk. Для установки Magisk/APatch на современных Pixel, Xiaomi и OnePlus патчат и прошивают init_boot, а не boot.',
    risk: 'moderate',
    caution: true,
    backupable: true,
    backupHintEn: 'Grab stock init_boot.img from your firmware archive or try `fastboot fetch` before patching.',
    backupHintRu: 'Сохраните стоковый init_boot.img из прошивки или попробуйте скопировать через fastboot fetch перед прошивкой патча.',
    commonForFlash: true
  },
  {
    name: 'vendor_boot',
    en: 'Vendor ramdisk, recovery & DTB',
    ru: 'Вендорный ramdisk, recovery и DTB',
    detailsEn:
      'Holds vendor kernel modules, device tree blobs, and on many A/B phones the recovery ramdisk. Mismatched vendor_boot causes instant bootloops into bootloader.',
    detailsRu:
      'Хранит модули ядра производителя, DTB и на многих A/B-смартфонах — встроенное рекавери. Несовместимый образ сразу отправляет телефон в bootloop.',
    risk: 'moderate',
    caution: true,
    backupable: true,
    backupHintEn: 'Keep the matching stock vendor_boot.img handy or try `fastboot fetch` before flashing.',
    backupHintRu: 'Обязательно держите под рукой стоковый vendor_boot.img или попробуйте выгрузить его через fastboot fetch.',
    commonForFlash: true
  },
  {
    name: 'vendor_kernel_boot',
    en: 'GKI vendor kernel modules (Android 13+)',
    ru: 'Модули ядра вендора (GKI / Android 13+)',
    detailsEn:
      'Stores vendor-specific DLKM modules paired with the GKI kernel. Only flash images built for your exact firmware build.',
    detailsRu:
      'Содержит драйверы и модули ядра конкретного производителя для GKI. Прошивайте только образ строго от вашей версии прошивки.',
    risk: 'moderate',
    caution: true,
    backupable: true,
    backupHintEn: 'Try `fastboot fetch` or extract from your stock payload.bin before modifying.',
    backupHintRu: 'Попробуйте fastboot fetch или заранее извлеките из payload.bin текущей прошивки.',
    commonForFlash: true
  },
  {
    name: 'recovery',
    en: 'Recovery environment (TWRP / stock)',
    ru: 'Среда восстановления (TWRP / сток)',
    detailsEn:
      'Dedicated recovery OS used for OTA updates, ADB sideload, and backups. Safe to flash custom recovery on devices with a separate recovery partition.',
    detailsRu:
      'Среда восстановления для OTA-обновлений, ADB sideload и бэкапов. Сюда ставят TWRP/OrangeFox на моделях с отдельным разделом recovery.',
    risk: 'safe',
    backupable: true,
    backupHintEn: 'Try `fastboot fetch` or use `fastboot boot recovery.img` first to test without overwriting.',
    backupHintRu: 'Для проверки кастомного рекавери лучше сначала запустить его разово через fastboot boot без прошивки.',
    commonForFlash: true
  },
  {
    name: 'vbmeta',
    en: 'Verified Boot metadata (AVB)',
    ru: 'Метаданные Verified Boot (AVB)',
    detailsEn:
      'Stores cryptographic hashes for Android Verified Boot. When flashing custom boot/recovery, vbmeta is often reflashed with --disable-verity --disable-verification.',
    detailsRu:
      'Хранит подписи проверки целостности системы (AVB). При установке кастомов/рута часто перепрошивают с флагами --disable-verity --disable-verification.',
    risk: 'moderate',
    caution: true,
    backupable: true,
    backupHintEn: 'Extract stock vbmeta.img from your ROM or try `fastboot fetch` first.',
    backupHintRu: 'Заранее достаньте стоковый vbmeta.img из прошивки или попробуйте скопировать через fastboot fetch.',
    commonForFlash: true
  },
  {
    name: 'vbmeta_system',
    en: 'System Verified Boot metadata',
    ru: 'Метаданные AVB системных разделов',
    detailsEn:
      'AVB verification chain for system, system_ext, and product. Flash with verification disabled when modifying dynamic system images.',
    detailsRu:
      'Цепочка проверки AVB для system, system_ext и product. Трогают при прошивке GSI или модификации системного раздела.',
    risk: 'moderate',
    caution: true,
    backupable: true,
    backupHintEn: 'Keep stock vbmeta_system.img from your firmware package before flashing.',
    backupHintRu: 'Сохраните стоковый vbmeta_system.img из архива прошивки.',
    commonForFlash: true
  },
  {
    name: 'vbmeta_vendor',
    en: 'Vendor Verified Boot metadata',
    ru: 'Метаданные AVB раздела vendor',
    detailsEn:
      'AVB verification metadata covering vendor and odm partitions.',
    detailsRu:
      'Метаданные проверки цифровой подписи для разделов vendor и odm.',
    risk: 'moderate',
    caution: true,
    backupable: true,
    backupHintEn: 'Keep stock vbmeta_vendor.img from your firmware package before flashing.',
    backupHintRu: 'Сохраните стоковый vbmeta_vendor.img из архива прошивки.',
    commonForFlash: true
  },
  {
    name: 'dtbo',
    en: 'Device Tree Blob Overlay',
    ru: 'Оверлей дерева устройств (dtbo)',
    detailsEn:
      'Hardware configuration overlays (display panels, touchscreens, camera sensors). Custom kernels sometimes bundle an updated dtbo.img.',
    detailsRu:
      'Настройки железа поверх основного дерева устройств (экран, сенсор, камеры). Иногда обновляется вместе с кастомным ядром.',
    risk: 'moderate',
    caution: true,
    backupable: true,
    backupHintEn: 'Try `fastboot fetch` or keep stock dtbo.img ready to avoid broken display/touch.',
    backupHintRu: 'Попробуйте fastboot fetch или держите стоковый dtbo.img — неверный файл может сломать тачскрин или экран.',
    commonForFlash: true
  },
  {
    name: 'userdata',
    en: 'Internal storage & installed apps',
    ru: 'Память пользователя и приложения (userdata)',
    detailsEn:
      'Holds all photos, downloads, apps, and account data. Erasing or formatting userdata performs a full factory wipe.',
    detailsRu:
      'Все ваши фото, файлы, приложения и настройки. Стирание или форматирование этого раздела полностью очищает телефон (сброс до заводских настроек).',
    risk: 'moderate',
    caution: true,
    commonForErase: true
  },
  {
    name: 'metadata',
    en: 'Encryption keys & dynamic layout metadata',
    ru: 'Ключи шифрования и метаданные (metadata)',
    detailsEn:
      'Stores File-Based Encryption (FBE) metadata and snapshot state. Usually erased alongside userdata during clean ROM installs.',
    detailsRu:
      'Служебные ключи шифрования FBE и снимков системы. Обычно стирают вместе с userdata при чистой перепрошивке (если не стереть, телефон может не загрузиться).',
    risk: 'moderate',
    caution: true,
    commonForErase: true
  },
  {
    name: 'cache',
    en: 'Temporary system cache & logs',
    ru: 'Временный кэш и логи (cache)',
    detailsEn:
      'Stores temporary OTA staging files and recovery logs on non-A/B devices. Safe to erase at any time without losing personal files.',
    detailsRu:
      'Временный кэш обновлений и логи рекавери (на старых устройствах). Можно смело стирать — личные данные не пострадают.',
    risk: 'safe',
    commonForErase: true
  },
  {
    name: 'misc',
    en: 'Bootloader Control Block (BCB)',
    ru: 'Служебные флаги загрузки (misc)',
    detailsEn:
      'Small control block telling the bootloader whether to boot normally, enter recovery, or finish an OTA. Erasing resets stuck recovery boot loops.',
    detailsRu:
      'Небольшой блок флагов для загрузчика (в какой режим грузиться следующим). Очистка помогает, если телефон зациклился в recovery.',
    risk: 'safe',
    commonForErase: true
  },
  {
    name: 'super',
    en: 'Unified dynamic partition container',
    ru: 'Контейнер динамических разделов (super)',
    detailsEn:
      'Contains system, system_ext, product, vendor, and odm inside one dynamic container. Flash super.img from bootloader fastboot (not fastbootd).',
    detailsRu:
      'Единый контейнер, внутри которого лежат system, vendor, product и odm. Цельный super.img прошивают из обычного fastboot (не fastbootd).',
    risk: 'moderate',
    caution: true,
    commonForFlash: true
  },
  {
    name: 'system',
    en: 'Core Android OS framework',
    ru: 'Основной системный раздел Android (system)',
    detailsEn:
      'Core OS binaries, framework, and system apps. On modern dynamic-partition devices, flash system.img (or GSI) inside userspace fastbootd.',
    detailsRu:
      'Системные файлы, фреймворк и встроенные программы Android. На устройствах с разделом super прошивается (в т.ч. GSI) из режима fastbootd.',
    risk: 'moderate',
    caution: true,
    commonForFlash: true
  },
  {
    name: 'system_ext',
    en: 'OEM system extensions',
    ru: 'Расширения системы от вендора (system_ext)',
    detailsEn:
      'Vendor extensions tightly coupled to the system framework. Flash inside fastbootd when updating ROMs.',
    detailsRu:
      'Расширения ОС от производителя, тесно связанные с system. На динамических разделах прошивается из fastbootd.',
    risk: 'moderate',
    caution: true,
    commonForFlash: true
  },
  {
    name: 'product',
    en: 'Device-specific apps & overlays',
    ru: 'Модельные приложения и ресурсы (product)',
    detailsEn:
      'Model-specific preinstalled apps, Google Apps overlays, and media resources.',
    detailsRu:
      'Предустановленные приложения, пакеты Google и настройки интерфейса под конкретную модель. На super прошивается из fastbootd.',
    risk: 'moderate',
    caution: true,
    commonForFlash: true
  },
  {
    name: 'vendor',
    en: 'Hardware HALs & proprietary drivers',
    ru: 'Драйверы железа и HAL (vendor)',
    detailsEn:
      'SoC drivers, camera/audio HALs, and proprietary blobs. Must match your ROM/Android version.',
    detailsRu:
      'Проприетарные драйверы процессора, камеры, звука и библиотек железа. Должен совпадать по версии Android с прошивкой.',
    risk: 'moderate',
    caution: true,
    commonForFlash: true
  },
  {
    name: 'odm',
    en: 'ODM hardware customizations',
    ru: 'Доп. настройки производителя платы (odm)',
    detailsEn:
      'Board-level ODM overlays and SKU configurations inside the dynamic super partition.',
    detailsRu:
      'Конфигурации ревизии платы и SKU производителя. На современных устройствах находится внутри super.',
    risk: 'moderate',
    caution: true,
    commonForFlash: true
  },
  {
    name: 'abl',
    en: 'Qualcomm Android Bootloader (Fastboot itself)',
    ru: 'Загрузчик Qualcomm ABL (сам режим Fastboot!)',
    detailsEn:
      'FATAL RISK: abl implements Fastboot on Qualcomm devices. If you erase or flash a broken abl, Fastboot disappears completely and USB flashing stops working — only EDL / hardware testpoint recovery can fix it.',
    detailsRu:
      'ФАТАЛЬНО ОПАСНО: именно в abl находится сам Fastboot на Qualcomm. Если стереть abl или зашить битый образ, телефон больше не войдёт в Fastboot по USB — его уже не перепрошить обычным кабелем, поможет только EDL / тестпоинт или программатор. Скачать abl через fastboot после стирания невозможно.',
    risk: 'fatal',
    caution: true,
    backupable: false,
    commonForFlash: true
  },
  {
    name: 'xbl',
    en: 'Qualcomm eXtensible Bootloader (early init)',
    ru: 'Низкоуровневый загрузчик Qualcomm XBL',
    detailsEn:
      'FATAL RISK: Primary Qualcomm DDR/clock initialization stage before abl. Erasing or corrupting xbl causes an instant hard-brick (black screen, 9008 EDL only).',
    detailsRu:
      'ФАТАЛЬНО ОПАСНО: первичный инициализатор памяти и питания Qualcomm до запуска Fastboot. Стирание или ошибка прошивки xbl превращает телефон в «кирпич» с чёрным экраном (поднятие только через EDL 9008 / сервис).',
    risk: 'fatal',
    caution: true,
    backupable: false,
    commonForFlash: true
  },
  {
    name: 'bootloader',
    en: 'Unified bootloader binary',
    ru: 'Основной образ загрузчика (bootloader)',
    detailsEn:
      'FATAL RISK: Core bootloader stage. Erasing or flashing an image from another model bricks USB fastboot completely without a hardware programmer.',
    detailsRu:
      'ФАТАЛЬНО ОПАСНО: основной загрузчик устройства. Если его стереть или прошить файл от другой модели, пропадёт даже Fastboot — восстановление только через аварийный режим чипсета или сервис.',
    risk: 'fatal',
    caution: true,
    backupable: false,
    commonForFlash: true
  },
  {
    name: 'lk',
    en: 'MediaTek Little Kernel bootloader (Fastboot)',
    ru: 'Загрузчик MediaTek Little Kernel (сам Fastboot)',
    detailsEn:
      'FATAL RISK: Implements Fastboot and display init on MediaTek devices. Erasing lk kills Fastboot immediately; recovery requires SP Flash Tool / BROM.',
    detailsRu:
      'ФАТАЛЬНО ОПАСНО: загрузчик Little Kernel отвечает за экран и сам режим Fastboot на MediaTek. Если стереть lk, Fastboot исчезнет — восстановить можно только через BROM / SP Flash Tool.',
    risk: 'fatal',
    caution: true,
    backupable: false,
    commonForFlash: true
  },
  {
    name: 'preloader',
    en: 'MediaTek earliest hardware preloader',
    ru: 'Прелоадер MediaTek (первый этап запуска)',
    detailsEn:
      'FATAL RISK: First code run by MediaTek SoC to initialize RAM and USB handshake. Erasing or flashing a wrong preloader hard-bricks the phone.',
    detailsRu:
      'ФАТАЛЬНО ОПАСНО: самый первый загрузчик MediaTek, поднимающий ОЗУ и USB. Ошибка при прошивке или стирании прелоадера ведёт к тяжёлому кирпичу и восстановлению через тестпоинт.',
    risk: 'fatal',
    caution: true,
    backupable: false,
    commonForFlash: true
  },
  {
    name: 'efs',
    en: 'IMEI, baseband & radio calibration (Samsung/Exynos)',
    ru: 'IMEI, серийники и калибровки сети (efs)',
    detailsEn:
      'CRITICAL: Stores unique device IMEI, MAC addresses, and modem calibration. Erasing efs permanently breaks cellular signal and cannot be restored from stock firmware! Back it up first.',
    detailsRu:
      'КРИТИЧЕСКИ ВАЖНО: здесь лежат уникальные IMEI, MAC-адреса и калибровки модема. Если стереть efs, пропадёт мобильная сеть и их нельзя достать из обычной прошивки! Сначала обязательно сделайте копию.',
    risk: 'critical',
    caution: true,
    backupable: true,
    backupHintEn: 'Try `fastboot fetch` below, or back up /efs in TWRP / root (`dd`) BEFORE touching this partition.',
    backupHintRu: 'Попробуйте сохранить копию через fastboot fetch или сделайте дамп в TWRP / через root (dd) ДО любых операций с разделом.'
  },
  {
    name: 'nvram',
    en: 'MediaTek IMEI, Wi-Fi & RF calibration',
    ru: 'IMEI, Wi-Fi и калибровки радиомодуля MediaTek (nvram)',
    detailsEn:
      'CRITICAL: Holds factory IMEI, Wi-Fi/BT MAC addresses, and RF calibration unique to your motherboard. Erasing nvram wipes IMEI permanently unless backed up.',
    detailsRu:
      'КРИТИЧЕСКИ ВАЖНО: хранит уникальные IMEI, MAC-адреса Wi-Fi/Bluetooth и заводские калибровки радиомодуля MediaTek. Без резервной копии после стирания сеть не вернуть.',
    risk: 'critical',
    caution: true,
    backupable: true,
    backupHintEn: 'Back up nvram via `fastboot fetch` (if supported) or TWRP / MTK client before erasing.',
    backupHintRu: 'Обязательно скопируйте раздел (fastboot fetch, TWRP или MTKClient) перед стиранием — в стоковой прошивке вашего IMEI нет.'
  },
  {
    name: 'nvdata',
    en: 'MediaTek modem NV configuration',
    ru: 'Энергонезависимая память модема MediaTek (nvdata)',
    detailsEn:
      'CRITICAL: Stores active modem NV items paired with nvram. Back up before erasing to avoid invalid IMEI / NVRAM warning.',
    detailsRu:
      'КРИТИЧЕСКИ ВАЖНО: хранит рабочие NV-параметры модема в паре с nvram. Не стирайте без резервной копии, иначе появится ошибка NVRAM / потеря сети.',
    risk: 'critical',
    caution: true,
    backupable: true,
    backupHintEn: 'Copy via `fastboot fetch` or recovery backup first.',
    backupHintRu: 'Сделайте копию через fastboot fetch или в рекавери перед изменением.'
  },
  {
    name: 'persist',
    en: 'Sensor calibration, fingerprint & Widevine DRM',
    ru: 'Калибровки датчиков, сканера отпечатка и ключи DRM (persist)',
    detailsEn:
      'CRITICAL: Contains gyroscope/proximity/fingerprint calibration, Wi-Fi/BT MACs, and Widevine L1 keys. Erasing breaks auto-rotate, fingerprint, and HD streaming permanently!',
    detailsRu:
      'КРИТИЧЕСКИ ВАЖНО: хранит заводскую калибровку гироскопа, датчика приближения, отпечатка пальца и ключи Widevine L1. После стирания может навсегда сломаться сканер отпечатка, камера/автоповорот и HD-видео. Обязательно сохраните копию!',
    risk: 'critical',
    caution: true,
    backupable: true,
    backupHintEn: 'Try `fastboot fetch` or back up /persist in TWRP/root before wiping or flashing.',
    backupHintRu: 'Сначала попробуйте сделать копию через fastboot fetch или сдампите раздел в TWRP / через root (dd).'
  },
  {
    name: 'radio',
    en: 'Cellular baseband / modem firmware',
    ru: 'Прошивка сотового модема (radio)',
    detailsEn:
      'Baseband radio firmware controlling LTE/5G, calls, and SMS. Flash the exact radio.img from your official firmware release.',
    detailsRu:
      'Прошивка модема, отвечающая за связь 4G/5G, звонки и SMS. Прошивайте только radio.img от официальной прошивки вашей модели.',
    risk: 'moderate',
    caution: true,
    backupable: true,
    backupHintEn: 'Stock radio.img is included in official factory images.',
    backupHintRu: 'Стоковый образ всегда есть в архиве официальной заводской прошивки.',
    commonForFlash: true
  },
  {
    name: 'modem',
    en: 'Baseband modem image (NON-HLOS)',
    ru: 'Образ модема связи (modem / NON-HLOS)',
    detailsEn:
      'Qualcomm modem firmware (NON-HLOS.bin). Needed when updating firmware versions or fixing broken mobile data/Wi-Fi after ROM changes.',
    detailsRu:
      'Прошивка модема Qualcomm (NON-HLOS.bin). Обновляют при переходе между версиями Android или для исправления отваливающейся связи/Wi-Fi.',
    risk: 'moderate',
    caution: true,
    backupable: true,
    backupHintEn: 'Keep stock modem.img from your current firmware before flashing.',
    backupHintRu: 'Возьмите стоковый modem.img из вашей текущей прошивки на случай отката.',
    commonForFlash: true
  },
  {
    name: 'dsp',
    en: 'Audio, camera & modem DSP firmware',
    ru: 'Прошивка цифрового процессора сигналов (dsp)',
    detailsEn:
      'Firmware for Hexagon DSP co-processors handling audio processing, sensors, and camera ISP.',
    detailsRu:
      'Прошивка сопроцессоров DSP (звук, обработка с камеры, датчики). Обновляется в составе официальной прошивки.',
    risk: 'moderate',
    caution: true,
    commonForFlash: true
  },
  {
    name: 'bluetooth',
    en: 'Bluetooth controller firmware',
    ru: 'Прошивка контроллера Bluetooth',
    detailsEn:
      'Dedicated firmware image for the Bluetooth/FM SoC subsystem.',
    detailsRu:
      'Встроенная прошивка радиомодуля Bluetooth.',
    risk: 'moderate',
    commonForFlash: true
  },
  {
    name: 'splash',
    en: 'Boot splash logo image',
    ru: 'Картинка логотипа при включении (splash)',
    detailsEn:
      'Displays the static manufacturer logo right after power-on before Android boot animation starts. Low risk to customize with a matching-format image.',
    detailsRu:
      'Статичная картинка-логотип при самом включении до анимации Android. Обычно меняют ради кастомного логотипа загрузки.',
    risk: 'safe',
    backupable: true,
    backupHintEn: 'Try `fastboot fetch` to save your original boot logo first.',
    backupHintRu: 'Можно предварительно выгрузить оригинальное лого через fastboot fetch.',
    commonForFlash: true
  },
  {
    name: 'cust',
    en: 'Regional OEM customization (Xiaomi)',
    ru: 'Региональные настройки Xiaomi / OEM (cust)',
    detailsEn:
      'Carrier and regional customization assets on Xiaomi/MIUI/HyperOS devices.',
    detailsRu:
      'Региональные конфигурации операторов и настройки MIUI / HyperOS.',
    risk: 'safe',
    commonForFlash: true
  }
];

export function findPartitionInfo(name: string): PartitionInfo | undefined {
  return PARTITIONS.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());
}
