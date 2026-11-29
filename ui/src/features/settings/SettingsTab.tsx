import { AppearanceSection, SafetySection, SystemSection } from './components/Sections';

export function SettingsTab() {
  return (
    <div>
      <AppearanceSection />
      <SafetySection />
      <SystemSection />
    </div>
  );
}
