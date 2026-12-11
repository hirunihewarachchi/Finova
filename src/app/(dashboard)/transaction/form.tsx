import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Calendar,
  Camera,
  Eye,
  FileImage,
  Trash2,
} from "lucide-react-native";
import { ScreenHeader } from "@/components/common/ScreenHeader";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
} from "@/constants/theme";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import {
  createReceiptRecord,
  deleteReceiptAndFile,
  getReceiptById,
  replaceReceiptImage,
  uploadReceiptImage,
} from "@/service/receipt.service";
import {
  createTransaction,
  deleteTransaction,
  getTransactionById,
  updateTransaction,
} from "@/service/transaction.service";
import type { Receipt, TransactionType } from "@/types/finance";
import {
  formatCurrency,
  parseISODateString,
  toISODateString,
} from "@/utils/format";

export default function TransactionFormScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    id?: string;
    defaultType?: string;
  }>();
  const { user, userProfile } = useAuth();
  const { theme } = useTheme();
  const currency = userProfile?.currency || "LKR";

  const isEditing = Boolean(params.id);

  const [loadingInit, setLoadingInit] = useState(isEditing);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<TransactionType>(
    params.defaultType === "income" ? "income" : "expense"
  );
  const [category, setCategory] = useState(
    params.defaultType === "income" ? "Salary" : "Food"
  );
  const [dateStr, setDateStr] = useState(toISODateString(new Date()));
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [description, setDescription] = useState("");

  const [localReceiptUri, setLocalReceiptUri] = useState<string | null>(null);
  const [existingReceipt, setExistingReceipt] = useState<Receipt | null>(null);
  const [receiptModalVisible, setReceiptModalVisible] = useState(false);

  useEffect(() => {
    if (!params.id || !user) return;
    let active = true;

    (async () => {
      try {
        setLoadingInit(true);
        const tx = await getTransactionById(user.uid, params.id!);
        if (!tx || !active) {
          Alert.alert("Not Found", "Transaction could not be loaded.");
          router.back();
          return;
        }
        setTitle(tx.title);
        setAmount(String(tx.amount));
        setType(tx.type);
        setCategory(tx.category);
        setDateStr(toISODateString(tx.date));
        setPaymentMethod(tx.paymentMethod);
        setDescription(tx.description);

        if (tx.receiptId) {
          const rec = await getReceiptById(user.uid, tx.receiptId);
          if (active && rec) setExistingReceipt(rec);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to load";
        Alert.alert("Error", msg);
      } finally {
        if (active) setLoadingInit(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [params.id, user, router]);

  const categories =
    type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const nextCats =
      nextType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!nextCats.includes(category as never)) {
      setCategory(nextCats[0]);
    }
  };

  const pickReceiptImage = async (fromCamera: boolean) => {
    try {
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(
            "Permission Needed",
            "Camera permission is required to photograph a receipt."
          );
          return;
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(
            "Permission Needed",
            "Photo library permission is required to select a receipt."
          );
          return;
        }
      }

      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ["images"],
            quality: 0.75,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            quality: 0.75,
          });

      if (!result.canceled && result.assets[0]) {
        setLocalReceiptUri(result.assets[0].uri);
      }
    } catch (err: unknown) {
      Alert.alert(
        "Image Error",
        err instanceof Error ? err.message : "Could not select image."
      );
    }
  };

  const handleSave = async () => {
    if (!user) return;
    if (saving) return;

    const cleanTitle = title.trim();
    const numericAmount = Number(amount.replace(/,/g, ""));

    if (!cleanTitle) {
      Alert.alert("Validation", "Please enter a transaction title.");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      Alert.alert("Validation", "Please enter a valid amount greater than 0.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) {
      Alert.alert("Validation", "Please enter date in YYYY-MM-DD format.");
      return;
    }

    const parsedDate = parseISODateString(dateStr);

    try {
      setSaving(true);

      let receiptId = existingReceipt?.id ?? null;

      if (isEditing && params.id) {
        if (localReceiptUri && existingReceipt) {
          const replaced = await replaceReceiptImage(
            user.uid,
            existingReceipt.id,
            existingReceipt.storagePath,
            localReceiptUri
          );
          setExistingReceipt({
            ...existingReceipt,
            imageUrl: replaced.imageUrl,
            storagePath: replaced.storagePath,
          });
        } else if (localReceiptUri && !existingReceipt) {
          const uploaded = await uploadReceiptImage(user.uid, localReceiptUri);
          receiptId = await createReceiptRecord(user.uid, {
            transactionId: params.id,
            merchantName: cleanTitle,
            receiptNumber: "",
            receiptDate: parsedDate,
            subtotal: null,
            tax: null,
            total: numericAmount,
            currency,
            imageUrl: uploaded.imageUrl,
            storagePath: uploaded.storagePath,
            extractionMethod: "manual",
          });
        }

        await updateTransaction(user.uid, params.id, {
          title: cleanTitle,
          amount: numericAmount,
          type,
          category,
          date: parsedDate,
          paymentMethod,
          description,
          receiptId,
        });
        Alert.alert("Updated", "Transaction updated successfully.");
      } else {
        const txId = await createTransaction(user.uid, {
          title: cleanTitle,
          amount: numericAmount,
          type,
          category,
          date: parsedDate,
          paymentMethod,
          description,
          receiptId: null,
        });

        if (localReceiptUri) {
          const uploaded = await uploadReceiptImage(user.uid, localReceiptUri);
          const newReceiptId = await createReceiptRecord(user.uid, {
            transactionId: txId,
            merchantName: cleanTitle,
            receiptNumber: "",
            receiptDate: parsedDate,
            subtotal: null,
            tax: null,
            total: numericAmount,
            currency,
            imageUrl: uploaded.imageUrl,
            storagePath: uploaded.storagePath,
            extractionMethod: "manual",
          });
          await updateTransaction(user.uid, txId, { receiptId: newReceiptId });
        }

        Alert.alert("Saved", "Transaction added successfully.");
      }

      router.back();
    } catch (err: unknown) {
      Alert.alert(
        "Save Failed",
        err instanceof Error ? err.message : "Could not save transaction."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTransaction = () => {
    if (!user || !params.id) return;
    Alert.alert(
      "Delete Transaction",
      "Are you sure you want to permanently delete this transaction?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              setSaving(true);
              if (existingReceipt) {
                await deleteReceiptAndFile(
                  user.uid,
                  existingReceipt.id,
                  existingReceipt.storagePath,
                  null
                );
              }
              await deleteTransaction(user.uid, params.id!);
              router.back();
            } catch (err: unknown) {
              Alert.alert(
                "Error",
                err instanceof Error ? err.message : "Delete failed."
              );
            } finally {
              setSaving(false);
            }
          },
        },
      ]
    );
  };

  const handleDeleteReceiptOnly = () => {
    if (!user || !existingReceipt) return;
    Alert.alert("Delete Receipt", "Remove attached receipt from this transaction?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          try {
            setSaving(true);
            await deleteReceiptAndFile(
              user.uid,
              existingReceipt.id,
              existingReceipt.storagePath,
              params.id || null
            );
            setExistingReceipt(null);
            setLocalReceiptUri(null);
          } catch (err: unknown) {
            Alert.alert(
              "Error",
              err instanceof Error ? err.message : "Could not remove receipt."
            );
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  if (loadingInit) {
    return (
      <View
        style={[
          styles.centered,
          { backgroundColor: theme.background },
        ]}
      >
        <ActivityIndicator size="large" color={theme.secondary} />
      </View>
    );
  }

  const previewUri = localReceiptUri || existingReceipt?.imageUrl || null;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.background }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader
        title={isEditing ? "Edit Transaction" : "New Transaction"}
        showBack
        rightElement={
          isEditing ? (
            <Pressable
              onPress={handleDeleteTransaction}
              style={[
                styles.deleteBtn,
                { backgroundColor: theme.expenseBg },
              ]}
            >
              <Trash2 size={18} color={theme.expense} />
            </Pressable>
          ) : undefined
        }
      />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* Type Switch */}
        <View
          style={[
            styles.typeSwitch,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          {(["expense", "income"] as TransactionType[]).map((t) => {
            const active = type === t;
            const activeColor = t === "income" ? theme.income : theme.expense;
            return (
              <Pressable
                key={t}
                onPress={() => handleTypeChange(t)}
                style={[
                  styles.typeBtn,
                  active && { backgroundColor: activeColor },
                ]}
              >
                <Text
                  style={[
                    styles.typeBtnText,
                    { color: active ? "#FFFFFF" : theme.textSecondary },
                  ]}
                >
                  {t === "income" ? "Income" : "Expense"}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Title */}
        <Text style={[styles.label, { color: theme.textSecondary }]}>Title *</Text>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              color: theme.text,
            },
          ]}
          placeholder="e.g., Keells Groceries or Monthly Salary"
          placeholderTextColor={theme.textMuted}
          value={title}
          onChangeText={setTitle}
        />

        {/* Amount */}
        <Text style={[styles.label, { color: theme.textSecondary }]}>
          Amount ({currency}) *
        </Text>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              color: theme.text,
              fontSize: 18,
              fontWeight: "700",
            },
          ]}
          placeholder="0.00"
          placeholderTextColor={theme.textMuted}
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
        />

        {/* Category */}
        <Text style={[styles.label, { color: theme.textSecondary }]}>
          Category *
        </Text>
        <View style={styles.chipWrap}>
          {categories.map((cat) => {
            const active = category === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => setCategory(cat)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? theme.primary : theme.surface,
                    borderColor: active ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? "#FFFFFF" : theme.text },
                  ]}
                >
                  {cat}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Date */}
        <Text style={[styles.label, { color: theme.textSecondary }]}>
          Date (YYYY-MM-DD) *
        </Text>
        <View
          style={[
            styles.dateInputRow,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Calendar size={18} color={theme.textMuted} />
          <TextInput
            style={[styles.dateInput, { color: theme.text }]}
            placeholder="2026-12-11"
            placeholderTextColor={theme.textMuted}
            value={dateStr}
            onChangeText={setDateStr}
          />
          <Pressable
            onPress={() => setDateStr(toISODateString(new Date()))}
            style={[styles.todayBtn, { backgroundColor: theme.surfaceAlt }]}
          >
            <Text style={[styles.todayText, { color: theme.secondary }]}>
              Today
            </Text>
          </Pressable>
        </View>

        {/* Payment Method */}
        <Text style={[styles.label, { color: theme.textSecondary }]}>
          Payment Method
        </Text>
        <View style={styles.chipWrap}>
          {PAYMENT_METHODS.map((pm) => {
            const active = paymentMethod === pm;
            return (
              <Pressable
                key={pm}
                onPress={() => setPaymentMethod(pm)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? theme.secondary : theme.surface,
                    borderColor: active ? theme.secondary : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? "#FFFFFF" : theme.text },
                  ]}
                >
                  {pm}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Description */}
        <Text style={[styles.label, { color: theme.textSecondary }]}>
          Description (Optional)
        </Text>
        <TextInput
          style={[
            styles.input,
            styles.textArea,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              color: theme.text,
            },
          ]}
          placeholder="Notes or merchant details..."
          placeholderTextColor={theme.textMuted}
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={3}
        />

        {/* Receipt Attachment */}
        <Text style={[styles.label, { color: theme.textSecondary }]}>
          Receipt Attachment (Optional)
        </Text>
        <View
          style={[
            styles.receiptBox,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.receiptBtnRow}>
            <Pressable
              onPress={() => pickReceiptImage(true)}
              style={[styles.receiptAction, { backgroundColor: theme.surfaceAlt }]}
            >
              <Camera size={16} color={theme.primary} />
              <Text style={[styles.receiptActionText, { color: theme.text }]}>
                Camera
              </Text>
            </Pressable>
            <Pressable
              onPress={() => pickReceiptImage(false)}
              style={[styles.receiptAction, { backgroundColor: theme.surfaceAlt }]}
            >
              <FileImage size={16} color={theme.secondary} />
              <Text style={[styles.receiptActionText, { color: theme.text }]}>
                Gallery
              </Text>
            </Pressable>
          </View>

          {previewUri ? (
            <View style={styles.receiptPreviewWrap}>
              <Image
                source={{ uri: previewUri }}
                style={styles.receiptThumb}
                resizeMode="cover"
              />
              <View style={styles.receiptMetaCol}>
                <Text style={[styles.receiptMetaTitle, { color: theme.text }]}>
                  {existingReceipt?.merchantName || "Attached Receipt"}
                </Text>
                {existingReceipt ? (
                  <Text
                    style={[
                      styles.receiptMetaSub,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Method: {existingReceipt.extractionMethod.toUpperCase()} •{" "}
                    {formatCurrency(
                      existingReceipt.total,
                      existingReceipt.currency
                    )}
                  </Text>
                ) : null}
                <View style={styles.receiptMiniBtns}>
                  <Pressable
                    onPress={() => setReceiptModalVisible(true)}
                    style={[
                      styles.miniBtn,
                      { backgroundColor: theme.infoBg },
                    ]}
                  >
                    <Eye size={14} color={theme.info} />
                    <Text style={[styles.miniBtnText, { color: theme.info }]}>
                      View
                    </Text>
                  </Pressable>
                  {existingReceipt ? (
                    <Pressable
                      onPress={handleDeleteReceiptOnly}
                      style={[
                        styles.miniBtn,
                        { backgroundColor: theme.expenseBg },
                      ]}
                    >
                      <Trash2 size={14} color={theme.expense} />
                      <Text
                        style={[styles.miniBtnText, { color: theme.expense }]}
                      >
                        Remove
                      </Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={() => setLocalReceiptUri(null)}
                      style={[
                        styles.miniBtn,
                        { backgroundColor: theme.expenseBg },
                      ]}
                    >
                      <Trash2 size={14} color={theme.expense} />
                      <Text
                        style={[styles.miniBtnText, { color: theme.expense }]}
                      >
                        Clear
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
            </View>
          ) : existingReceipt ? (
            <View style={styles.receiptMetaCol}>
              <Text style={[styles.receiptMetaTitle, { color: theme.text }]}>
                Digital Receipt Linked ({existingReceipt.extractionMethod.toUpperCase()})
              </Text>
              <Text
                style={[styles.receiptMetaSub, { color: theme.textSecondary }]}
              >
                Merchant: {existingReceipt.merchantName} • Ref:{" "}
                {existingReceipt.receiptNumber || "N/A"}
              </Text>
              <Pressable
                onPress={handleDeleteReceiptOnly}
                style={[
                  styles.miniBtn,
                  { backgroundColor: theme.expenseBg, alignSelf: "flex-start", marginTop: 6 },
                ]}
              >
                <Trash2 size={14} color={theme.expense} />
                <Text style={[styles.miniBtnText, { color: theme.expense }]}>
                  Unlink Receipt
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        <Pressable
          onPress={handleSave}
          disabled={saving}
          style={[
            styles.saveBtn,
            { backgroundColor: theme.primary, opacity: saving ? 0.7 : 1 },
          ]}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.saveBtnText}>
              {isEditing ? "Update Transaction" : "Save Transaction"}
            </Text>
          )}
        </Pressable>
      </ScrollView>

      {/* Fullscreen Receipt Viewer Modal */}
      <Modal
        visible={receiptModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setReceiptModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface }]}>
            {previewUri ? (
              <Image
                source={{ uri: previewUri }}
                style={styles.fullImage}
                resizeMode="contain"
              />
            ) : null}
            {existingReceipt ? (
              <View style={styles.modalInfo}>
                <Text style={[styles.modalTitle, { color: theme.text }]}>
                  {existingReceipt.merchantName}
                </Text>
                <Text style={{ color: theme.textSecondary, fontSize: 13 }}>
                  Receipt #: {existingReceipt.receiptNumber || "N/A"} • Total:{" "}
                  {formatCurrency(
                    existingReceipt.total,
                    existingReceipt.currency
                  )}
                </Text>
              </View>
            ) : null}
            <Pressable
              onPress={() => setReceiptModalVisible(false)}
              style={[styles.closeModalBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={styles.closeModalText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  deleteBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  typeSwitch: {
    flexDirection: "row",
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    marginBottom: 16,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: "center",
  },
  typeBtnText: {
    fontSize: 14,
    fontWeight: "700",
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 15,
  },
  textArea: {
    height: 88,
    paddingTop: 12,
    textAlignVertical: "top",
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "600",
  },
  dateInputRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    gap: 8,
  },
  dateInput: {
    flex: 1,
    fontSize: 15,
  },
  todayBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  todayText: {
    fontSize: 12,
    fontWeight: "700",
  },
  receiptBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },
  receiptBtnRow: {
    flexDirection: "row",
    gap: 10,
  },
  receiptAction: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 11,
    borderRadius: 10,
  },
  receiptActionText: {
    fontSize: 13,
    fontWeight: "700",
  },
  receiptPreviewWrap: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
  },
  receiptThumb: {
    width: 68,
    height: 68,
    borderRadius: 10,
  },
  receiptMetaCol: {
    flex: 1,
    gap: 4,
  },
  receiptMetaTitle: {
    fontSize: 13,
    fontWeight: "700",
  },
  receiptMetaSub: {
    fontSize: 12,
  },
  receiptMiniBtns: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
  },
  miniBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  miniBtnText: {
    fontSize: 12,
    fontWeight: "700",
  },
  saveBtn: {
    height: 52,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 24,
  },
  saveBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  fullImage: {
    width: "100%",
    height: 360,
    borderRadius: 12,
  },
  modalInfo: {
    gap: 4,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  closeModalBtn: {
    height: 46,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  closeModalText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
});
