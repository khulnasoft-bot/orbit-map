export interface GlobeTheme {
  readonly name: string;
  readonly background: string;
  readonly ocean: string;
  readonly land: string;
  readonly grid: string;
  readonly atmosphere: string;
  readonly point: string;
  readonly arc: string;
  readonly text: string;
}

export const darkTheme: GlobeTheme = {
  name: 'dark',
  background: '#030712',
  ocean: '#071a2b',
  land: '#173447',
  grid: '#31536a',
  atmosphere: '#155e9a',
  point: '#69e1ff',
  arc: '#30b9e8',
  text: '#e5f2ff',
};

export const lightTheme: GlobeTheme = {
  name: 'light',
  background: '#eaf2f8',
  ocean: '#b8d4e6',
  land: '#8faeaa',
  grid: '#7598a8',
  atmosphere: '#6ba9d1',
  point: '#075985',
  arc: '#0e7490',
  text: '#102a43',
};
