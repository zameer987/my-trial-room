import { ASSETS } from './assets';
import { UNTUCKED_ASSETS } from './untuckedAssets';
import { CASUAL_TUCKED_ASSETS } from './casualTuckedAssets';
import { FEMALE_ASSETS } from './femaleAssets';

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
    gender: 'male',
    title: 'White Oxford + Charcoal',
    subtitle: '360° Casual Room • Black Loafers',
    shirtName: 'White Oxford Shirt',
    shirtColor: '#eef2f6',
    trouserName: 'Charcoal Slim Trousers',
    trouserColor: '#2c313c',
    fit: 'Slim',
    is360: true,
    tuckedIs360: true,
    untuckedIs360: true,
    frames: UNTUCKED_ASSETS.room_360,
    tuckedFrames: CASUAL_TUCKED_ASSETS.room_360,
    untuckedFrames: UNTUCKED_ASSETS.room_360,
  },
  {
    id: 'look-navy',
    gender: 'male',
    title: 'Navy Linen + Camel Chinos',
    subtitle: 'Studio Front • Brown Loafers',
    shirtName: 'Midnight Navy Linen Shirt',
    shirtColor: '#1f3454',
    trouserName: 'Camel Tailored Chinos',
    trouserColor: '#b5936a',
    fit: 'Regular',
    is360: false,
    tuckedIs360: false,
    untuckedIs360: false,
    frames: [UNTUCKED_ASSETS.navy_front],
    tuckedFrames: [ASSETS.navy_front],
    untuckedFrames: [UNTUCKED_ASSETS.navy_front],
  },
  {
    id: 'look-black',
    gender: 'male',
    title: 'Jet Black Knit + Denim',
    subtitle: 'Studio Front • White Sneakers',
    shirtName: 'Jet Black Knit Tee',
    shirtColor: '#1b1d22',
    trouserName: 'Indigo Slim Denim',
    trouserColor: '#233857',
    fit: 'Slim',
    is360: false,
    tuckedIs360: false,
    untuckedIs360: false,
    frames: [UNTUCKED_ASSETS.black_front],
    tuckedFrames: [ASSETS.black_front],
    untuckedFrames: [UNTUCKED_ASSETS.black_front],
  },
  {
    id: 'look-female-sage-dress',
    gender: 'female',
    title: 'Sage Green Midi Dress',
    subtitle: '360° Casual Room • Tan Sandals',
    shirtName: 'Sage Green Cotton A-Line Dress',
    shirtColor: '#8d9b85',
    trouserName: 'Tan Flat Sandals',
    trouserColor: '#a66f46',
    fit: 'Regular',
    is360: true,
    frames: FEMALE_ASSETS.room_360,
  },
];

export function resolveOutfitForTuck(outfit, tuckIn) {
  if (!outfit) return outfit;
  if (outfit.tuckedFrames && outfit.untuckedFrames) {
    const useTucked = Boolean(tuckIn);
    const frames = useTucked ? outfit.tuckedFrames : outfit.untuckedFrames;
    const is360 = useTucked ? Boolean(outfit.tuckedIs360) : Boolean(outfit.untuckedIs360);
    return {
      ...outfit,
      frames,
      is360,
      subtitle: `${useTucked ? 'Tucked In' : 'Untucked'} • ${outfit.subtitle}`,
    };
  }
  return outfit;
}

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
    gender: o.gender,
    title: o.title,
    shirtName: o.shirtName,
    shirtColor: o.shirtColor,
    trouserName: o.trouserName,
    trouserColor: o.trouserColor,
    fit: o.fit,
    preview: o.untuckedFrames?.[0] || o.frames[0],
    sourceUrl: '',
    createdAt: o.is360 ? '360° Room Look' : 'Studio Look',
  }));
}
