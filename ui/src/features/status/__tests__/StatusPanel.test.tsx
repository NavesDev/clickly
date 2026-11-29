import { act, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp } from '../../../test/renderApp';
import { formatElapsed } from '../utils/format';

let app: Awaited<ReturnType<typeof renderApp>>;
afterEach(() => app?.cleanup());

describe('formatElapsed', () => {
  it.each([[0, '0:00'], [75_000, '1:15'], [3_725_000, '1:02:05']])('%d ms → %s', (ms, text) => {
    expect(formatElapsed(ms)).toBe(text);
  });
});

describe('StatusPanel', () => {
  it('starts and stops every click of the edited profile', async () => {
    app = await renderApp();
    expect(screen.getByTestId('status-text')).toHaveTextContent('Ready');
    await app.user.click(screen.getByRole('button', { name: 'Start all' }));
    expect(screen.getByTestId('status-text')).toHaveTextContent('1 click running');
    await app.user.click(screen.getByRole('button', { name: 'Stop all' }));
    expect(screen.getByTestId('status-text')).toHaveTextContent('Ready');
  });

  it('counts clicks from ticks', async () => {
    app = await renderApp();
    await app.user.click(screen.getByRole('button', { name: 'Start all' }));
    act(() => app.core.advance(1000));
    expect(screen.getByTestId('stat-total')).toHaveTextContent('10');
  });

  it('shows the detected game profile (R1)', async () => {
    app = await renderApp();
    expect(screen.getByText('General profile · F6 live')).toBeInTheDocument();
    await app.user.selectOptions(screen.getByRole('combobox', { name: 'Simulate focused window' }), 'javaw.exe');
    expect(screen.getByText('Minecraft detected · F6 and F7 live')).toBeInTheDocument();
    expect(screen.getByTestId('side-profile')).toHaveTextContent('Minecraft');
  });

  it('a disabled game falls back to the General profile', async () => {
    app = await renderApp();
    await app.user.selectOptions(screen.getByRole('combobox', { name: 'Simulate focused window' }), 'RobloxPlayerBeta.exe');
    expect(screen.getByText('General profile · F6 live (Roblox is off)')).toBeInTheDocument();
  });

  it('switching windows stops running clicks (R3)', async () => {
    app = await renderApp();
    await app.user.click(screen.getByRole('button', { name: 'Start all' }));
    await app.user.selectOptions(screen.getByRole('combobox', { name: 'Simulate focused window' }), 'javaw.exe');
    expect(screen.getByTestId('stat-active')).toHaveTextContent('0');
  });
});
