import type { NetworkDataset } from '@orbit-map/network';

/** Entirely synthetic sample data. It does not represent a real operator or live topology. */
export const demoNetwork: NetworkDataset = {
  nodes: [
    { id: 'pop-dac', type: 'pop', name: 'Dhaka POP (synthetic)', countryCode: 'BD', position: { lat: 23.8103, lng: 90.4125 }, confidence: 'simulated' },
    { id: 'pop-sin', type: 'pop', name: 'Singapore POP (synthetic)', countryCode: 'SG', position: { lat: 1.3521, lng: 103.8198 }, confidence: 'simulated' },
    { id: 'pop-fra', type: 'pop', name: 'Frankfurt POP (synthetic)', countryCode: 'DE', position: { lat: 50.1109, lng: 8.6821 }, confidence: 'simulated' },
    { id: 'dc-maa', type: 'data-center', name: 'Chennai Facility (synthetic)', countryCode: 'IN', position: { lat: 13.0827, lng: 80.2707 }, confidence: 'simulated' },
    { id: 'landing-cxb', type: 'landing-point', name: 'Cox’s Bazar Landing (illustrative)', countryCode: 'BD', position: { lat: 21.4272, lng: 91.9702 }, confidence: 'simulated' },
    { id: 'ix-ams', type: 'internet-exchange', name: 'Amsterdam IX (synthetic)', countryCode: 'NL', position: { lat: 52.3676, lng: 4.9041 }, confidence: 'simulated' }
  ],
  connections: [
    { id: 'link-dac-sin', type: 'backbone', source: 'pop-dac', target: 'pop-sin', status: 'active', confidence: 'simulated' },
    { id: 'link-sin-fra', type: 'backbone', source: 'pop-sin', target: 'pop-fra', status: 'active', confidence: 'simulated' },
    { id: 'link-dac-maa', type: 'terrestrial', source: 'pop-dac', target: 'dc-maa', status: 'planned', confidence: 'simulated' },
    { id: 'link-cable', type: 'submarine', source: 'landing-cxb', target: 'pop-sin', geometry: [
      { lat: 21.4272, lng: 91.9702 }, { lat: 17.5, lng: 94.0 }, { lat: 12.0, lng: 97.0 },
      { lat: 7.0, lng: 100.0 }, { lat: 1.3521, lng: 103.8198 }
    ], status: 'planned', confidence: 'simulated' },
    { id: 'link-fra-ams', type: 'peering', source: 'pop-fra', target: 'ix-ams', status: 'unknown', confidence: 'simulated' }
  ]
};
