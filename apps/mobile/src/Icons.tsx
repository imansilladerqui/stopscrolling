import { Image } from 'react-native';
import cross from '../assets/icons/cross.png';
import heart from '../assets/icons/heart.png';
import logo from '../assets/icons/logo.png';

// Made by `pnpm --filter @stopscrolling/web icons`. White, so that they take any colour.
type Props = { size: number; color: string };

export const Heart = ({ size, color }: Props) => (
  <Image source={heart} style={{ width: size, height: size, tintColor: color }} />
);
export const Cross = ({ size, color }: Props) => (
  <Image source={cross} style={{ width: size, height: size, tintColor: color }} />
);
export const Logo = () => <Image source={logo} style={{ width: 32, height: 32 }} />;
