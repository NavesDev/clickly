import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createSeedState } from '../../../shared/bridge';
import { resolveLanguage } from '../../../shared/i18n';
import { renderApp } from '../../../test/renderApp';

let app: Awaited<ReturnType<typeof renderApp>>;
afterEach(() => app?.cleanup());

describe('SettingsTab', () => {
  it('shows the defaults from the specification', async () => {
    app = await renderApp();
    await app.user.click(screen.getByRole('tab', { name: /settings/i }));
    expect(screen.getByRole('combobox', { name: 'Theme' })).toHaveValue('system');
    expect(screen.getByRole('combobox', { name: 'Clicks-per-second limit' })).toHaveValue('50');
    expect(screen.getByRole('combobox', { name: 'Send mode' })).toHaveValue('input');
    expect(screen.getByRole('switch', { name: 'Start with Windows' })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('switch', { name: 'Minimize to tray' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('Version 1.0.0')).toBeInTheDocument();
  });

  it('applies the theme to the document', async () => {
    app = await renderApp();
    await app.user.click(screen.getByRole('tab', { name: /settings/i }));
    await app.user.selectOptions(screen.getByRole('combobox', { name: 'Theme' }), 'dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    await app.user.selectOptions(screen.getByRole('combobox', { name: 'Theme' }), 'system');
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it('switches the language to Portuguese', async () => {
    app = await renderApp();
    await app.user.click(screen.getByRole('tab', { name: /settings/i }));
    await app.user.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'pt-BR');
    expect(screen.getByRole('tab', { name: /configurações/i })).toBeInTheDocument();
    expect(screen.getByText('Iniciar com o Windows')).toBeInTheDocument();
  });

  it('stores start disabled on the master switch', async () => {
    app = await renderApp();
    await app.user.click(screen.getByRole('tab', { name: /settings/i }));
    const sw = screen.getByRole('switch', { name: 'Start disabled' });
    await app.user.click(sw);
    expect(sw).toHaveAttribute('aria-checked', 'true');
  });
});

describe('Updates', () => {
  it('checks for updates and says when it is up to date', async () => {
    app = await renderApp();
    await app.user.click(screen.getByRole('tab', { name: /settings/i }));
    expect(screen.queryByText('Test')).not.toBeInTheDocument();
    await app.user.click(screen.getByRole('button', { name: 'Check for updates' }));
    expect(await screen.findByText('You have the latest version')).toBeInTheDocument();
  });

  it('offers the newer version and installs it', async () => {
    app = await renderApp({ latestVersion: '1.1.0' });
    await app.user.click(screen.getByRole('tab', { name: /settings/i }));
    await app.user.click(screen.getByRole('button', { name: 'Check for updates' }));
    expect(await screen.findByText('Version 1.1.0 is available')).toBeInTheDocument();
    await app.user.click(screen.getByRole('button', { name: 'Update' }));
    expect(await screen.findByText(/Installing/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check for updates' })).toBeDisabled();
  });

  it('marks the test channel', async () => {
    const initial = { ...createSeedState(), version: '1.0.3-test.12', channel: 'test' as const };
    app = await renderApp({ initial });
    expect(screen.getByRole('banner')).toHaveTextContent('Clickly Test');
    await app.user.click(screen.getByRole('tab', { name: /settings/i }));
    expect(screen.getByText('Version 1.0.3-test.12')).toBeInTheDocument();
    expect(screen.getByText(/Test build: changes not tested yet/)).toBeInTheDocument();
  });
});

describe('resolveLanguage', () => {
  it('follows Windows for "system"', () => {
    expect(resolveLanguage('system', 'pt-BR')).toBe('pt-BR');
    expect(resolveLanguage('system', 'pt-PT')).toBe('pt-BR');
    expect(resolveLanguage('system', 'de-DE')).toBe('en');
    expect(resolveLanguage('en', 'pt-BR')).toBe('en');
  });
});
