import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";
import type { Transaction, TransactionInput } from "@/types/finance";

function toDate(val: unknown): Date {
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  if (typeof val === "string" || typeof val === "number") {
    const parsed = new Date(val);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

function mapTransaction(id: string, data: Record<string, unknown>): Transaction {
  return {
    id,
    title: String(data.title || ""),
    amount: Number(data.amount || 0),
    type: data.type === "income" ? "income" : "expense",
    category: String(data.category || "Other expenses"),
    date: toDate(data.date),
    paymentMethod: String(data.paymentMethod || "Cash"),
    description: String(data.description || ""),
    receiptId: data.receiptId ? String(data.receiptId) : null,
    createdAt: data.createdAt ? toDate(data.createdAt) : null,
    updatedAt: data.updatedAt ? toDate(data.updatedAt) : null,
  };
}

export const subscribeTransactions = (
  uid: string,
  onData: (items: Transaction[]) => void,
  onError?: (err: Error) => void
): Unsubscribe => {
  const q = query(
    collection(db, "users", uid, "transactions"),
    orderBy("date", "desc")
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapTransaction(d.id, d.data() as Record<string, unknown>)
      );
      onData(items);
    },
    (error) => {
      onError?.(error);
    }
  );
};

export const getTransactions = async (uid: string): Promise<Transaction[]> => {
  const q = query(
    collection(db, "users", uid, "transactions"),
    orderBy("date", "desc")
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) =>
    mapTransaction(d.id, d.data() as Record<string, unknown>)
  );
};

export const getTransactionById = async (
  uid: string,
  transactionId: string
): Promise<Transaction | null> => {
  const snap = await getDoc(
    doc(db, "users", uid, "transactions", transactionId)
  );
  if (!snap.exists()) return null;
  return mapTransaction(snap.id, snap.data() as Record<string, unknown>);
};

export const createTransaction = async (
  uid: string,
  input: TransactionInput
): Promise<string> => {
  if (!input.title.trim()) {
    throw new Error("Transaction title is required.");
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error("Amount must be greater than zero.");
  }

  const docRef = await addDoc(collection(db, "users", uid, "transactions"), {
    title: input.title.trim(),
    amount: Number(input.amount),
    type: input.type,
    category: input.category,
    date: Timestamp.fromDate(input.date),
    paymentMethod: input.paymentMethod,
    description: (input.description || "").trim(),
    receiptId: input.receiptId ?? null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
};

export const updateTransaction = async (
  uid: string,
  transactionId: string,
  input: Partial<TransactionInput>
): Promise<void> => {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (input.title !== undefined) payload.title = input.title.trim();
  if (input.amount !== undefined) {
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new Error("Amount must be greater than zero.");
    }
    payload.amount = Number(input.amount);
  }
  if (input.type !== undefined) payload.type = input.type;
  if (input.category !== undefined) payload.category = input.category;
  if (input.date !== undefined) payload.date = Timestamp.fromDate(input.date);
  if (input.paymentMethod !== undefined)
    payload.paymentMethod = input.paymentMethod;
  if (input.description !== undefined)
    payload.description = input.description.trim();
  if (input.receiptId !== undefined) payload.receiptId = input.receiptId;

  await updateDoc(
    doc(db, "users", uid, "transactions", transactionId),
    payload
  );
};

export const deleteTransaction = async (
  uid: string,
  transactionId: string
): Promise<void> => {
  await deleteDoc(doc(db, "users", uid, "transactions", transactionId));
};
