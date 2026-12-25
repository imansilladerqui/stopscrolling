import Svg, { Path, Rect } from 'react-native-svg';
import { C } from './theme';

type Props = { size: number; color: string };

export const Heart = ({ size, color }: Props) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      fill={color}
      d="M12 21C5 15 2 11.5 2 7.5 2 4.5 4.3 2.5 7 2.5c2 0 3.9 1.1 5 3 1.1-1.9 3-3 5-3 2.7 0 5 2 5 5 0 4-3 7.5-10 13.5z"
    />
  </Svg>
);
export const Cross = ({ size, color }: Props) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      stroke={color}
      strokeWidth={3}
      strokeLinecap="round"
      d="M5 5l14 14M19 5L5 19"
      fill="none"
    />
  </Svg>
);
export const Logo = () => (
  <Svg width={32} height={32} viewBox="0 0 64 64">
    <Rect width={64} height={64} rx={10} fill={C.sign} />
    <Path d="M0 14.5h64M0 49.5h64" stroke={C.ink} strokeWidth={3} opacity={0.35} />
    <Path d="M23 18v28l24-14z" fill={C.ink} />
  </Svg>
);
