import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp } from '../../../test/renderApp';

let app: Awaited<ReturnType<typeof renderApp>>;
afterEach(() => app?.cleanup());

describe('master switch (R5)', () => {
  it('turning it off stops clicks and shows the banner', async () => {
    app = await renderApp();
    await app.user.click(screen.getByRole('button', { name: 'Start Click' }));
    expect(screen.getByTestId('stat-active')).toHaveTextContent('1');

    await app.user.click(screen.getByRole('switch', { name: 'Turn Clickly on or off' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Clickly is off');
    expect(screen.getByTestId('stat-active')).toHaveTextContent('0');
    expect(screen.getByTestId('side-profile')).toHaveTextContent('None');
    expect(screen.getByText(/Hotkeys released · Ctrl\+Alt\+F6 to turn on/)).toBeInTheDocument();
  });

  it('the banner turns it back on', async () => {
    app = await renderApp();
    await app.user.click(screen.getByRole('switch', { name: 'Turn Clickly on or off' }));
    await app.user.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Turn on' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Turn Clickly on or off' })).toHaveAttribute('aria-checked', 'true');
  });

  it('the master hotkey works while off', async () => {
    app = await renderApp();
    await act(async () => { fireEvent.keyDown(document.body, { key: 'F6', ctrlKey: true, altKey: true }); });
    expect(screen.getByRole('alert')).toBeInTheDocument();
    await act(async () => { fireEvent.keyDown(document.body, { key: 'F6', ctrlKey: true, altKey: true }); });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
