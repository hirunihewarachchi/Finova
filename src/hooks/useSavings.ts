import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { subscribeSavingsGoals } from "@/service/savings.service";
import type { SavingsGoal } from "@/types/finance";

export function useSavings() {
  const { user } = useAuth();
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [loadedUid, setLoadedUid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;

    const unsubscribe = subscribeSavingsGoals(
      user.uid,
      (items) => {
        setGoals(items);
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
    goals: user ? goals : [],
    loading: user ? loadedUid !== user.uid : false,
    error: user ? error : null,
  };
}
