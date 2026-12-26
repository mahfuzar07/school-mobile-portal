import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { Text } from '@/components/ui/AppText';
import { buildQrMatrix } from '@/lib/advanced-helpers';

interface VerificationQrCardProps {
  value: string;
  label?: string;
  size?: number;
}

export function VerificationQrCard({
  value,
  label,
  size = 112,
}: VerificationQrCardProps) {
  const matrix = useMemo(() => buildQrMatrix(value, 15), [value]);
  const cell = size / matrix.length;

  return (
    <View className="items-center gap-2 rounded-2xl border border-canvas-border bg-white p-3">
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Rect x={0} y={0} width={size} height={size} fill="#ffffff" />
        {matrix.map((row, r) =>
          row.map((filled, c) =>
            filled ? (
              <Rect
                key={`${r}-${c}`}
                x={c * cell}
                y={r * cell}
                width={cell}
                height={cell}
                fill="#0f172a"
              />
            ) : null,
          ),
        )}
      </Svg>
      {label ? (
        <Text
          selectable
          className="text-center text-[10.5px] font-bold tracking-wider text-slate-700"
        >
          {label}
        </Text>
      ) : null}
    </View>
  );
}
