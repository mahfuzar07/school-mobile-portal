import React from 'react';
import { Platform, View, type ViewProps } from 'react-native';

export type GradientCardVariant = 'heroNavy' | 'spotlightNavy';

interface GradientCardProps extends ViewProps {
  variant?: GradientCardVariant;
  className?: string;
}

const HERO_THEMES: Record<
  GradientCardVariant,
  {
    baseBg: string;
    border: string;
    glowTopRight: string;
    glowBottomLeft: string;
  }
> = {
  heroNavy: {
    baseBg: '#12213d',
    border: 'rgba(255, 255, 255, 0.08)',
    glowTopRight: 'rgba(254, 143, 40, 0.16)',
    glowBottomLeft: 'rgba(99, 102, 241, 0.15)',
  },
  spotlightNavy: {
    baseBg: '#142442',
    border: 'rgba(255, 255, 255, 0.08)',
    glowTopRight: 'rgba(255, 172, 83, 0.15)',
    glowBottomLeft: 'rgba(59, 130, 246, 0.14)',
  },
};

/**
 * Bulletproof cross-platform deep-navy hero surface.
 * Uses pure native View layers (zero SVG percentage sizing bugs on Android OEMs
 * and zero transparent-container elevation shadow bleed).
 */
function GradientCardComponent({
  variant = 'heroNavy',
  className = '',
  style,
  children,
  ...props
}: GradientCardProps) {
  const theme = HERO_THEMES[variant];

  return (
    <View
      className={`relative overflow-hidden rounded-[24px] ${className}`}
      style={[
        {
          backgroundColor: theme.baseBg,
          borderWidth: 1,
          borderColor: theme.border,
          ...Platform.select({
            ios: {
              shadowColor: '#0f172a',
              shadowOpacity: 0.18,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 8 },
            },
            android: {
              elevation: 0,
            },
          }),
        },
        style,
      ]}
      {...props}
    >
      {/* Subtle ambient glows sized with fixed dp so every Android OEM renders identically */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: -70,
          right: -60,
          width: 190,
          height: 190,
          borderRadius: 95,
          backgroundColor: theme.glowTopRight,
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          bottom: -80,
          left: -55,
          width: 170,
          height: 170,
          borderRadius: 85,
          backgroundColor: theme.glowBottomLeft,
        }}
      />
      {children}
    </View>
  );
}

export const GradientCard = React.memo(GradientCardComponent);
