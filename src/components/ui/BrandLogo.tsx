import React from 'react';
import { useTranslation } from 'react-i18next';
import { Image, type ImageStyle, type StyleProp } from 'react-native';
import { useThemeStore } from '@/stores/useThemeStore';

const LIGHT_LOGO = require('../../../assets/images/brand-logo-light.png');
const DARK_LOGO = require('../../../assets/images/brand-logo-dark.png');

interface BrandLogoProps {
  size?: number;
  variant?: 'auto' | 'light' | 'dark';
  accessibilityLabel?: string;
  style?: StyleProp<ImageStyle>;
}

export function BrandLogo({
  size = 64,
  variant = 'auto',
  accessibilityLabel,
  style,
}: BrandLogoProps) {
  const { t } = useTranslation();
  const isDark = useThemeStore((s) => s.isDark);
  const useDarkLogo = variant === 'dark' || (variant === 'auto' && isDark);

  return (
    <Image
      source={useDarkLogo ? DARK_LOGO : LIGHT_LOGO}
      style={[{ width: size, height: size }, style]}
      resizeMode="contain"
      accessibilityLabel={accessibilityLabel ?? t('Projuktik School')}
    />
  );
}
