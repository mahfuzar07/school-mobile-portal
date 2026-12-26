import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Svg, { Circle } from 'react-native-svg';
import { PORTAL_COLORS } from '@/theme/tokens';

interface ProgressRingProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  trackColor?: string;
  fillColor?: string;
  label?: string;
  sublabel?: string;
  labelClassName?: string;
  sublabelClassName?: string;
}

function ProgressRingComponent({
  percent,
  size = 78,
  strokeWidth = 7,
  trackColor = 'rgba(255,255,255,0.16)',
  fillColor = PORTAL_COLORS.primary,
  label,
  sublabel,
  labelClassName = 'text-base font-bold text-white',
  sublabelClassName = 'text-[9px] font-semibold uppercase tracking-wider text-slate-300',
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);
  const center = size / 2;

  return (
    <View
      style={{ width: size, height: size }}
      className="items-center justify-center"
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
    >
      <Svg width={size} height={size}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {clamped > 0 ? (
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={fillColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${center} ${center})`}
          />
        ) : null}
      </Svg>
      <View className="absolute inset-0 items-center justify-center">
        <Text style={{ fontVariant: ['tabular-nums'] }} className={labelClassName}>
          {label ?? `${Math.round(clamped)}%`}
        </Text>
        {sublabel ? <Text className={sublabelClassName}>{sublabel}</Text> : null}
      </View>
    </View>
  );
}

export const ProgressRing = React.memo(ProgressRingComponent);
