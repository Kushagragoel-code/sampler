import type { ThemeChoice } from './types';
import { clear, h } from './lib/dom';
import { icon } from './lib/icons';
import { currentRoute, href, type Route } from './router';
import { store } from './store';
import { updateSettings } from './actions';
import { getHobby } from './data/hobbies';
import { emptyState, linkButton } from './ui';
import { homeView } from './views/home';
import { hobbyView } from './views/hobby';
import { matchView } from './views/match';
import { trialsView } from './views/trials';
import { trialView } from './views/trial';
import { verdictView } from './views/verdict';
import { accountView } from './views/account';
import { account, onAccountChange } from './account';
import { logView } from './views/log';
import { rentView } from './views/rent';
import { settingsView } from './views/settings';

const NAV: { to: string; label: string; match: Route['name'][] }[] = [
  { to: '/', label: 'Browse', match: ['home', 'hobby'] },
  { to: '/match', label: 'Find a match', match: ['match'] },
  { to: '/trials', label: 'My trials', match: ['trials', 'trial', 'verdict'] },
  { to: '/log', label: 'Tracker', match: ['log'] },
  { to: '/rent', label: 'Rent vs buy', match: ['rent'] },
];

function resolvedTheme(choice: ThemeChoice): 'light' | 'dark' {
  if (choice === 'system') return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  return choice;
}

export function applyTheme(): void {
  const theme = resolvedTheme(store.get().settings.theme);
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute('content', theme === 'dark' ? '#0f1014' : '#f6f2ea');
}

function header(route: Route): HTMLElement {
  const state = store.get();
  const activeTrials = state.trials.filter((t) => t.status === 'active').length;
  const theme = resolvedTheme(state.settings.theme);

  const nav = h(
    'nav',
    { class: 'main-nav', attrs: { 'aria-label': 'Main' } },
    NAV.map((item) => {
      const current = item.match.includes(route.name);
      return h(
        'a',
        { set: { href: href(item.to) }, attrs: current ? { 'aria-current': 'page' } : {} },
        item.label,
        item.to === '/trials' && activeTrials > 0 ? h('span', { class: 'count-pill', attrs: { 'aria-label': `${activeTrials} active` } }, String(activeTrials)) : null,
      );
    }),
  );

  return h(
    'header',
    { class: 'site-header' },
    h(
      'div',
      { class: 'container header-row' },
      h('a', { class: 'brand', set: { href: href('/') }, attrs: { 'aria-label': 'Sampler, home' } }, h('span', { class: 'brand-mark', attrs: { 'aria-hidden': 'true' } }, h('span'), h('span')), 'Sampler'),
      nav,
      h(
        'div',
        { class: 'header-tools' },
        h(
          'button',
          {
            class: 'tool-btn',
            set: { type: 'button', title: theme === 'dark' ? 'Switch to light' : 'Switch to dark' },
            attrs: { 'aria-label': theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme' },
            on: { click: () => updateSettings({ theme: theme === 'dark' ? 'light' : 'dark' }) },
          },
          icon(theme === 'dark' ? 'sun' : 'moon', 20),
        ),
        h('a', { class: 'tool-btn', set: { href: href('/settings'), title: 'Settings' }, attrs: { 'aria-label': 'Settings' } }, icon('sliders', 20)),
        accountButton(route),
      ),
    ),
  );
}

function accountButton(route: Route): HTMLElement | null {
  const a = account();
  if (!a.ready || !a.online) return null;
  const current: Record<string, string> = route.name === 'account' ? { 'aria-current': 'page' } : {};
  if (!a.user) return h('a', { class: 'btn btn-primary btn-sm account-btn', set: { href: href('/account') }, attrs: current }, 'Sign in');
  const label = a.user.name || a.user.email;
  return h(
    'a',
    { class: 'tool-btn avatar', set: { href: href('/account'), title: `Account: ${label}` }, attrs: { 'aria-label': `Your account, ${label}`, ...current } },
    label.slice(0, 1).toUpperCase(),
  );
}

function footer(): HTMLElement {
  return h(
    'footer',
    { class: 'site-footer' },
    h(
      'div',
      { class: 'container footer-row' },
      h('p', null, account().user ? 'Saved on this device and in your account. No tracking.' : 'Everything stays on this device unless you make an account. No tracking.'),
      h('p', null, 'Prices are rough estimates. Always check what things cost near you.'),
    ),
  );
}

function notFound(): HTMLElement {
  return h('div', { class: 'container' }, h('div', { class: 'page-head' }, emptyState('That page does not exist', 'The link may be old, or the hobby may have been renamed.', linkButton('/', 'Back to all hobbies', 'primary'))));
}

function viewFor(route: Route): HTMLElement {
  switch (route.name) {
    case 'home':
      return homeView();
    case 'hobby':
      return hobbyView(route.id ?? '');
    case 'match':
      return matchView();
    case 'trials':
      return trialsView();
    case 'trial':
      return trialView(route.id ?? '', route.query);
    case 'verdict':
      return verdictView(route.id ?? '');
    case 'log':
      return logView(route.id);
    case 'rent':
      return rentView(route.query);
    case 'settings':
      return settingsView();
    case 'account':
      return accountView();
    case 'notfound':
      return notFound();
  }
}

let lastKey = '';

export function mount(root: HTMLElement): void {
  const render = (): void => {
    const route = currentRoute();
    const key = `${route.name}:${route.id ?? ''}:${route.query.toString()}`;
    const changed = key !== lastKey;
    lastKey = key;
    const scrollY = window.scrollY;

    applyTheme();
    clear(root);
    const main = h('main', { attrs: { id: 'main', tabindex: '-1' } }, viewFor(route));
    root.append(header(route), main, footer());

    if (changed) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      const heading = main.querySelector('h1');
      if (heading instanceof HTMLElement) {
        heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
      }
      document.title = `${titleFor(route)} · Sampler`;
    } else {
      window.scrollTo({ top: scrollY, behavior: 'instant' });
    }
  };

  window.addEventListener('hashchange', render);
  store.subscribe(render);
  onAccountChange(render);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (store.get().settings.theme === 'system') render();
  });
  render();
}

function titleFor(route: Route): string {
  switch (route.name) {
    case 'home':
      return 'Try a hobby for one week';
    case 'hobby':
      return getHobby(route.id ?? '')?.name ?? 'Hobby';
    case 'match':
      return 'Find a match';
    case 'trials':
      return 'Your trials';
    case 'trial':
      return 'Your trial';
    case 'verdict':
      return 'Verdict';
    case 'log':
      return 'Tracker';
    case 'rent':
      return 'Rent vs buy';
    case 'settings':
      return 'Settings';
    case 'account':
      return 'Account';
    case 'notfound':
      return 'Not found';
  }
}
