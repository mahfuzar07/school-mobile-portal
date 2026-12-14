import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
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
			<View className="w-full flex-row rounded-2xl bg-primary/10 p-1.5 dark:bg-primary/5">
				{items.map((item) => {
					const active = item.value === value;
					return (
						<Pressable
							key={item.value}
							onPress={() => onChange(item.value)}
							accessibilityRole="tab"
							accessibilityState={{ selected: active }}
							accessibilityLabel={t(item.label)}
							className={`min-h-9 flex-1 items-center justify-center rounded-3xl px-2 ${active ? 'bg-white dark:bg-navy-dark' : 'bg-transparent'}`}
							style={
								active
									? { shadowColor: PORTAL_COLORS.navy, shadowOpacity: 0.08, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 1 }
									: undefined
							}
						>
							<Text numberOfLines={1} className={`text-xs font-semibold ${active ? 'text-primary' : 'text-navy-muted dark:text-slate-400'}`}>
								{t(item.label)}
							</Text>
						</Pressable>
					);
				})}
			</View>
		</ScrollView>
	);
}
