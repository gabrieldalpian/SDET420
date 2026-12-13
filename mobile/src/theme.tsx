/**
 * Look: highway guide signs. Trips are green panels with a white inset line, sights use the brown
 * of tourist signs, warnings use the yellow of hazard signs. Type: Overpass (Highway Gothic).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

const light = {
  dark: false,
  bg: '#F4F6F3', surface: '#FFFFFF', sunken: '#E9EDE8', line: '#D5DCD5',
  ink: '#15211C', muted: '#566660', faint: '#7D8B85',
  green: '#00604A', onGreen: '#FFFFFF', greenSoft: '#DCEBE3', greenText: '#00604A',
  brown: '#74451F', brownSoft: '#F0E4D8', brownText: '#74451F',
  yellow: '#FFCB05', onYellow: '#15211C', yellowSoft: '#FFF3C4', yellowText: '#6B5000',
  red: '#B3261E', onRed: '#FFFFFF', redSoft: '#FBE3E0', redText: '#A0211A',
};
export type Colors = { [K in keyof typeof light]: (typeof light)[K] extends boolean ? boolean : string };
const dark: Colors = {
  dark: true,
  bg: '#0D1512', surface: '#17211D', sunken: '#222E29', line: '#2F3D37',
  ink: '#EDF3EF', muted: '#A3B3AB', faint: '#7F9088',
  green: '#007A5E', onGreen: '#FFFFFF', greenSoft: '#15382D', greenText: '#7FD6B8',
  brown: '#8A5527', brownSoft: '#3A2A1C', brownText: '#E5B88E',
  yellow: '#FFCB05', onYellow: '#15211C', yellowSoft: '#3B3210', yellowText: '#FFDD66',
  red: '#D6453B', onRed: '#FFFFFF', redSoft: '#42201D', redText: '#FFA9A1',
};

export const font = {
  regular: 'Overpass_400Regular', medium: 'Overpass_600SemiBold', bold: 'Overpass_700Bold', heavy: 'Overpass_800ExtraBold',
};
export const radius = { small: 8, medium: 12, large: 16 };

export type Appearance = 'system' | 'light' | 'dark';
const KEY = 'tripsmart.appearance';
const ThemeContext = createContext<{ c: Colors; appearance: Appearance; setAppearance: (a: Appearance) => void }>({
  c: light, appearance: 'system', setAppearance: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [appearance, setState] = useState<Appearance>('system');
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => { if (v === 'light' || v === 'dark') setState(v); }).catch(() => {});
  }, []);
  const value = useMemo(() => ({
    c: (appearance === 'system' ? system === 'dark' : appearance === 'dark') ? dark : light,
    appearance,
    setAppearance: (a: Appearance) => { setState(a); AsyncStorage.setItem(KEY, a).catch(() => {}); },
  }), [appearance, system]);
  return <ThemeContext value={value}>{children}</ThemeContext>;
}
export const useTheme = () => use(ThemeContext);

type Styles = Record<string, ViewStyle | TextStyle | ImageStyle>;
/** const useStyles = makeStyles((c) => ({ box: { backgroundColor: c.surface } })) */
export function makeStyles<T extends Styles>(build: (c: Colors) => T & Styles) {
  const cache = new Map<Colors, T>();
  return (): T => {
    const { c } = useTheme();
    if (!cache.has(c)) cache.set(c, StyleSheet.create(build(c)) as T);
    return cache.get(c)!;
  };
}
