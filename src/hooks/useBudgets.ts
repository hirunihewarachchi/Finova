import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { subscribeBudgets } from "@/service/budget.service";
import type { Budget, BudgetWithProgress, Transaction } from "@/types/finance";
import { computeBudgetProgress } from "@/utils/analytics";

export function useBudgets(transactions: Transaction[] = []) {
  const { user } = useAuth();
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loadedUid, setLoadedUid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;

    const unsubscribe = subscribeBudgets(
      user.uid,
      (items) => {
        setBudgets(items);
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

  const activeBudgets = useMemo(
    () => (user ? budgets : []),
    [user, budgets]
  );

  const budgetsWithProgress: BudgetWithProgress[] = useMemo(
    () => computeBudgetProgress(activeBudgets, transactions),
    [activeBudgets, transactions]
  );

  return {
    budgets: activeBudgets,
    budgetsWithProgress,
    loading: user ? loadedUid !== user.uid : false,
    error: user ? error : null,
  };
}
