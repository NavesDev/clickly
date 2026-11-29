import { useT } from '../../../shared/i18n';
import type { Profile } from '../../../shared/types';
import { Button, Chip, Icon, IconTile, Switch } from '../../../shared/ui';
import { hotkeyLabel } from '../../hotkeys';
import s from './ProfileCard.module.css';

export function ProfileCard({ profile, live, onToggle, onRemove }: {
  profile: Profile;
  live: boolean;
  onToggle: (enabled: boolean) => void;
  onRemove: () => void;
}) {
  const t = useT();
  const badge = !profile.enabled
    ? <Chip>{t('profiles.off')}</Chip>
    : live
      ? <Chip tone="success" icon="check">{t('profiles.inUse')}</Chip>
      : <Chip>{profile.builtin ? t('profiles.fallback') : t('profiles.waiting')}</Chip>;
  const clicks = profile.clicks
    .map((c) => `${c.name} (${t(`button.${c.button}`).toLowerCase()}, ${hotkeyLabel(c.hotkey) ?? t('hotkeys.none')})`)
    .join(' · ') || t('profiles.noClicks');
  const cls = [s.card, live && s.live, !profile.enabled && s.disabled].filter(Boolean).join(' ');
  return (
    <div className={cls} data-testid={`profile-${profile.id}`}>
      <IconTile><Icon name={profile.builtin ? 'world' : 'device-gamepad-2'} /></IconTile>
      <div className={s.main}>
        <p className={s.name}>
          {profile.name}
          {profile.builtin ? <Chip tone="accent" small>{t('profiles.default')}</Chip> : <span className={s.exe}>{profile.exe}</span>}
        </p>
        <p className={s.summary}>{profile.builtin ? `${t('profiles.anyWindow')} · ` : ''}{clicks}</p>
      </div>
      {badge}
      {!profile.builtin && (
        <Button icon="trash" variant="ghost" aria-label={t('profiles.remove', { name: profile.name })} onClick={onRemove} />
      )}
      <Switch checked={profile.enabled} onChange={onToggle} label={t('profiles.enable', { name: profile.name })} />
    </div>
  );
}
