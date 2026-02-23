export const DEFAULT_TERMINAL_PROFILE = 'sandboxSimulated';

export const terminalProfiles = [
  {
    key: 'sandboxSimulated',
    label: 'Sandbox Simulado',
    simulated: true,
    discoveryMethod: null,
    locationId: null,
  },
  {
    key: 'prodInternet',
    label: 'Produccion Internet',
    simulated: false,
    discoveryMethod: 'internet',
    locationId: null,
  },
  {
    key: 'prodBluetooth',
    label: 'Produccion Bluetooth',
    simulated: false,
    discoveryMethod: 'bluetoothScan',
    locationId: null,
  },
];

export const terminalProfilesByKey = terminalProfiles.reduce((acc, profile) => {
  acc[profile.key] = profile;
  return acc;
}, {});

