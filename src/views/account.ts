import { account, deleteAccount, staticHost, redraw, signIn, signOut, signUp } from '../account';
import { h } from '../lib/dom';
import { icon } from '../lib/icons';
import { pageHeading, toast } from '../ui';

/* Form state lives here so it survives redraws. */
const form = { mode: 'signin' as 'signin' | 'signup', email: '', name: '', busy: false, error: null as string | null };
let deleting = false;

function field(id: string, label: string, input: HTMLElement, hint?: string): HTMLElement {
  return h('div', { class: 'field' }, h('label', { set: { htmlFor: id } }, label), input, hint ? h('p', { class: 'muted small' }, hint) : null);
}

function signInForm(): HTMLElement {
  const signup = form.mode === 'signup';
  const email = h('input', { class: 'input', set: { id: 'email', type: 'email', autocomplete: 'email', value: form.email, required: true }, on: { input: (e) => (form.email = (e.target as HTMLInputElement).value) } });
  const name = h('input', { class: 'input', set: { id: 'name', type: 'text', autocomplete: 'given-name', value: form.name, maxLength: 60 }, on: { input: (e) => (form.name = (e.target as HTMLInputElement).value) } });
  const password = h('input', { class: 'input', set: { id: 'password', type: 'password', autocomplete: signup ? 'new-password' : 'current-password', minLength: 8, required: true } });

  const submit = async (e: Event): Promise<void> => {
    e.preventDefault();
    if (form.busy) return;
    form.busy = true;
    form.error = null;
    redraw();
    try {
      if (signup) await signUp(form.email.trim(), password.value, form.name.trim());
      else await signIn(form.email.trim(), password.value);
      toast(signup ? 'Account made. Your data now saves to it.' : 'Signed in. Your data is synced.');
    } catch (err) {
      form.error = err instanceof Error ? err.message : 'Something went wrong.';
    }
    form.busy = false;
    redraw();
  };

  return h(
    'section',
    { class: 'panel' },
    h(
      'div',
      { class: 'seg', attrs: { role: 'tablist', 'aria-label': 'Sign in or sign up' } },
      (['signin', 'signup'] as const).map((m) =>
        h('button', { class: `seg-btn${form.mode === m ? ' on' : ''}`, set: { type: 'button' }, attrs: { role: 'tab', 'aria-selected': String(form.mode === m) }, on: { click: () => ((form.mode = m), (form.error = null), redraw()) } }, m === 'signin' ? 'Sign in' : 'Make an account'),
      ),
    ),
    h(
      'form',
      { class: 'account-form', on: { submit: (e) => void submit(e) } },
      field('email', 'Email', email),
      signup ? field('name', 'First name (optional)', name) : null,
      field('password', 'Password', password, signup ? 'At least 8 characters.' : undefined),
      form.error ? h('p', { class: 'ai-error', attrs: { role: 'alert' } }, form.error) : null,
      h('div', { class: 'btn-row' }, h('button', { class: 'btn btn-primary', set: { type: 'submit', disabled: form.busy } }, form.busy ? 'One moment…' : signup ? 'Make my account' : 'Sign in')),
    ),
  );
}

function signedIn(): HTMLElement {
  const a = account();
  const user = a.user;
  if (!user) return h('div');
  const status =
    a.sync === 'saving' ? 'Saving…' : a.sync === 'error' ? 'Could not save just now. It will try again on your next change.' : a.savedAt ? `Saved to your account at ${new Date(a.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.` : 'Saved to your account.';

  const password = h('input', { class: 'input', set: { id: 'del-password', type: 'password', autocomplete: 'current-password' } });
  return h(
    'div',
    null,
    h(
      'section',
      { class: 'panel' },
      h('p', { class: 'kicker' }, 'Signed in'),
      h('h2', { class: 'display-sm' }, user.name || user.email),
      user.name ? h('p', { class: 'muted' }, user.email) : null,
      h('p', { class: 'sync-line' }, icon('check', 16), status),
      h('p', { class: 'muted small' }, 'Your trials, notes, saved hobbies and tracker are stored on this device and in your account, so you can pick up on another phone or laptop.'),
      a.ai.enabled ? h('p', { class: 'muted small' }, `AI answers left today: ${a.ai.remaining} of ${a.ai.dailyLimit}.`) : null,
      h('div', { class: 'btn-row' }, h('button', { class: 'btn btn-ghost', set: { type: 'button' }, on: { click: () => void signOut().then(() => toast('Signed out. Your data stays on this device.')) } }, 'Sign out')),
    ),
    h(
      'section',
      { class: 'panel' },
      h('h3', { class: 'mini-title' }, 'Delete your account'),
      h('p', { class: 'muted small' }, 'Removes your account and everything saved in it from the server. The copy on this device stays until you reset it in Settings.'),
      deleting
        ? h(
            'form',
            {
              class: 'account-form',
              on: {
                submit: (e) => {
                  e.preventDefault();
                  void deleteAccount(password.value)
                    .then(() => {
                      deleting = false;
                      toast('Account deleted.');
                    })
                    .catch((err: unknown) => toast(err instanceof Error ? err.message : 'Could not delete it.'));
                },
              },
            },
            field('del-password', 'Type your password to confirm', password),
            h('div', { class: 'btn-row' }, h('button', { class: 'btn btn-danger', set: { type: 'submit' } }, 'Delete my account for good'), h('button', { class: 'btn btn-quiet', set: { type: 'button' }, on: { click: () => ((deleting = false), redraw()) } }, 'Cancel')),
          )
        : h('div', { class: 'btn-row' }, h('button', { class: 'btn btn-ghost', set: { type: 'button' }, on: { click: () => ((deleting = true), redraw()) } }, 'Delete account…')),
    ),
  );
}

export function accountView(): HTMLElement {
  const a = account();
  const body = !a.ready
    ? h('p', { class: 'muted' }, 'Checking…')
    : !a.online
      ? h(
          'section',
          { class: 'panel' },
          h('p', null, staticHost ? 'Accounts, cloud saving and the AI features run on the Sampler server, which this online version does not include.' : 'The Sampler server is not running, so accounts are unavailable.'),
          h('p', { class: 'muted' }, 'Everything else works, and your trials and notes save on this device.'),
          h('p', { class: 'muted small' }, 'The full app, with the server, database and Gemini, is in the project code: run npm install, then npm run dev.'),
        )
      : a.user
        ? signedIn()
        : signInForm();
  return h(
    'div',
    { class: 'container narrow' },
    pageHeading('', a.user ? 'Your account' : 'Save your trials everywhere', a.user ? undefined : 'A free account keeps your trials, notes and tracker safe on any device, and switches on the AI coach. Sampler works without one too.'),
    body,
  );
}
