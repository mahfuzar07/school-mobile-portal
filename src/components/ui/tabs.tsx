import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useTranslation } from 'react-i18next';
import { PORTAL_COLORS } from '@/theme/tokens';

export interface TabOption<T extends string> {
  value: T;
  label: string;
}

interface TabsProps<T extends string> {
  items: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  accessibilityLabel = 'Sections',
}: TabsProps<T>) {
  const { t } = useTranslation();

  return (
		<ScrollView
			horizontal
			showsHorizontalScrollIndicator={false}
			className="max-h-12 w-full"
			contentContainerStyle={{ minWidth: '100%', alignItems: 'center' }}
			accessibilityLabel={t(accessibilityLabel)}
		>
			<View className="w-full flex-row rounded-2xl border border-canvas-border/70 bg-muted p-1 dark:border-white/10 dark:bg-navy-card">
				{items.map((item) => {
					const active = item.value === value;
					return (
						<Pressable
							key={item.value}
							onPress={() => onChange(item.value)}
							accessibilityRole="tab"
							accessibilityState={{ selected: active }}
							accessibilityLabel={t(item.label)}
							className={`min-h-10 flex-1 items-center justify-center rounded-xl px-2 ${active ? 'bg-white dark:bg-navy-dark' : 'bg-transparent'}`}
							style={
								active
									? { shadowColor: PORTAL_COLORS.navy, shadowOpacity: 0.09, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 }
									: undefined
							}
						>
							<Text numberOfLines={1} className={`text-xs ${active ? 'font-bold text-primary' : 'font-semibold text-navy-muted dark:text-slate-400'}`}>
								{t(item.label)}
							</Text>
						</Pressable>
					);
				})}
			</View>
		</ScrollView>
	);
}
