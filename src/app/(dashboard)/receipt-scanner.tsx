import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ExternalLink,
  FileImage,
  QrCode,
  Sparkles,
} from "lucide-react-native";
import { ScreenHeader } from "@/components/common/ScreenHeader";
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from "@/constants/theme";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { extractReceiptWithAI } from "@/service/ai.service";
import {
  createReceiptRecord,
  findDuplicateReceipt,
  parseReceiptQR,
  uploadReceiptImage,
  type QRParseResult,
} from "@/service/receipt.service";
import { createTransaction, updateTransaction } from "@/service/transaction.service";
import type { ExtractedReceiptData } from "@/types/finance";
import { parseISODateString, toISODateString } from "@/utils/format";

type ScannerMode = "qr" | "ai";

export default function ReceiptScannerScreen() {
  const router = useRouter();
  const { user, userProfile } = useAuth();
  const { theme } = useTheme();
  const defaultCurrency = userProfile?.currency || "LKR";

  const [permission, requestPermission] = useCameraPermissions();
  const [mode, setMode] = useState<ScannerMode>("qr");

  // QR state
  const [qrScanningActive, setQrScanningActive] = useState(true);
  const [qrResult, setQrResult] = useState<QRParseResult | null>(null);

  // AI Image state
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);

  // Shared Review & Confirm state (never silently saved!)
  const [reviewData, setReviewData] = useState<ExtractedReceiptData | null>(
    null
  );
  const [category, setCategory] = useState("Food");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [saving, setSaving] = useState(false);

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (!qrScanningActive) return;
    setQrScanningActive(false);

    const parsed = parseReceiptQR(data);
    setQrResult(parsed);

    if (parsed.kind === "receipt" && parsed.extracted) {
      setReviewData(parsed.extracted);
      setCategory(parsed.extracted.suggestedCategory || "Other expenses");
    }
  };

  const resetQR = () => {
    setQrResult(null);
    setReviewData(null);
    setQrScanningActive(true);
  };

  const pickImageForAI = async (fromCamera: boolean) => {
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
            "Media library permission is required to select a receipt image."
          );
          return;
        }
      }

      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ["images"],
            quality: 0.75,
            base64: true,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            quality: 0.75,
            base64: true,
          });

      if (!result.canceled && result.assets[0]) {
        setImageUri(result.assets[0].uri);
        setImageBase64(result.assets[0].base64 || null);
        setReviewData(null);
      }
    } catch (err: unknown) {
      Alert.alert(
        "Image Error",
        err instanceof Error ? err.message : "Could not capture image."
      );
    }
  };

  const handleExtractWithAI = async () => {
    if (!imageBase64) {
      Alert.alert("No Image", "Please capture or select a receipt image first.");
      return;
    }

    if (!userProfile?.aiConsent) {
      Alert.alert(
        "AI Consent Required",
        "Please enable AI Data Processing Consent in your Profile & Privacy settings before sending receipt images to Gemini AI.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Go to Profile",
            onPress: () => router.push("/(dashboard)/profile"),
          },
        ]
      );
      return;
    }

    try {
      setExtracting(true);
      const extracted = await extractReceiptWithAI(imageBase64, "image/jpeg");
      setReviewData(extracted);
      setCategory(extracted.suggestedCategory || "Other expenses");
    } catch (err: unknown) {
      Alert.alert(
        "Extraction Failed",
        err instanceof Error
          ? err.message
          : "AI could not read this receipt. You can enter details manually."
      );
    } finally {
      setExtracting(false);
    }
  };

  const startManualReviewFromRaw = () => {
    setReviewData({
      merchantName: "",
      receiptNumber: "",
      receiptDate: toISODateString(new Date()),
      items: [],
      subtotal: null,
      tax: null,
      total: 0,
      currency: defaultCurrency,
      suggestedCategory: "Other expenses",
      extractionMethod: mode,
      rawContent: qrResult?.rawContent,
    });
  };

  const commitReceiptAndTransaction = async () => {
    if (!user || !reviewData) return;

    try {
      setSaving(true);
      const parsedDate = parseISODateString(reviewData.receiptDate);

      let uploaded: { imageUrl: string; storagePath: string } | null = null;
      if (imageUri && mode === "ai") {
        uploaded = await uploadReceiptImage(user.uid, imageUri);
      }

      const itemsSummary =
        reviewData.items.length > 0
          ? `Items: ${reviewData.items.map((i) => i.name).join(", ")}`
          : "";

      const txId = await createTransaction(user.uid, {
        title: reviewData.merchantName.trim(),
        amount: reviewData.total,
        type: "expense",
        category,
        date: parsedDate,
        paymentMethod,
        description: [
          reviewData.receiptNumber
            ? `Receipt #${reviewData.receiptNumber}`
            : "",
          itemsSummary,
        ]
          .filter(Boolean)
          .join(" • "),
        receiptId: null,
      });

      const receiptId = await createReceiptRecord(user.uid, {
        transactionId: txId,
        merchantName: reviewData.merchantName.trim(),
        receiptNumber: reviewData.receiptNumber.trim(),
        receiptDate: parsedDate,
        subtotal: reviewData.subtotal,
        tax: reviewData.tax,
        total: reviewData.total,
        currency: reviewData.currency || defaultCurrency,
        imageUrl: uploaded?.imageUrl ?? null,
        storagePath: uploaded?.storagePath ?? null,
        extractionMethod: reviewData.extractionMethod,
        rawContent: reviewData.rawContent,
        items: reviewData.items,
      });

      await updateTransaction(user.uid, txId, { receiptId });

      Alert.alert(
        "Expense Recorded",
        "Your receipt and expense transaction have been saved.",
        [
          {
            text: "View Transactions",
            onPress: () => router.replace("/(dashboard)/transaction"),
          },
          {
            text: "Done",
            onPress: () => router.back(),
          },
        ]
      );
    } catch (err: unknown) {
      Alert.alert(
        "Save Failed",
        err instanceof Error ? err.message : "Could not save receipt."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmAndSave = async () => {
    if (!user || !reviewData || saving) return;

    if (!reviewData.merchantName.trim()) {
      Alert.alert("Validation", "Please enter the merchant name.");
      return;
    }
    if (!Number.isFinite(reviewData.total) || reviewData.total <= 0) {
      Alert.alert("Validation", "Total amount must be greater than 0.");
      return;
    }

    // Duplicate detection check
    const duplicate = await findDuplicateReceipt(
      user.uid,
      reviewData.receiptNumber,
      reviewData.merchantName,
      reviewData.total
    );

    if (duplicate) {
      Alert.alert(
        "Possible Duplicate Receipt",
        `A similar receipt for "${duplicate.merchantName}" (${duplicate.currency} ${duplicate.total}) already exists. Save anyway?`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Save Anyway",
            onPress: () => commitReceiptAndTransaction(),
          },
        ]
      );
      return;
    }

    await commitReceiptAndTransaction();
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScreenHeader
        title="Scan Receipt"
        subtitle="QR code & AI receipt extraction"
        showBack
      />

      {/* Mode Switch */}
      <View style={styles.modeWrap}>
        <View
          style={[
            styles.modeSwitch,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Pressable
            onPress={() => {
              setMode("qr");
              setReviewData(null);
            }}
            style={[
              styles.modeBtn,
              mode === "qr" && { backgroundColor: theme.primary },
            ]}
          >
            <QrCode
              size={16}
              color={mode === "qr" ? "#FFFFFF" : theme.textSecondary}
            />
            <Text
              style={[
                styles.modeBtnText,
                { color: mode === "qr" ? "#FFFFFF" : theme.textSecondary },
              ]}
            >
              QR Scanner
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setMode("ai");
              setReviewData(null);
            }}
            style={[
              styles.modeBtn,
              mode === "ai" && { backgroundColor: theme.primary },
            ]}
          >
            <Sparkles
              size={16}
              color={mode === "ai" ? "#FFFFFF" : theme.textSecondary}
            />
            <Text
              style={[
                styles.modeBtnText,
                { color: mode === "ai" ? "#FFFFFF" : theme.textSecondary },
              ]}
            >
              AI Photo Scan
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* QR SCANNER MODE */}
        {mode === "qr" ? (
          <View style={styles.section}>
            {!permission ? (
              <ActivityIndicator color={theme.secondary} />
            ) : !permission.granted ? (
              <View
                style={[
                  styles.permCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <QrCode size={32} color={theme.secondary} />
                <Text style={[styles.permTitle, { color: theme.text }]}>
                  Camera Permission Required
                </Text>
                <Text
                  style={[styles.permDesc, { color: theme.textSecondary }]}
                >
                  Allow camera access to scan receipt QR codes safely.
                </Text>
                <Pressable
                  onPress={requestPermission}
                  style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
                >
                  <Text style={styles.primaryBtnText}>Grant Permission</Text>
                </Pressable>
              </View>
            ) : qrScanningActive ? (
              <View style={styles.cameraBox}>
                <CameraView
                  style={styles.camera}
                  facing="back"
                  barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                  onBarcodeScanned={handleBarcodeScanned}
                />
                <View style={styles.scanOverlay}>
                  <View style={styles.scanFrame} />
                  <Text style={styles.scanHint}>
                    Align receipt QR code inside the frame
                  </Text>
                </View>
              </View>
            ) : null}

            {qrResult ? (
              <View
                style={[
                  styles.card,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <View style={styles.noticeRow}>
                  {qrResult.kind === "receipt" ? (
                    <CheckCircle2 size={18} color={theme.income} />
                  ) : (
                    <AlertTriangle size={18} color={theme.warning} />
                  )}
                  <Text style={[styles.noticeText, { color: theme.text }]}>
                    {qrResult.notice}
                  </Text>
                </View>

                <View
                  style={[
                    styles.rawBox,
                    { backgroundColor: theme.surfaceAlt },
                  ]}
                >
                  <Text
                    style={[styles.rawText, { color: theme.textSecondary }]}
                    selectable
                  >
                    {qrResult.rawContent}
                  </Text>
                </View>

                {qrResult.url ? (
                  <Pressable
                    onPress={() => {
                      Alert.alert(
                        "Open External Link?",
                        `Only open links from merchants you trust:\n\n${qrResult.url}`,
                        [
                          { text: "Cancel", style: "cancel" },
                          {
                            text: "Open Link",
                            onPress: () => Linking.openURL(qrResult.url!),
                          },
                        ]
                      );
                    }}
                    style={[
                      styles.secondaryBtn,
                      { borderColor: theme.border },
                    ]}
                  >
                    <ExternalLink size={15} color={theme.info} />
                    <Text
                      style={[styles.secondaryBtnText, { color: theme.info }]}
                    >
                      Open Link (User Choice)
                    </Text>
                  </Pressable>
                ) : null}

                <View style={styles.rowBtns}>
                  <Pressable
                    onPress={resetQR}
                    style={[
                      styles.secondaryBtn,
                      { flex: 1, borderColor: theme.border },
                    ]}
                  >
                    <Text
                      style={[styles.secondaryBtnText, { color: theme.text }]}
                    >
                      Scan Again
                    </Text>
                  </Pressable>
                  {!reviewData ? (
                    <Pressable
                      onPress={startManualReviewFromRaw}
                      style={[
                        styles.primaryBtn,
                        { flex: 1, backgroundColor: theme.secondary },
                      ]}
                    >
                      <Text style={styles.primaryBtnText}>Enter Details</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* AI IMAGE SCANNER MODE */}
        {mode === "ai" ? (
          <View style={styles.section}>
            <View style={styles.rowBtns}>
              <Pressable
                onPress={() => pickImageForAI(true)}
                style={[
                  styles.pickCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Camera size={22} color={theme.primary} />
                <Text style={[styles.pickText, { color: theme.text }]}>
                  Take Photo
                </Text>
              </Pressable>
              <Pressable
                onPress={() => pickImageForAI(false)}
                style={[
                  styles.pickCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <FileImage size={22} color={theme.secondary} />
                <Text style={[styles.pickText, { color: theme.text }]}>
                  Choose Image
                </Text>
              </Pressable>
            </View>

            {imageUri ? (
              <View
                style={[
                  styles.card,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Image
                  source={{ uri: imageUri }}
                  style={styles.previewImage}
                  resizeMode="contain"
                />
                <Pressable
                  onPress={handleExtractWithAI}
                  disabled={extracting}
                  style={[
                    styles.primaryBtn,
                    {
                      backgroundColor: theme.secondary,
                      opacity: extracting ? 0.7 : 1,
                    },
                  ]}
                >
                  {extracting ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <Sparkles size={16} color="#FFFFFF" />
                      <Text style={styles.primaryBtnText}>
                        Extract Details with Gemini AI
                      </Text>
                    </>
                  )}
                </Pressable>
                {!reviewData ? (
                  <Pressable
                    onPress={startManualReviewFromRaw}
                    style={[
                      styles.secondaryBtn,
                      { borderColor: theme.border },
                    ]}
                  >
                    <Text
                      style={[
                        styles.secondaryBtnText,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Or Fill Manually
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

        {/* CONFIRMATION & REVIEW FORM */}
        {reviewData ? (
          <View
            style={[
              styles.card,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.reviewTitle, { color: theme.text }]}>
              Review & Confirm Receipt
            </Text>
            <Text
              style={[styles.reviewSub, { color: theme.textSecondary }]}
            >
              Verify all extracted fields before creating an expense transaction.
            </Text>

            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Merchant Name *
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.surfaceAlt,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
              value={reviewData.merchantName}
              onChangeText={(v) =>
                setReviewData({ ...reviewData, merchantName: v })
              }
              placeholder="Merchant name"
              placeholderTextColor={theme.textMuted}
            />

            <View style={styles.twoCol}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Total Amount *
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.surfaceAlt,
                      borderColor: theme.border,
                      color: theme.text,
                    },
                  ]}
                  value={reviewData.total ? String(reviewData.total) : ""}
                  onChangeText={(v) =>
                    setReviewData({
                      ...reviewData,
                      total: Number(v.replace(/,/g, "")) || 0,
                    })
                  }
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  placeholderTextColor={theme.textMuted}
                />
              </View>
              <View style={{ width: 90 }}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Currency
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.surfaceAlt,
                      borderColor: theme.border,
                      color: theme.text,
                    },
                  ]}
                  value={reviewData.currency}
                  onChangeText={(v) =>
                    setReviewData({ ...reviewData, currency: v })
                  }
                />
              </View>
            </View>

            <View style={styles.twoCol}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Date (YYYY-MM-DD)
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.surfaceAlt,
                      borderColor: theme.border,
                      color: theme.text,
                    },
                  ]}
                  value={reviewData.receiptDate}
                  onChangeText={(v) =>
                    setReviewData({ ...reviewData, receiptDate: v })
                  }
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Receipt #
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.surfaceAlt,
                      borderColor: theme.border,
                      color: theme.text,
                    },
                  ]}
                  value={reviewData.receiptNumber}
                  onChangeText={(v) =>
                    setReviewData({ ...reviewData, receiptNumber: v })
                  }
                  placeholder="Optional"
                  placeholderTextColor={theme.textMuted}
                />
              </View>
            </View>

            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Category
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipStrip}
            >
              {EXPENSE_CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setCategory(cat)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active
                          ? theme.primary
                          : theme.surfaceAlt,
                        borderColor: active ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? "#FFFFFF" : theme.text,
                        fontSize: 12,
                        fontWeight: "600",
                      }}
                    >
                      {cat}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Payment Method
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipStrip}
            >
              {PAYMENT_METHODS.map((pm) => {
                const active = paymentMethod === pm;
                return (
                  <Pressable
                    key={pm}
                    onPress={() => setPaymentMethod(pm)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active
                          ? theme.secondary
                          : theme.surfaceAlt,
                        borderColor: active ? theme.secondary : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? "#FFFFFF" : theme.text,
                        fontSize: 12,
                        fontWeight: "600",
                      }}
                    >
                      {pm}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {reviewData.items.length > 0 ? (
              <View
                style={[
                  styles.itemsBox,
                  { backgroundColor: theme.surfaceAlt },
                ]}
              >
                <Text style={[styles.itemsTitle, { color: theme.text }]}>
                  Extracted Items ({reviewData.items.length})
                </Text>
                {reviewData.items.map((item, idx) => (
                  <Text
                    key={`${item.name}-${idx}`}
                    style={[styles.itemLine, { color: theme.textSecondary }]}
                  >
                    • {item.name} — {reviewData.currency} {item.price}
                  </Text>
                ))}
              </View>
            ) : null}

            <Pressable
              onPress={handleConfirmAndSave}
              disabled={saving}
              style={[
                styles.primaryBtn,
                {
                  backgroundColor: theme.primary,
                  marginTop: 14,
                  opacity: saving ? 0.7 : 1,
                },
              ]}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>
                  Confirm & Save Expense
                </Text>
              )}
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  modeWrap: {
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  modeSwitch: {
    flexDirection: "row",
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
  },
  modeBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  modeBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 14,
  },
  section: {
    gap: 14,
  },
  permCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
    gap: 10,
  },
  permTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  permDesc: {
    fontSize: 13,
    textAlign: "center",
  },
  cameraBox: {
    height: 290,
    borderRadius: 18,
    overflow: "hidden",
    position: "relative",
  },
  camera: {
    flex: 1,
  },
  scanOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.25)",
  },
  scanFrame: {
    width: 190,
    height: 190,
    borderWidth: 2,
    borderColor: "#2DD4BF",
    borderRadius: 18,
  },
  scanHint: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 12,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  noticeRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  noticeText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  rawBox: {
    padding: 12,
    borderRadius: 10,
  },
  rawText: {
    fontSize: 12,
  },
  rowBtns: {
    flexDirection: "row",
    gap: 10,
  },
  pickCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 20,
    alignItems: "center",
    gap: 8,
  },
  pickText: {
    fontSize: 13,
    fontWeight: "700",
  },
  previewImage: {
    width: "100%",
    height: 220,
    borderRadius: 12,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    borderRadius: 12,
    paddingHorizontal: 16,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
  reviewTitle: {
    fontSize: 17,
    fontWeight: "800",
  },
  reviewSub: {
    fontSize: 12,
    marginBottom: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 4,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 14,
  },
  twoCol: {
    flexDirection: "row",
    gap: 10,
  },
  chipStrip: {
    gap: 8,
    paddingVertical: 4,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  itemsBox: {
    padding: 12,
    borderRadius: 12,
    gap: 4,
    marginTop: 4,
  },
  itemsTitle: {
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 2,
  },
  itemLine: {
    fontSize: 12,
  },
});
