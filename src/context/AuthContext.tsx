
import {
  createContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  onAuthStateChanged,
  type User,
} from "firebase/auth";

import { auth } from "@/service/firebase";

import {
  registerUser,
  loginUser,
  logoutUser,
  resetPassword,
} from "@/service/auth.service";

// Define the authentication context type
interface AuthContextType {
  user: User | null;
  loading: boolean;
  register: (name: string, email: string, password: string) => Promise<User>;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
}

// Create authentication context
export const AuthContext = createContext<AuthContextType | undefined>(
  undefined
);

// Authentication provider
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Listen for authentication changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  // Register
  const register = (name: string, email: string, password: string) => {
    return registerUser(name, email, password);
  };

  // Login
  const login = (email: string, password: string) => {
    return loginUser(email, password);
  };

  // Logout
  const logout = () => {
    return logoutUser();
  };

  // Forgot password
  const forgotPassword = (email: string) => {
    return resetPassword(email);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        register,
        login,
        logout,
        forgotPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
