import { ASSETS } from './assets';

export const ANGLE_LABELS = [
  'Front (0°)',
  'Front Right (45°)',
  'Right Side (90°)',
  'Back Right (135°)',
  'Back (180°)',
  'Back Left (225°)',
  'Left Side (270°)',
  'Front Left (315°)',
];

export const OUTFIT_PRESETS = [
  {
    id: 'look-oxford-room',
    title: 'White Oxford + Charcoal',
    subtitle: '360° Dressing Room • Black Loafers',
    shirtName: 'White Oxford Shirt',
    shirtColor: '#eef2f6',
    trouserName: 'Charcoal Slim Trousers',
    trouserColor: '#2c313c',
    fit: 'Slim',
    is360: true,
    frames: ASSETS.room_360,
  },
  {
    id: 'look-navy',
    title: 'Navy Linen + Camel Chinos',
    subtitle: 'Studio Front • Brown Loafers',
    shirtName: 'Midnight Navy Linen Shirt',
    shirtColor: '#1f3454',
    trouserName: 'Camel Tailored Chinos',
    trouserColor: '#b5936a',
    fit: 'Regular',
    is360: false,
    frames: [ASSETS.navy_front],
  },
  {
    id: 'look-black',
    title: 'Jet Black Knit + Denim',
    subtitle: 'Studio Front • White Sneakers',
    shirtName: 'Jet Black Knit Tee',
    shirtColor: '#1b1d22',
    trouserName: 'Indigo Slim Denim',
    trouserColor: '#233857',
    fit: 'Slim',
    is360: false,
    frames: [ASSETS.black_front],
  },
];

export function loadSavedOutfits() {
  try {
    const raw = localStorage.getItem('my_trial_room_luxury_saved');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    // ignore storage errors
  }
  return OUTFIT_PRESETS.map((o) => ({
    id: o.id,
    title: o.title,
    shirtName: o.shirtName,
    shirtColor: o.shirtColor,
    trouserName: o.trouserName,
    trouserColor: o.trouserColor,
    fit: o.fit,
    preview: o.frames[0],
    sourceUrl: '',
    createdAt: o.is360 ? '360° Room Look' : 'Studio Look',
  }));
}
