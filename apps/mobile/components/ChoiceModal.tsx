import { FlatList, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "@/src/theme";

export type ChoiceOption = { label: string; value: string };

export function ChoiceModal({
  visible,
  title,
  options,
  onChoose,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: ChoiceOption[];
  onChoose: (option: ChoiceOption) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.panel}>
          <Text style={styles.title}>{title}</Text>
          <FlatList
            data={options}
            keyExtractor={(option) => option.value}
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={item.label}
                onPress={() => onChoose(item)}
                style={styles.option}
              >
                <Text style={styles.optionText}>{item.label}</Text>
              </Pressable>
            )}
          />
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.close}>
            <Text style={styles.closeText}>Close</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "#00000080" },
  panel: { maxHeight: "80%", backgroundColor: colors.white, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 18 },
  title: { color: colors.navy, fontSize: 20, fontWeight: "800", marginBottom: 8 },
  option: { minHeight: 52, justifyContent: "center", borderBottomWidth: 1, borderBottomColor: colors.line },
  optionText: { color: colors.navy, fontSize: 16 },
  close: { minHeight: 48, justifyContent: "center", alignItems: "center", marginTop: 6 },
  closeText: { color: colors.red, fontWeight: "800" },
});
