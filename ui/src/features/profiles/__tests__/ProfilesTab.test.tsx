import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp } from '../../../test/renderApp';
import { pick } from '../../../test/pick';

let app: Awaited<ReturnType<typeof renderApp>>;
afterEach(() => app?.cleanup());

const openTab = async () => app.user.click(screen.getByRole('tab', { name: /profiles/i }));

describe('ProfilesTab', () => {
  it('lists General first with badges', async () => {
    app = await renderApp();
    await openTab();
    const general = screen.getByTestId('profile-general');
    expect(within(general).getByText('Default')).toBeInTheDocument();
    expect(within(general).getByText('In use')).toBeInTheDocument();
    expect(within(screen.getByTestId('profile-p_minecraft')).getByText('Waiting')).toBeInTheDocument();
    expect(within(screen.getByTestId('profile-p_roblox')).getByText('Off')).toBeInTheDocument();
  });

  it('shows a picture for each profile: the game icon, else a known logo, else a gamepad', async () => {
    app = await renderApp();
    await openTab();
    expect(screen.getByTestId('profile-p_minecraft').querySelector('.ti-brand-minecraft')).not.toBeNull();
    expect(screen.getByTestId('profile-p_cookie').querySelector('.ti-cookie')).not.toBeNull();
    expect(screen.getByTestId('profile-general').querySelector('.ti-world')).not.toBeNull();
    await pick(app.user, 'Simulate focused window', 'newgame.exe');
    await app.user.click(screen.getByRole('button', { name: /link/i }));
    const linked = screen.getAllByTestId(/^profile-p_/).at(-1)!;
    expect(linked.querySelector('.ti-device-gamepad-2')).not.toBeNull();
  });

  it('disabling General leaves no active profile (R1.4)', async () => {
    app = await renderApp();
    await openTab();
    await app.user.click(screen.getByRole('switch', { name: 'Enable General profile' }));
    expect(screen.getByTestId('side-profile')).toHaveTextContent('None');
  });

  it('links the focused game', async () => {
    app = await renderApp();
    await openTab();
    await app.user.click(screen.getByRole('button', { name: 'Link open game' }));
    expect(screen.getByRole('status')).toHaveTextContent(/Open the game/);
    await pick(app.user, 'Simulate focused window', 'newgame.exe');
    await app.user.click(screen.getByRole('button', { name: 'Link open game' }));
    expect(screen.getByRole('status')).toHaveTextContent('newgame linked');
    expect(screen.getByText('newgame.exe', { selector: 'span' })).toBeInTheDocument();
  });

  it('removes a game profile', async () => {
    app = await renderApp();
    await openTab();
    await app.user.click(screen.getByRole('button', { name: 'Remove Roblox profile' }));
    expect(screen.queryByTestId('profile-p_roblox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove General profile' })).not.toBeInTheDocument();
  });

  it('turning off auto switch keeps the General profile in games (R3)', async () => {
    app = await renderApp();
    await openTab();
    await app.user.click(screen.getByRole('switch', { name: "Switch to the game's profile while it's focused" }));
    await pick(app.user, 'Simulate focused window', 'Minecraft');
    expect(screen.getByTestId('side-profile')).toHaveTextContent('General');
  });
});
