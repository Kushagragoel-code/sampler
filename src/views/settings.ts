import type { CurrencyCode, ThemeChoice } from '../types';
import { h } from '../lib/dom';
import { icon } from '../lib/icons';
import { downloadText } from '../lib/download';
import { CURRENCY_NAMES, DEFAULT_RATES } from '../lib/money';
import { todayISO } from '../lib/dates';
import { store } from '../store';
import { exportJSON, importJSON, resetAll, updateSettings } from '../actions';
import { button, pageHeading, settings, toast } from '../ui';

const CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'INR'];
const THEMES: [ThemeChoice, string][] = [
  ['system', 'Match my device'],
  ['light', 'Light'],
  ['dark', 'Dark'],
];

export function settingsView(): HTMLElement {
  const s = settings();
  const state = store.get();

  const currency = h(
    'select',
    {
      class: 'select',
      set: { id: 'currency' },
      on: {
        change: (e) => {
          const code = (e.target as HTMLSelectElement).value as CurrencyCode;
          updateSettings({ currency: code, rate: DEFAULT_RATES[code] });
        },
      },
    },
    CURRENCIES.map((c) => h('option', { set: { value: c, selected: c === s.currency } }, `${c} · ${CURRENCY_NAMES[c]}`)),
  );

  const rate = h('input', {
    class: 'input',
    set: { type: 'number', id: 'rate', min: '0.01', step: '0.01', value: String(s.rate) },
    on: {
      change: (e) => {
        const v = Number((e.target as HTMLInputElement).value);
        if (Number.isFinite(v) && v > 0) updateSettings({ rate: v });
      },
    },
  });

  const time = h('input', {
    class: 'input',
    set: { type: 'time', id: 'reminder', value: s.reminderTime },
    on: {
      change: (e) => {
        const v = (e.target as HTMLInputElement).value;
        if (/^\d{2}:\d{2}$/.test(v)) updateSettings({ reminderTime: v });
      },
    },
  });

  const fileInput = h('input', {
    class: 'sr-only',
    set: { type: 'file', id: 'import-file', accept: 'application/json,.json' },
    on: {
      change: async (e) => {
        const input = e.target as HTMLInputElement;
        const file = input.files?.[0];
        if (!file) return;
        const text = await file.text();
        if (!window.confirm('Importing replaces everything currently in Sampler on this device. Continue?')) {
          input.value = '';
          return;
        }
        const error = importJSON(text);
        toast(error ?? 'Imported.');
        input.value = '';
      },
    },
  });

  return h(
    'div',
    { class: 'container narrow' },
    pageHeading('', 'Settings', 'Currency, theme, reminders and backups. Everything is stored on this device only.'),
    h(
      'section',
      { class: 'panel form-stack' },
      h('h2', { class: 'mini-title' }, 'Money'),
      h('div', { class: 'form-grid' }, h('div', { class: 'field' }, h('label', { set: { htmlFor: 'currency' } }, 'Currency'), currency), h('div', { class: 'field' }, h('label', { set: { htmlFor: 'rate' } }, `Rate: ${s.currency} per 1 USD`), rate)),
      h('p', { class: 'muted small' }, 'Gear prices are rough US dollar estimates converted at this rate. Change the rate, or check real prices near you, for a more accurate picture.'),
    ),
    h(
      'section',
      { class: 'panel form-stack' },
      h('h2', { class: 'mini-title' }, 'Appearance'),
      h(
        'div',
        { class: 'chip-row', attrs: { role: 'group', 'aria-label': 'Theme' } },
        THEMES.map(([value, label]) => h('button', { class: 'chip', set: { type: 'button' }, attrs: { 'aria-pressed': String(s.theme === value) }, on: { click: () => updateSettings({ theme: value }) } }, label)),
      ),
    ),
    h(
      'section',
      { class: 'panel form-stack' },
      h('h2', { class: 'mini-title' }, 'Reminders'),
      h('div', { class: 'field narrow-field' }, h('label', { set: { htmlFor: 'reminder' } }, 'Time of day for calendar reminders'), time),
      h('p', { class: 'muted small' }, 'Used when you add a trial to your calendar. Sampler sends no notifications by itself.'),
    ),
    h(
      'section',
      { class: 'panel form-stack' },
      h('h2', { class: 'mini-title' }, 'Your data'),
      h('p', { class: 'muted' }, `Saved here: ${state.trials.length} ${state.trials.length === 1 ? 'trial' : 'trials'}, ${state.hobbies.length} ${state.hobbies.length === 1 ? 'hobby' : 'hobbies'} tracked, ${state.saved.length} saved.`),
      h(
        'div',
        { class: 'btn-row' },
        button('Export a backup', () => downloadText(`sampler-backup-${todayISO()}.json`, exportJSON(), 'application/json'), 'ghost', { icon: icon('download', 16) }),
        button('Import a backup', () => fileInput.click(), 'ghost'),
        fileInput,
        button(
          'Erase everything',
          () => {
            if (window.confirm('Erase every trial, session and setting on this device? This cannot be undone.')) {
              resetAll();
              toast('Everything erased.');
            }
          },
          'danger',
        ),
      ),
      h('p', { class: 'muted small' }, 'Sampler stores data in your browser. Clearing site data or switching browser will remove it, so export a backup now and then.'),
    ),
  );
}
