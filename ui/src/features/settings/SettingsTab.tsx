import { AppearanceSection, SafetySection, SystemSection, UpdatesSection } from './components/Sections';

export function SettingsTab() {
  return (
    <div>
      <AppearanceSection />
      <SafetySection />
      <SystemSection />
      <UpdatesSection />
    </div>
  );
}
