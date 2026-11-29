import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { createMockSetup, type MockSetupOptions } from '../bridge/mockSetup';
import { compareVersions, setupStore } from '../hooks/useSetup';
import { SetupApp } from '../SetupApp';

let cleanup: (() => void) | null = null;
afterEach(() => { cleanup?.(); cleanup = null; });

async function renderSetup(options: MockSetupOptions = {}) {
  const core = createMockSetup({ tickMs: 0, ...options });
  const disconnect = setupStore.connect(core);
  cleanup = () => { disconnect(); core.dispose(); };
  const user = userEvent.setup();
  const view = render(<SetupApp />);
  await screen.findByRole('banner');
  return { ...view, core, user };
}

describe('Setup', () => {
  it('opens on Welcome and installs with the default options', async () => {
    const { user, core } = await renderSetup();
    expect(screen.getByRole('heading', { name: 'Clickly' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Install$/ }));
    expect(await screen.findByRole('heading', { name: 'Clickly is installed' })).toBeInTheDocument();
    expect(core.sent).toContainEqual({
      type: 'install',
      options: { folder: '%LOCALAPPDATA%\\Programs\\Clickly', startMenu: true, desktop: false, startWithWindows: false },
    });
  });

  it('sends the chosen options and the browsed folder', async () => {
    const { user, core } = await renderSetup();
    await user.click(screen.getByRole('button', { name: /Options/ }));
    await user.click(screen.getByRole('button', { name: /Browse/ }));
    expect(await screen.findByDisplayValue('D:\\Apps\\Clickly')).toBeInTheDocument();
    await user.click(screen.getByRole('switch', { name: 'Desktop shortcut' }));
    await user.click(screen.getByRole('switch', { name: 'Start with Windows' }));
    await user.click(screen.getByRole('button', { name: /^Install$/ }));
    await screen.findByRole('heading', { name: 'Clickly is installed' });
    expect(core.sent).toContainEqual({
      type: 'install',
      options: { folder: 'D:\\Apps\\Clickly', startMenu: true, desktop: true, startWithWindows: true },
    });
  });

  it('shows the error and retries', async () => {
    const { user, core } = await renderSetup({ failAt: 'shortcuts' });
    await user.click(screen.getByRole('button', { name: /^Install$/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Access is denied.');
    await user.click(screen.getByRole('button', { name: /Try again/ }));
    expect(core.sent.filter((c) => c.type === 'install')).toHaveLength(2);
  });

  it('offers an update when an older version is installed', async () => {
    const { user, core } = await renderSetup({ info: { installed: { version: '0.9.0', folder: 'C:\\Clickly' }, appRunning: true } });
    expect(screen.getByRole('heading', { name: 'Clickly 0.9.0 is installed' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Clickly is running');
    await user.click(screen.getByRole('button', { name: /Update to 1.0.0/ }));
    expect(await screen.findByRole('heading', { name: 'Clickly is updated' })).toBeInTheDocument();
    expect(core.sent).toContainEqual({ type: 'update' });
  });

  it('offers repair, not update, for the same version', async () => {
    await renderSetup({ info: { installed: { version: '1.0.0', folder: 'C:\\Clickly' } } });
    expect(screen.queryByRole('button', { name: /Update to/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Repair/ })).toBeInTheDocument();
  });

  it('uninstalls and can remove the settings too', async () => {
    const { user, core } = await renderSetup({ info: { mode: 'uninstall', installed: { version: '1.0.0', folder: 'C:\\Clickly' } } });
    expect(screen.getByRole('heading', { name: 'Uninstall Clickly?' })).toBeInTheDocument();
    await user.click(screen.getByRole('switch', { name: 'Keep my profiles and settings' }));
    await user.click(screen.getByRole('button', { name: /^Uninstall$/ }));
    expect(await screen.findByRole('heading', { name: 'Clickly was removed' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Open Clickly/ })).not.toBeInTheDocument();
    expect(core.sent).toContainEqual({ type: 'uninstall', keepSettings: false });
  });

  it('compares versions', () => {
    expect(compareVersions('1.0.0', '0.9.9')).toBe(1);
    expect(compareVersions('1.0', '1.0.0')).toBe(0);
    expect(compareVersions('1.2.0', '1.10.0')).toBe(-1);
  });
});
