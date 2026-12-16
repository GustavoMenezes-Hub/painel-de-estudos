import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Keyboard, Modal, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatarVencimento } from '../services/entregas.js';
import { useColors } from '../styles/theme.js';
import { dataDoCalendario, dataParaCalendario } from '../utils/datasCivis.js';
import { Button, Heading } from './ui.jsx';

const opcoesCalendario = {
  mode: 'date',
  timeZoneName: 'UTC',
  minimumDate: new Date('0001-01-01T00:00:00.000Z'),
  maximumDate: new Date('9999-12-31T23:59:59.999Z'),
};

export function VencimentoField({ value, onChange, onError, disabled }) {
  const colors = useColors();
  const [rascunho, setRascunho] = useState(null);

  function abrirCalendario() {
    Keyboard.dismiss();
    const inicial = dataParaCalendario(value);
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        ...opcoesCalendario,
        display: 'calendar',
        value: inicial,
        positiveButton: { label: 'Confirmar' },
        negativeButton: { label: 'Cancelar' },
        onValueChange: (_, data) => onChange(dataDoCalendario(data)),
        onError,
      });
      return;
    }
    setRascunho(inicial);
  }

  function fecharCalendario() {
    setRascunho(null);
  }

  function confirmar() {
    onChange(dataDoCalendario(rascunho));
    fecharCalendario();
  }

  return (
    <>
      <Button title={value ? `Vencimento: ${formatarVencimento(value)}` : 'Selecionar vencimento'}
        variant="secondary" disabled={disabled} onPress={abrirCalendario} />
      {rascunho && (
        <Modal presentationStyle="pageSheet" animationType="slide" onRequestClose={fecharCalendario}>
          <SafeAreaView style={[styles.modal, { backgroundColor: colors.background }]}>
            <ScrollView contentContainerStyle={styles.content}>
              <View style={styles.controls}>
                <Heading section>Data de vencimento</Heading>
              </View>
              <DateTimePicker {...opcoesCalendario} display="inline" value={rascunho}
                themeVariant={colors.dark ? 'dark' : 'light'} accentColor={colors.primary}
                onValueChange={(_, data) => setRascunho(data)} />
              <View style={styles.controls}>
                <Button title="Confirmar data" onPress={confirmar} />
                <Button title="Cancelar" variant="secondary" onPress={fecharCalendario} />
              </View>
            </ScrollView>
          </SafeAreaView>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1 },
  content: { width: '100%', maxWidth: 440, alignSelf: 'center', paddingVertical: 20, gap: 16 },
  controls: { paddingHorizontal: 20, gap: 12 },
});
