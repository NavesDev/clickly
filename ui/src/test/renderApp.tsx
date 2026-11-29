import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../app/App';
import { connectBridge, createMockCore, type MockCoreOptions } from '../shared/bridge';
import { store } from '../shared/state';

/** Renders the whole app against a fresh mock core (architecture D10: tests run against the mock core). */
export async function renderApp(options: MockCoreOptions = {}) {
  store.reset();
  const core = createMockCore({ keyboard: true, ...options });
  const disconnect = connectBridge(store, core);
  const user = userEvent.setup();
  const view = render(<App />);
  // Wait for the first snapshot.
  await view.findByRole('tablist');
  return {
    ...view,
    core,
    user,
    cleanup: () => { disconnect(); core.dispose(); },
  };
}
