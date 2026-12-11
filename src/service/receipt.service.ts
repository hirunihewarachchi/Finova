import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from "firebase/storage";
import { db, storage } from "./firebase";
import type {
  ExpenseCategory,
  ExtractedReceiptData,
  Receipt,
} from "@/types/finance";
import { toISODateString } from "@/utils/format";

const MAX_RECEIPT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface QRParseResult {
  kind: "receipt" | "url" | "raw";
  rawContent: string;
  extracted?: ExtractedReceiptData;
  url?: string;
  notice: string;
}

function guessCategoryFromMerchant(merchant: string): ExpenseCategory {
  const m = merchant.toLowerCase();
  if (/keells|cargills|arpico|spar|food|cafe|coffee|bakery|restaurant|pizza|kfc|mcdonald|uber eats|pickme food/.test(m)) {
    return "Food";
  }
  if (/uber|pickme|fuel|ceypetco|ioc|lanka ioc|bus|train|highway|parking/.test(m)) {
    return "Transportation";
  }
  if (/pharmacy|hospital|clinic|asiri|nawaloka|durdans|lanka hospital|med/.test(m)) {
    return "Healthcare";
  }
  if (/dialog|mobitel|slt|ceb|leco|water|utility|bill|airtel|hutch/.test(m)) {
    return "Bills";
  }
  if (/odel|nolimit|fashion|cool planet|singer|abans|damro|daraz|shop/.test(m)) {
    return "Shopping";
  }
  if (/book|university|course|tuition|school|institute/.test(m)) {
    return "Education";
  }
  if (/cinema|scope|netflix|spotify|game|park/.test(m)) {
    return "Entertainment";
  }
  return "Other expenses";
}

/**
 * Safely parse scanned QR content without executing payments or auto-opening URLs.
 */
export function parseReceiptQR(rawData: string): QRParseResult {
  const trimmed = rawData.trim();

  // 1. Try JSON payload (e.g. structured e-receipt QR)
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const json = JSON.parse(trimmed) as Record<string, unknown>;
      const total = Number(
        json.total ?? json.amount ?? json.grandTotal ?? json.totalAmount ?? 0
      );
      const merchant = String(
        json.merchant ??
          json.merchantName ??
          json.store ??
          json.vendor ??
          json.businessName ??
          ""
      );
      const receiptNumber = String(
        json.receiptNumber ?? json.receiptNo ?? json.invoiceNo ?? json.ref ?? ""
      );
      const dateStr = String(json.date ?? json.receiptDate ?? "");
      const currency = String(json.currency || "LKR");
      const subtotal =
        json.subtotal !== undefined ? Number(json.subtotal) : null;
      const tax = json.tax !== undefined ? Number(json.tax) : null;

      if (merchant || total > 0 || receiptNumber) {
        return {
          kind: "receipt",
          rawContent: trimmed,
          notice: "Structured receipt QR detected. Please review all fields.",
          extracted: {
            merchantName: merchant || "Scanned Merchant",
            receiptNumber,
            receiptDate:
              /^\d{4}-\d{2}-\d{2}/.test(dateStr)
                ? dateStr.slice(0, 10)
                : toISODateString(new Date()),
            items: [],
            subtotal: Number.isFinite(subtotal) ? subtotal : null,
            tax: Number.isFinite(tax) ? tax : null,
            total: Number.isFinite(total) && total > 0 ? total : 0,
            currency,
            suggestedCategory: guessCategoryFromMerchant(merchant),
            extractionMethod: "qr",
            rawContent: trimmed,
          },
        };
      }
    } catch {
      // Fall through to other formats
    }
  }

  // 2. Check if it is an HTTP(S) URL (may have query parameters or be a verification link)
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsedUrl = new URL(trimmed);
      const params = parsedUrl.searchParams;
      const amountParam =
        params.get("amount") ||
        params.get("total") ||
        params.get("amt") ||
        params.get("val");
      const merchantParam =
        params.get("merchant") ||
        params.get("store") ||
        params.get("name") ||
        params.get("vendor");
      const refParam =
        params.get("ref") ||
        params.get("receipt") ||
        params.get("invoice") ||
        params.get("id");
      const dateParam = params.get("date");

      const parsedAmount = amountParam ? Number(amountParam) : 0;

      if (parsedAmount > 0 || merchantParam) {
        const merchantName = merchantParam || parsedUrl.hostname;
        return {
          kind: "receipt",
          rawContent: trimmed,
          url: trimmed,
          notice:
            "Receipt link with transaction parameters detected. Verify before saving.",
          extracted: {
            merchantName,
            receiptNumber: refParam || "",
            receiptDate:
              dateParam && /^\d{4}-\d{2}-\d{2}/.test(dateParam)
                ? dateParam.slice(0, 10)
                : toISODateString(new Date()),
            items: [],
            subtotal: null,
            tax: null,
            total: Number.isFinite(parsedAmount) ? parsedAmount : 0,
            currency: params.get("currency") || "LKR",
            suggestedCategory: guessCategoryFromMerchant(merchantName),
            extractionMethod: "qr",
            rawContent: trimmed,
          },
        };
      }

      return {
        kind: "url",
        rawContent: trimmed,
        url: trimmed,
        notice:
          "This QR code contains a web or verification link without embedded receipt amounts. For your safety, FINOVA does not open links or initiate payments automatically.",
      };
    } catch {
      // Invalid URL format; treat as raw text
    }
  }

  // 3. Try key=value or key:value multiline text
  const kvMerchant = /(?:merchant|store|vendor|shop)[:=]\s*(.+)/i.exec(trimmed)?.[1]?.trim();
  const kvTotal = /(?:total|amount|amt)[:=]\s*(?:LKR|Rs\.?)?\s*([\d,.]+)/i.exec(trimmed)?.[1];
  const kvRef = /(?:receipt|invoice|ref|no)[:=]\s*([A-Za-z0-9-_]+)/i.exec(trimmed)?.[1];
  const kvDate = /(?:date)[:=]\s*(\d{4}-\d{2}-\d{2})/i.exec(trimmed)?.[1];

  if (kvMerchant || kvTotal) {
    const numTotal = kvTotal ? Number(kvTotal.replace(/,/g, "")) : 0;
    const merchantName = kvMerchant || "QR Receipt";
    return {
      kind: "receipt",
      rawContent: trimmed,
      notice: "Text-based receipt QR parsed. Please verify details.",
      extracted: {
        merchantName,
        receiptNumber: kvRef || "",
        receiptDate: kvDate || toISODateString(new Date()),
        items: [],
        subtotal: null,
        tax: null,
        total: Number.isFinite(numTotal) ? numTotal : 0,
        currency: "LKR",
        suggestedCategory: guessCategoryFromMerchant(merchantName),
        extractionMethod: "qr",
        rawContent: trimmed,
      },
    };
  }

  // 4. Unsupported / raw QR content
  return {
    kind: "raw",
    rawContent: trimmed,
    notice:
      "This QR code does not match a standard receipt format. You can inspect its content below or enter details manually.",
  };
}

export async function uploadReceiptImage(
  uid: string,
  localUri: string
): Promise<{ imageUrl: string; storagePath: string }> {
  const response = await fetch(localUri);
  const blob = await response.blob();

  if (blob.size > MAX_RECEIPT_SIZE_BYTES) {
    throw new Error("Receipt image exceeds the 5 MB size limit.");
  }

  const contentType = blob.type || "image/jpeg";
  if (!contentType.startsWith("image/")) {
    throw new Error("Only image files are allowed for receipts.");
  }

  const ext = contentType.includes("png") ? "png" : "jpg";
  const storagePath = `users/${uid}/receipts/${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}.${ext}`;
  const storageRef = ref(storage, storagePath);

  await uploadBytes(storageRef, blob, { contentType });
  const imageUrl = await getDownloadURL(storageRef);

  return { imageUrl, storagePath };
}

export async function findDuplicateReceipt(
  uid: string,
  receiptNumber: string,
  merchantName: string,
  total: number
): Promise<Receipt | null> {
  const cleanRef = receiptNumber.trim();
  const receiptsCol = collection(db, "users", uid, "receipts");

  if (cleanRef) {
    const q = query(receiptsCol, where("receiptNumber", "==", cleanRef));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const d = snap.docs[0];
      return mapReceipt(d.id, d.data() as Record<string, unknown>);
    }
  }

  if (merchantName.trim() && total > 0) {
    const q = query(
      receiptsCol,
      where("merchantName", "==", merchantName.trim()),
      where("total", "==", total)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const d = snap.docs[0];
      return mapReceipt(d.id, d.data() as Record<string, unknown>);
    }
  }

  return null;
}

function mapReceipt(id: string, data: Record<string, unknown>): Receipt {
  const toDateOrNull = (v: unknown): Date | null => {
    if (!v) return null;
    if (v instanceof Timestamp) return v.toDate();
    if (v instanceof Date) return v;
    return null;
  };

  return {
    id,
    transactionId: data.transactionId ? String(data.transactionId) : null,
    merchantName: String(data.merchantName || ""),
    receiptNumber: String(data.receiptNumber || ""),
    receiptDate: toDateOrNull(data.receiptDate),
    subtotal: data.subtotal !== null && data.subtotal !== undefined ? Number(data.subtotal) : null,
    tax: data.tax !== null && data.tax !== undefined ? Number(data.tax) : null,
    total: Number(data.total || 0),
    currency: String(data.currency || "LKR"),
    imageUrl: data.imageUrl ? String(data.imageUrl) : null,
    storagePath: data.storagePath ? String(data.storagePath) : null,
    extractionMethod:
      data.extractionMethod === "qr" || data.extractionMethod === "ai"
        ? data.extractionMethod
        : "manual",
    rawContent: data.rawContent ? String(data.rawContent) : undefined,
    items: Array.isArray(data.items) ? data.items : undefined,
    createdAt: toDateOrNull(data.createdAt),
  };
}

export async function createReceiptRecord(
  uid: string,
  payload: Omit<Receipt, "id" | "createdAt">
): Promise<string> {
  const docRef = await addDoc(collection(db, "users", uid, "receipts"), {
    transactionId: payload.transactionId,
    merchantName: payload.merchantName.trim(),
    receiptNumber: payload.receiptNumber.trim(),
    receiptDate: payload.receiptDate
      ? Timestamp.fromDate(payload.receiptDate)
      : null,
    subtotal: payload.subtotal,
    tax: payload.tax,
    total: Number(payload.total),
    currency: payload.currency || "LKR",
    imageUrl: payload.imageUrl,
    storagePath: payload.storagePath,
    extractionMethod: payload.extractionMethod,
    rawContent: payload.rawContent || null,
    items: payload.items || [],
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function getReceiptById(
  uid: string,
  receiptId: string
): Promise<Receipt | null> {
  const snap = await getDoc(doc(db, "users", uid, "receipts", receiptId));
  if (!snap.exists()) return null;
  return mapReceipt(snap.id, snap.data() as Record<string, unknown>);
}

export async function replaceReceiptImage(
  uid: string,
  receiptId: string,
  oldStoragePath: string | null,
  newLocalUri: string
): Promise<{ imageUrl: string; storagePath: string }> {
  const uploaded = await uploadReceiptImage(uid, newLocalUri);
  await updateDoc(doc(db, "users", uid, "receipts", receiptId), {
    imageUrl: uploaded.imageUrl,
    storagePath: uploaded.storagePath,
  });

  if (oldStoragePath) {
    try {
      await deleteObject(ref(storage, oldStoragePath));
    } catch {
      // Ignore if already deleted
    }
  }
  return uploaded;
}

export async function deleteReceiptAndFile(
  uid: string,
  receiptId: string,
  storagePath?: string | null,
  linkedTransactionId?: string | null
): Promise<void> {
  if (storagePath) {
    try {
      await deleteObject(ref(storage, storagePath));
    } catch {
      // Ignore if file missing
    }
  }

  await deleteDoc(doc(db, "users", uid, "receipts", receiptId));

  if (linkedTransactionId) {
    try {
      await updateDoc(
        doc(db, "users", uid, "transactions", linkedTransactionId),
        { receiptId: null, updatedAt: serverTimestamp() }
      );
    } catch {
      // Ignore if transaction was already deleted
    }
  }
}
