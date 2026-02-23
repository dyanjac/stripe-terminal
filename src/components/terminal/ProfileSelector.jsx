import { terminalProfiles } from '../../config/terminalProfiles';
import { IS_DEV } from '../../hooks/useStripeTerminal';

const ProfileSelector = ({ profileKey, onChange }) => {
  if (!IS_DEV) return null;

  return (
    <div className="profile-selector glass">
      <label htmlFor="terminalProfile">Perfil de terminal</label>
      <select
        id="terminalProfile"
        value={profileKey}
        onChange={(event) => onChange(event.target.value)}
      >
        {terminalProfiles.map((profile) => (
          <option key={profile.key} value={profile.key}>
            {profile.label}
          </option>
        ))}
      </select>
    </div>
  );
};

export default ProfileSelector;

