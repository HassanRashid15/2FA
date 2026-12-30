import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GlassyOtpCard } from '@/components/glassy-otp-card';

const BACKGROUND_URI =
  'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1600&q=80';

export default function OtpScreen() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {ready ? (
        <Image
          source={{ uri: BACKGROUND_URI }}
          style={styles.background}
          contentFit="cover"
        />
      ) : (
        <View style={[styles.background, styles.bgPlaceholder]} />
      )}
      <View style={styles.dim} />

      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <GlassyOtpCard />
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0B0D12',
  },
  background: {
    ...StyleSheet.absoluteFillObject,
  },
  bgPlaceholder: {
    backgroundColor: '#1A1C22',
  },
  dim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(8, 10, 16, 0.35)',
  },
  safe: {
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
});
