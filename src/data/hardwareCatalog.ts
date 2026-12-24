import type {
  FinishCode,
  HardwareCategory,
  HardwareItem,
  MountType,
} from '../types/hardware';
import { ARABELLA_RAW_ITEMS } from './arabellaCatalogData';

export const CATEGORY_LABELS: Record<HardwareCategory, string> = {
  hinges: 'Петли и замки',
  clamps: 'Коннекторы и зажимы',
  stabilizers: 'Штанги жёсткости',
  handles: 'Ручки и кнобы',
  sliding: 'Раздвижные системы',
  seals: 'Уплотнители и пороги',
  profiles: 'Профили зажимные',
};

export const MOUNT_LABELS: Record<MountType, string> = {
  'wall-glass': 'Стена – Стекло',
  'glass-glass': 'Стекло – Стекло',
  'floor-glass': 'Пол – Стекло',
  'ceiling-glass': 'Потолок – Стекло',
  'door-panel': 'На полотно двери',
  'edge-profile': 'На кромку стекла',
};

export const FINISH_LABELS: Record<FinishCode, string> = {
  chrome: 'Хром полированный (CP / PSS)',
  'matte-black': 'Чёрный матовый (BM)',
  'brushed-gold': 'Золото / Титан (Ti / BG)',
  'satin-nickel': 'Сатин / Анодированный (SC / AL)',
  bronze: 'Бронза (Br)',
};

export const FINISH_SHORT_LABELS: Record<FinishCode, string> = {
  chrome: 'Хром',
  'matte-black': 'Чёрный мат',
  'brushed-gold': 'Золото',
  'satin-nickel': 'Сатин',
  bronze: 'Бронза',
};

export const FINISH_SWATCHES: Record<FinishCode, string> = {
  chrome: '#CBD5E1',
  'matte-black': '#1E293B',
  'brushed-gold': '#C8A355',
  'satin-nickel': '#94A3B8',
  bronze: '#7C5A3C',
};

const CATEGORY_IMAGES: Record<HardwareCategory, string> = {
  hinges: '/src/assets/images/hw_hinge_chrome_1798118716142.jpg',
  clamps: '/src/assets/images/hw_clamp_black_1798118715555.jpg',
  stabilizers: '/src/assets/images/hw_stabilizer_bar_1798118716517.jpg',
  handles: '/src/assets/images/hw_handle_pull_1798118716196.jpg',
  sliding: '/src/assets/images/hw_sliding_roller_1798118719348.jpg',
  seals: '/src/assets/images/hw_seal_profile_1798118718064.jpg',
  profiles: '/src/assets/images/hw_seal_profile_1798118718064.jpg',
};

export const HARDWARE_CATALOG: HardwareItem[] = ARABELLA_RAW_ITEMS.map((item) => ({
  ...item,
  imageUrl: CATEGORY_IMAGES[item.category],
}));
