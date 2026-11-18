import { browser } from '$app/env';
import { writable } from 'svelte/store';
export { getChartTheme } from '#lib/chartTheme.js';

/**
 * Centralised API base URL. Change this for deployment (e.g. to relative /api or full URL).
 */
export const API_BASE = '/api';
const THEME_STORAGE_KEY = 'internal-facing-theme';

export const GLOBAL_UNIT_OPTIONS = [
  'A',
  'Hz',
  'kg',
  'kW',
  'L/s',
  'm3/h',
  'mm',
  'Pa',
  'RPM',
  'V',
  '°C'
];

export const FAN_ACOUSTIC_DEFAULT_SOUND_POWER_COLUMNS = ['63', '125', '250', '500', '1k', '2k', '4k', '8k'];

export const PERMISSIBLE_USE_MODE_OPTIONS = [
  { value: 'dedicated', label: '1) Dedicated grey permissible-use line' },
  { value: 'upper', label: '2) Upper efficiency line only' },
  { value: 'lower', label: '3) Lower efficiency line only' },
  { value: 'both', label: '4) Both efficiency lines' },
  { value: 'none', label: '5) No permissible-use shading' }
];

export function emptyProductForm() {
  return {
    model: '',
    product_type_key: 'fan',
    series_id: null,
    series_name: '',
    printed_template_id: '',
    online_template_id: '',
    descriptionSections: [{ key: 'description1_html', title: 'Description 1', html: '' }],
    show_rpm_band_shading: true,
    permissible_use_mode: 'both',
    band_graph_background_color: '#ffffff',
    band_graph_label_text_color: '#000000'
  };
}

export const theme = writable('light');

export function applyTheme(nextTheme) {
  theme.set(nextTheme);
  if (browser) {
    document.documentElement.dataset.theme = nextTheme;
    document.documentElement.dataset.bsTheme = nextTheme;
    localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
  }
}

export function initTheme() {
  if (!browser) return;
  const savedTheme = localStorage.getItem(THEME_STORAGE_KEY) || 'light';
  applyTheme(savedTheme);
}

export function toggleTheme(currentTheme) {
  applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
}
