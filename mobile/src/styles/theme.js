import { useThemePreference } from '../contexts/ThemeContext.jsx';

export const brand = { blue: '#0758b5', navy: '#052d88', yellow: '#ffea00' };

const light = {
  dark: false, background: '#f5f8fc', surface: '#ffffff', input: '#ffffff',
  text: '#102c55', muted: '#49637c', border: '#b4c7db',
  primary: brand.blue, onPrimary: '#ffffff', tint: '#e5edf6',
  danger: '#9c3047', dangerSurface: '#fff0f3', success: '#17654b', successSurface: '#e2f4ea',
};

const dark = {
  dark: true, background: '#101b2a', surface: '#192b40', input: '#102135',
  text: '#f1f6ff', muted: '#c2d3e8', border: '#536b86',
  primary: '#a6d3ff', onPrimary: '#0e2946', tint: '#1b3c61',
  danger: '#ffb7c1', dangerSurface: '#532738', success: '#d1ffe9', successSurface: '#164c3a',
};

export function useColors() {
  return useThemePreference().scheme === 'dark' ? dark : light;
}
