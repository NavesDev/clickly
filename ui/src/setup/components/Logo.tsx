import s from '../SetupApp.module.css';

/** The Clickly tile: a white pointer on the brand gradient. */
export function Logo({ small }: { small?: boolean }) {
  const size = small ? 24 : 40;
  return (
    <div className={`${s.logo} ${small ? s.logoSmall : ''}`}>
      <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
        <path fill="#fff" d="M30 18v62l15-15 11 21 10-5-11-20h21z" />
      </svg>
    </div>
  );
}

/** Small logo, title, and hint at the top of a screen. */
export function ScreenHeader({ title, hint, icon }: { title: string; hint?: string; icon?: JSX.Element }) {
  return (
    <div className={s.header}>
      {icon ?? <Logo small />}
      <div>
        <h2 className={s.h2}>{title}</h2>
        {hint && <p className={s.muted}>{hint}</p>}
      </div>
    </div>
  );
}
