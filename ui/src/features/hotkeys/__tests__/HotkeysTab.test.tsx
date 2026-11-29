import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp } from '../../../test/renderApp';

let app: Awaited<ReturnType<typeof renderApp>>;
afterEach(() => app?.cleanup());

const press = async (key: string, init: KeyboardEventInit = {}) => {
  await act(async () => {
    fireEvent.keyDown(document.body, { key, ...init });
    fireEvent.keyUp(document.body, { key, ...init });
  });
};

describe('HotkeysTab', () => {
  it('shows global hotkeys in display format', async () => {
    app = await renderApp();
    await app.user.click(screen.getByRole('tab', { name: /hotkeys/i }));
    expect(screen.getByRole('button', { name: /record a new hotkey for turn clickly/i })).toHaveTextContent('Ctrl+Alt+F6');
    expect(screen.getByRole('button', { name: /record a new hotkey for panic/i })).toHaveTextContent('Esc');
    expect(screen.getByRole('button', { name: /record a new hotkey for \+1/i })).toHaveTextContent('Ctrl+↑');
  });

  it('records a new click hotkey and warns about game keys', async () => {
    app = await renderApp();
    await app.user.click(screen.getByRole('tab', { name: /hotkeys/i }));
    const chip = screen.getByRole('button', { name: /record a new hotkey for click$/i });
    await app.user.click(chip);
    expect(chip).toHaveTextContent('Press…');
    await press('e');
    expect(chip).toHaveTextContent('E');
    expect(screen.getAllByRole('status')[0]).toHaveTextContent(/games often use E/);
  });

  it('rejects a hotkey already used in the same profile', async () => {
    app = await renderApp();
    await app.user.click(screen.getByRole('tab', { name: /hotkeys/i }));
    await app.user.selectOptions(screen.getByRole('combobox', { name: 'Profile' }), 'p_minecraft');
    const attack = screen.getByRole('button', { name: /record a new hotkey for attack/i });
    await app.user.click(attack);
    await press('F7');
    expect(attack).toHaveTextContent('F6');
    expect(screen.getAllByRole('status')[0]).toHaveTextContent(/F7 is already used/);
  });

  it('lists the hotkeys of the chosen profile', async () => {
    app = await renderApp();
    await app.user.click(screen.getByRole('tab', { name: /hotkeys/i }));
    await app.user.selectOptions(screen.getByRole('combobox', { name: 'Profile' }), 'p_roblox');
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByText('Fish')).toBeInTheDocument();
    expect(within(panel).getByText('Collect')).toBeInTheDocument();
  });
});
