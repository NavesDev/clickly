import { useT } from '../../../shared/i18n';
import { Button } from '../../../shared/ui';
import { useProfileCommands } from '../hooks/useProfileCommands';

/** Links the game that was focused last, creating its profile. */
export function LinkGameButton() {
  const t = useT();
  const { linkActiveGame } = useProfileCommands();
  return <Button icon="plus" onClick={linkActiveGame}>{t('profiles.link')}</Button>;
}
