import {
  createContext,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/service/firebase";
import {
  registerUser,
  loginUser,
  logoutUser,
  resetPassword,
  getUserProfile,
} from "@/service/auth.service";
import type { UserProfile } from "@/types/finance";

interface AuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  register: (name: string, email: string, password: string) => Promise<User>;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(
  undefined
);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (uid: string) => {
    try {
      const profile = await getUserProfile(uid);
      setUserProfile(profile);
    } catch {
      setUserProfile(null);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        await loadProfile(currentUser.uid);
      } else {
        setUserProfile(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, [loadProfile]);

  const register = async (name: string, email: string, password: string) => {
    const newUser = await registerUser(name, email, password);
    await loadProfile(newUser.uid);
    return newUser;
  };

  const login = async (email: string, password: string) => {
    const loggedInUser = await loginUser(email, password);
    await loadProfile(loggedInUser.uid);
    return loggedInUser;
  };

  const logout = async () => {
    await logoutUser();
    setUserProfile(null);
  };

  const forgotPassword = (email: string) => {
    return resetPassword(email);
  };

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await loadProfile(auth.currentUser.uid);
    }
  }, [loadProfile]);

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        loading,
        register,
        login,
        logout,
        forgotPassword,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
