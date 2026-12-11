import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { subscribeTransactions } from "@/service/transaction.service";
import type { Transaction } from "@/types/finance";

export function useTransactions() {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loadedUid, setLoadedUid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;

    const unsubscribe = subscribeTransactions(
      user.uid,
      (items) => {
        setTransactions(items);
        setError(null);
        setLoadedUid(user.uid);
      },
      (err) => {
        setError(err.message);
        setLoadedUid(user.uid);
      }
    );

    return unsubscribe;
  }, [user]);

  return {
    transactions: user ? transactions : [],
    loading: user ? loadedUid !== user.uid : false,
    error: user ? error : null,
  };
}
