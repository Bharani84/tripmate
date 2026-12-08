// What kind of reminder this is, guessed from words in its title (no AI). Edit the keyword lists here.
import { ICON } from '../theme';

export interface Category { key: string; name: string; icon: string; fg: string; tile: string; words: string[] }

export const CATEGORIES: Category[] = [
  { key: 'medicine', name: 'Medicine', fg: '#7A4FC0', tile: '#E9E0F7', icon: ICON.pill,
    words: ['tablet', 'pill', 'medicine', 'syrup', 'insulin', 'dose', 'capsule', 'drops'] },
  { key: 'lab', name: 'Lab test', fg: '#B0306A', tile: '#F7E1EB', icon: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3M7.5 15h9',
    words: ['blood', 'test', 'lab', 'scan', 'x-ray', 'xray', 'sugar', 'thyroid'] },
  { key: 'doctor', name: 'Doctor visit', fg: '#1D5FAF', tile: '#DDE8F6', icon: 'M5 3H4v5a4 4 0 0 0 8 0V3h-1M8 12v2a5 5 0 0 0 10 0v-1M18 9a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
    words: ['doctor', 'dr', 'dentist', 'checkup', 'check-up', 'hospital', 'clinic', 'eye', 'vaccine'] },
  { key: 'travel', name: 'Travel', fg: '#0E7F86', tile: '#DCEEEE', icon: 'M4 8h16v11H4zM9 8V5h6v3M9 12v3M15 12v3',
    words: ['flight', 'train', 'bus', 'trip', 'travel', 'airport', 'ticket'] },
  { key: 'celebration', name: 'Celebration', fg: '#C7771A', tile: '#F6E6CF', icon: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-1.5-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3.5-2-5 1',
    words: ['birthday', 'anniversary', 'party', 'wedding'] },
  { key: 'payment', name: 'Payment', fg: '#2A8550', tile: '#DCEFE3', icon: 'M3 6h18v12H3zM3 10h18M7 15h3',
    words: ['bill', 'fee', 'fees', 'rent', 'emi', 'payment', 'pay', 'recharge', 'insurance'] },
  { key: 'school', name: 'School', fg: '#7A5200', tile: '#F1E6D0', icon: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5M22 9v5',
    words: ['school', 'class', 'exam', 'tuition', 'college', 'homework'] },
];
export const GENERAL: Category = { key: 'general', name: 'General', fg: '#5B6175', tile: '#EEF0F3', icon: ICON.rem, words: [] };

/** The first category (in list order, so "Eye drops" is Medicine) with a keyword in the title. A word matches with or without a plural "s" ("tablets", "bills"). */
export function categoryOf(title: string): Category {
  const words = title.toLowerCase().split(/[^a-z0-9-]+/).filter(Boolean);
  const has = (k: string) => words.some((w) => w === k || w === k + 's' || w === k + 'es');
  return CATEGORIES.find((c) => c.words.some(has)) ?? GENERAL;
}
