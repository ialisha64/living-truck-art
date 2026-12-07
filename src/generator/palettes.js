/**
 * Colour palettes inspired by Pakistani truck painting.
 * Every palette fills the same eight roles, which the generator assigns to
 * petals, insets, beads, vines, jewels and glow.
 */
export const COLOR_ROLES = [
  { id: 'primary', label: 'Primary' },
  { id: 'secondary', label: 'Secondary' },
  { id: 'accent', label: 'Accent' },
  { id: 'highlight', label: 'Highlight' },
  { id: 'leaf', label: 'Leaf' },
  { id: 'jewel', label: 'Jewel' },
  { id: 'gold', label: 'Gold' },
  { id: 'glow', label: 'Glow' },
]

export const PALETTES = [
  {
    id: 'traditional',
    name: 'Traditional Pakistan',
    colors: { primary: '#ff2e88', secondary: '#ff8a1f', accent: '#18d6c8', highlight: '#ffd31a', leaf: '#1fd17a', jewel: '#2f5bff', gold: '#ffc94a', glow: '#ff3d8b' },
  },
  {
    id: 'peacock',
    name: 'Peacock Jewel',
    colors: { primary: '#0fb5a6', secondary: '#2f5bff', accent: '#18d6c8', highlight: '#c6f04a', leaf: '#0e9f6e', jewel: '#7a3cff', gold: '#ffd31a', glow: '#18d6c8' },
  },
  {
    id: 'royalGold',
    name: 'Royal Gold',
    colors: { primary: '#e8b923', secondary: '#b3122e', accent: '#ffe58a', highlight: '#fff3c4', leaf: '#1b7f5a', jewel: '#1a2f9e', gold: '#ffd56a', glow: '#ffbf3a' },
  },
  {
    id: 'gulabi',
    name: 'Gulabi',
    colors: { primary: '#ff2e88', secondary: '#ff6fb5', accent: '#ffc2dd', highlight: '#ffd31a', leaf: '#1fd17a', jewel: '#c2185b', gold: '#ffcf6e', glow: '#ff5aa5' },
  },
  {
    id: 'emerald',
    name: 'Emerald Garden',
    colors: { primary: '#1fd17a', secondary: '#0e8f52', accent: '#b8f26b', highlight: '#ffd31a', leaf: '#0b6e3f', jewel: '#18d6c8', gold: '#f2c94c', glow: '#3dff9a' },
  },
  {
    id: 'neon',
    name: 'Neon Heritage',
    colors: { primary: '#ff1fbf', secondary: '#00f0ff', accent: '#b6ff00', highlight: '#ffe600', leaf: '#00ff88', jewel: '#7b2bff', gold: '#ffd000', glow: '#00e5ff' },
  },
  {
    id: 'sunsetDhol',
    name: 'Sunset Dhol',
    colors: { primary: '#ff5a1f', secondary: '#e8173a', accent: '#ffb21f', highlight: '#ffe08a', leaf: '#1fd17a', jewel: '#8a2be2', gold: '#ffc24a', glow: '#ff6a3d' },
  },
  {
    id: 'qawwaliNight',
    name: 'Qawwali Night',
    colors: { primary: '#2f5bff', secondary: '#18d6c8', accent: '#ff2e88', highlight: '#ffd31a', leaf: '#1fd17a', jewel: '#1a2f9e', gold: '#e9c46a', glow: '#4f7bff' },
  },
]

export const PALETTE_BY_ID = Object.fromEntries(PALETTES.map((p) => [p.id, p]))
