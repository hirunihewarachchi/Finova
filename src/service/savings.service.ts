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
import type { SavingsGoal, SavingsGoalInput } from "@/types/finance";

function toDateOrNull(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  return null;
}

function mapSavingsGoal(id: string, data: Record<string, unknown>): SavingsGoal {
  return {
    id,
    name: String(data.name || ""),
    targetAmount: Number(data.targetAmount || 0),
    currentAmount: Number(data.currentAmount || 0),
    targetDate: toDateOrNull(data.targetDate),
    description: String(data.description || ""),
    createdAt: toDateOrNull(data.createdAt),
    updatedAt: toDateOrNull(data.updatedAt),
  };
}

export const subscribeSavingsGoals = (
  uid: string,
  onData: (items: SavingsGoal[]) => void,
  onError?: (err: Error) => void
): Unsubscribe => {
  const q = query(
    collection(db, "users", uid, "savingsGoals"),
    orderBy("createdAt", "desc")
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs.map((d) =>
          mapSavingsGoal(d.id, d.data() as Record<string, unknown>)
        )
      );
    },
    (error) => {
      onError?.(error);
    }
  );
};

export const createSavingsGoal = async (
  uid: string,
  input: SavingsGoalInput
): Promise<string> => {
  if (!input.name.trim()) {
    throw new Error("Goal name is required.");
  }
  if (!Number.isFinite(input.targetAmount) || input.targetAmount <= 0) {
    throw new Error("Target amount must be greater than zero.");
  }
  if (!Number.isFinite(input.currentAmount) || input.currentAmount < 0) {
    throw new Error("Current saved amount cannot be negative.");
  }

  const docRef = await addDoc(collection(db, "users", uid, "savingsGoals"), {
    name: input.name.trim(),
    targetAmount: Number(input.targetAmount),
    currentAmount: Number(input.currentAmount),
    targetDate: input.targetDate ? Timestamp.fromDate(input.targetDate) : null,
    description: (input.description || "").trim(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
};

export const updateSavingsGoal = async (
  uid: string,
  goalId: string,
  input: Partial<SavingsGoalInput>
): Promise<void> => {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (input.name !== undefined) payload.name = input.name.trim();
  if (input.targetAmount !== undefined) {
    if (!Number.isFinite(input.targetAmount) || input.targetAmount <= 0) {
      throw new Error("Target amount must be greater than zero.");
    }
    payload.targetAmount = Number(input.targetAmount);
  }
  if (input.currentAmount !== undefined) {
    if (!Number.isFinite(input.currentAmount) || input.currentAmount < 0) {
      throw new Error("Saved amount cannot be negative.");
    }
    payload.currentAmount = Number(input.currentAmount);
  }
  if (input.targetDate !== undefined) {
    payload.targetDate = input.targetDate
      ? Timestamp.fromDate(input.targetDate)
      : null;
  }
  if (input.description !== undefined)
    payload.description = input.description.trim();

  await updateDoc(doc(db, "users", uid, "savingsGoals", goalId), payload);
};

export const contributeToSavingsGoal = async (
  uid: string,
  goal: SavingsGoal,
  contribution: number
): Promise<number> => {
  if (!Number.isFinite(contribution) || contribution <= 0) {
    throw new Error("Contribution must be greater than zero.");
  }
  const newAmount = goal.currentAmount + contribution;
  await updateDoc(doc(db, "users", uid, "savingsGoals", goal.id), {
    currentAmount: newAmount,
    updatedAt: serverTimestamp(),
  });
  return newAmount;
};

export const deleteSavingsGoal = async (
  uid: string,
  goalId: string
): Promise<void> => {
  await deleteDoc(doc(db, "users", uid, "savingsGoals", goalId));
};
