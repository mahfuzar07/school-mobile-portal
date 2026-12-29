import React from 'react';
import { Pressable, Text, View } from 'react-native';
import * as Updates from 'expo-updates';
import i18n from '@/i18n';

interface AppErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || i18n.t('Unexpected application error.'),
    };
  }

  componentDidCatch(error: Error): void {
    console.warn('[AppErrorBoundary]', error?.message ?? error);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '' });
    void Updates.reloadAsync().catch(() => undefined);
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 24,
          backgroundColor: '#ffffff',
        }}
      >
        <Text
          style={{
            fontSize: 18,
            fontWeight: '700',
            color: '#1b2a4a',
            textAlign: 'center',
          }}
        >
          {i18n.t('Something went wrong')}
        </Text>
        <Text
          style={{
            marginTop: 8,
            fontSize: 13,
            lineHeight: 19,
            color: '#64748b',
            textAlign: 'center',
          }}
        >
          {this.state.message}
        </Text>
        <Pressable
          onPress={this.handleReload}
          style={{
            marginTop: 20,
            borderRadius: 12,
            backgroundColor: '#fe8f28',
            paddingHorizontal: 24,
            paddingVertical: 12,
          }}
        >
          <Text style={{ fontSize: 14, fontWeight: '700', color: '#ffffff' }}>
            {i18n.t('Reload App')}
          </Text>
        </Pressable>
      </View>
    );
  }
}
