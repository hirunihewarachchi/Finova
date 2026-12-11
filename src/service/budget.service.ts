import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";
import type { Budget, BudgetInput } from "@/types/finance";

function toDateOrNull(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  return null;
}

function mapBudget(id: string, data: Record<string, unknown>): Budget {
  return {
    id,
    name: String(data.name || ""),
    category: String(data.category || "Overall"),
    limit: Number(data.limit || 0),
    month: String(data.month || ""),
    createdAt: toDateOrNull(data.createdAt),
    updatedAt: toDateOrNull(data.updatedAt),
  };
}

export const subscribeBudgets = (
  uid: string,
  onData: (items: Budget[]) => void,
  onError?: (err: Error) => void
): Unsubscribe => {
  const q = query(
    collection(db, "users", uid, "budgets"),
    orderBy("createdAt", "desc")
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs.map((d) =>
          mapBudget(d.id, d.data() as Record<string, unknown>)
        )
      );
    },
    (error) => {
      onError?.(error);
    }
  );
};

export const createBudget = async (
  uid: string,
  input: BudgetInput
): Promise<string> => {
  if (!input.name.trim()) {
    throw new Error("Budget name is required.");
  }
  if (!Number.isFinite(input.limit) || input.limit <= 0) {
    throw new Error("Budget limit must be greater than zero.");
  }

  const docRef = await addDoc(collection(db, "users", uid, "budgets"), {
    name: input.name.trim(),
    category: input.category,
    limit: Number(input.limit),
    month: input.month,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
};

export const updateBudget = async (
  uid: string,
  budgetId: string,
  input: Partial<BudgetInput>
): Promise<void> => {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (input.name !== undefined) payload.name = input.name.trim();
  if (input.category !== undefined) payload.category = input.category;
  if (input.limit !== undefined) {
    if (!Number.isFinite(input.limit) || input.limit <= 0) {
      throw new Error("Budget limit must be greater than zero.");
    }
    payload.limit = Number(input.limit);
  }
  if (input.month !== undefined) payload.month = input.month;

  await updateDoc(doc(db, "users", uid, "budgets", budgetId), payload);
};

export const deleteBudget = async (
  uid: string,
  budgetId: string
): Promise<void> => {
  await deleteDoc(doc(db, "users", uid, "budgets", budgetId));
};
