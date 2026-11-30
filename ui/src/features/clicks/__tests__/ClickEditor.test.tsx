import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp } from '../../../test/renderApp';
import { pick } from '../../../test/pick';

let app: Awaited<ReturnType<typeof renderApp>>;
afterEach(() => app?.cleanup());

describe('ClickEditor', () => {
  it('opens no click until one is chosen, and closes it when chosen again', async () => {
    app = await renderApp();
    expect(screen.queryByRole('textbox', { name: 'Click name' })).not.toBeInTheDocument();
    expect(screen.getByTestId('click-row-c1')).toHaveAttribute('aria-pressed', 'false');
    await app.user.click(screen.getByTestId('click-row-c1'));
    expect(screen.getByRole('textbox', { name: 'Click name' })).toHaveValue('Click');
    await app.user.click(screen.getByTestId('click-row-c1'));
    expect(screen.queryByRole('textbox', { name: 'Click name' })).not.toBeInTheDocument();
  });

  it('edits the name, button, and speed of the selected click', async () => {
    app = await renderApp();
    await app.user.click(screen.getByTestId('click-row-c1'));
    const name = screen.getByRole('textbox', { name: 'Click name' });
    await app.user.clear(name);
    await app.user.type(name, 'Attack');
    expect(screen.getByTestId('click-row-c1')).toHaveTextContent('Attack');

    await app.user.click(screen.getByRole('radio', { name: 'Right' }));
    expect(screen.getByRole('radio', { name: 'Right' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('click-row-c1')).toHaveTextContent('Right · 10/s · toggle');

    const speed = screen.getByRole('slider', { name: 'Speed' });
    act(() => speed.focus());
    await app.user.keyboard('{ArrowRight>15/}');
    expect(screen.getByTestId('cps-value')).toHaveTextContent('25');
    expect(screen.getByText(/clicks\/s · 40 ms/)).toBeInTheDocument();
    await act(async () => {});
    expect(screen.getByTestId('click-row-c1')).toHaveTextContent('Right · 25/s · toggle');
  });

  it('adds and removes clicks, keeping at least one', async () => {
    app = await renderApp();
    await app.user.click(screen.getByTestId('click-row-c1'));
    expect(screen.getByRole('button', { name: 'Remove' })).toBeDisabled();
    await app.user.click(screen.getByRole('button', { name: 'Add click' }));
    expect(screen.getByRole('textbox', { name: 'Click name' })).toHaveValue('Click 2');
    await app.user.click(screen.getByRole('button', { name: 'Remove' }));
    expect(screen.queryByText('Click 2')).not.toBeInTheDocument();
  });

  it('toggles per-click options', async () => {
    app = await renderApp();
    await app.user.click(screen.getByTestId('click-row-c1'));
    const jitter = screen.getByRole('switch', { name: 'Random jitter' });
    expect(jitter).toHaveAttribute('aria-checked', 'true');
    await app.user.click(jitter);
    expect(jitter).toHaveAttribute('aria-checked', 'false');

    await app.user.click(screen.getByRole('switch', { name: 'Stop after a number of clicks' }));
    expect(screen.getByRole('spinbutton', { name: 'Number of clicks' })).toHaveValue(100);

    await app.user.click(screen.getByRole('switch', { name: 'Always click the same point' }));
    expect(screen.getByText(/X 960 · Y 540/)).toBeInTheDocument();
  });

  it('switches the edited profile', async () => {
    app = await renderApp();
    await pick(app.user, 'Profile to edit', 'Minecraft');
    expect(screen.getByTestId('click-row-c2')).toHaveTextContent('Attack');
    expect(screen.getByTestId('click-row-c3')).toHaveTextContent('Right · 5/s · hold');
    await app.user.click(screen.getByTestId('click-row-c3'));
    expect(screen.getByRole('textbox', { name: 'Click name' })).toHaveValue('Place blocks');
    expect(screen.getByRole('combobox', { name: 'Hotkey mode' })).toHaveTextContent('Hold');
  });

  it('the click hotkey toggles the click in the active profile', async () => {
    app = await renderApp();
    await act(async () => { fireEvent.keyDown(document.body, { key: 'F6' }); });
    expect(screen.getByTestId('stat-active')).toHaveTextContent('1');
    await act(async () => { fireEvent.keyDown(document.body, { key: 'Escape' }); });
    expect(screen.getByTestId('stat-active')).toHaveTextContent('0');
  });
});
