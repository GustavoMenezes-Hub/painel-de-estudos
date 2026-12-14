import { Image, StyleSheet, View } from 'react-native';
import { brand } from '../styles/theme.js';

export function BrandPanel() {
  return (
    <View style={styles.panel}>
      <Image source={require('../../assets/logo-painel.png')} resizeMode="contain"
        accessible accessibilityLabel="Painel de Estudos" style={styles.logo} />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: brand.navy, borderRadius: 20,
    padding: 24, alignItems: 'center', justifyContent: 'center',
  },
  logo: { width: '100%', maxWidth: 230, height: 58 },
});