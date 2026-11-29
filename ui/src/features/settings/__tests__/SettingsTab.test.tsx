import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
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

describe('resolveLanguage', () => {
  it('follows Windows for "system"', () => {
    expect(resolveLanguage('system', 'pt-BR')).toBe('pt-BR');
    expect(resolveLanguage('system', 'pt-PT')).toBe('pt-BR');
    expect(resolveLanguage('system', 'de-DE')).toBe('en');
    expect(resolveLanguage('en', 'pt-BR')).toBe('en');
  });
});
