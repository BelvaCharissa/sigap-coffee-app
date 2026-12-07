// Pengganti Alert.alert: tampilannya ikut tema, dan jalan juga di web.
import React, { useEffect, useState } from 'react';
import { Modal, View, Text, StyleSheet } from 'react-native';
import colors from '../theme/colors';
import { space, radius, font } from '../theme/layout';
import { Button } from './ui';

let listener = null;

export const dialog = {
  show(title, message, buttons) {
    listener?.({ title, message, buttons: buttons?.length ? buttons : [{ text: 'Oke' }] });
  },
};

export function DialogHost() {
  const [state, setState] = useState(null);

  useEffect(() => {
    listener = setState;
    return () => { listener = null; };
  }, []);

  if (!state) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => setState(null)}>
      <View style={styles.overlay}>
        <View style={styles.box}>
          <Text style={styles.title}>{state.title}</Text>
          {state.message ? <Text style={styles.message}>{state.message}</Text> : null}
          <View style={styles.actions}>
            {state.buttons.map((b) => (
              <Button
                key={b.text}
                title={b.text}
                variant={b.style === 'cancel' ? 'outline' : b.style === 'destructive' ? 'danger' : 'solid'}
                style={{ flex: 1 }}
                onPress={() => {
                  setState(null);
                  b.onPress?.();
                }}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15, 40, 28, 0.45)', justifyContent: 'center', padding: space.xl },
  box: {
    width: '100%', maxWidth: 360, alignSelf: 'center', backgroundColor: colors.background,
    borderRadius: radius.lg, padding: space.xl, gap: space.md,
  },
  title: { ...font.heading, fontSize: 17, textAlign: 'center' },
  message: { ...font.body, textAlign: 'center' },
  actions: { flexDirection: 'row', gap: space.md, marginTop: space.sm },
});
