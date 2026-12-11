import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  updatePassword,
  verifyBeforeUpdateEmail,
  EmailAuthProvider,
  reauthenticateWithCredential,
  deleteUser,
} from "firebase/auth";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  collection,
  getDocs,
  deleteDoc,
  Timestamp,
} from "firebase/firestore";
import { ref, deleteObject } from "firebase/storage";
import { auth, db, storage } from "./firebase";
import type { NotificationPreferences, UserProfile } from "@/types/finance";

const DEFAULT_NOTIFICATIONS: NotificationPreferences = {
  budgetAlerts: true,
  savingsMilestones: true,
  monthlyReports: true,
  spendingReminders: true,
};

function toDateOrNull(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  return null;
}

export const registerUser = async (
  name: string,
  email: string,
  password: string
) => {
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();

  const userCredential = await createUserWithEmailAndPassword(
    auth,
    cleanEmail,
    password
  );

  await updateProfile(userCredential.user, {
    displayName: cleanName,
  });

  await setDoc(doc(db, "users", userCredential.user.uid), {
    uid: userCredential.user.uid,
    name: cleanName,
    email: cleanEmail,
    currency: "LKR",
    aiConsent: false,
    themePreference: "light",
    notifications: DEFAULT_NOTIFICATIONS,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return userCredential.user;
};

export const loginUser = async (email: string, password: string) => {
  const userCredential = await signInWithEmailAndPassword(
    auth,
    email.trim().toLowerCase(),
    password
  );
  return userCredential.user;
};

export const logoutUser = async () => {
  await signOut(auth);
};

export const resetPassword = async (email: string) => {
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
};

export const getUserProfile = async (uid: string): Promise<UserProfile | null> => {
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists()) {
    const currentUser = auth.currentUser;
    if (!currentUser || currentUser.uid !== uid) return null;

    // Backfill profile for users created before Firestore profile sync was added
    const fallback = {
      uid,
      name: currentUser.displayName || "FINOVA User",
      email: currentUser.email || "",
      currency: "LKR",
      aiConsent: false,
      themePreference: "light" as const,
      notifications: DEFAULT_NOTIFICATIONS,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, "users", uid), fallback);
    return {
      ...fallback,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  const data = snap.data();
  return {
    uid: data.uid || uid,
    name: data.name || auth.currentUser?.displayName || "FINOVA User",
    email: data.email || auth.currentUser?.email || "",
    currency: data.currency || "LKR",
    aiConsent: Boolean(data.aiConsent),
    themePreference: data.themePreference || "light",
    notifications: {
      ...DEFAULT_NOTIFICATIONS,
      ...(data.notifications || {}),
    },
    createdAt: toDateOrNull(data.createdAt),
    updatedAt: toDateOrNull(data.updatedAt),
  };
};

export const updateUserProfileData = async (
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      "name" | "currency" | "aiConsent" | "themePreference" | "notifications"
    >
  >
) => {
  if (updates.name && auth.currentUser) {
    await updateProfile(auth.currentUser, {
      displayName: updates.name.trim(),
    });
  }

  await updateDoc(doc(db, "users", uid), {
    ...updates,
    ...(updates.name ? { name: updates.name.trim() } : {}),
    updatedAt: serverTimestamp(),
  });
};

export const changeUserEmail = async (
  currentPassword: string,
  newEmail: string
) => {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error("No authenticated user found.");
  }
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await verifyBeforeUpdateEmail(user, newEmail.trim().toLowerCase());
};

export const changeUserPassword = async (
  currentPassword: string,
  newPassword: string
) => {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error("No authenticated user found.");
  }
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
};

export const deleteUserAccountAndData = async (currentPassword: string) => {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error("No authenticated user found.");
  }

  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);

  const uid = user.uid;

  // Delete receipt storage objects referenced by receipts subcollection
  const receiptsSnap = await getDocs(collection(db, "users", uid, "receipts"));
  for (const rDoc of receiptsSnap.docs) {
    const rData = rDoc.data();
    if (rData.storagePath) {
      try {
        await deleteObject(ref(storage, rData.storagePath));
      } catch {
        // Continue deleting remaining records if file was already removed
      }
    }
    await deleteDoc(rDoc.ref);
  }

  // Delete remaining subcollections
  const subcollections = ["transactions", "budgets", "savingsGoals", "aiReports"];
  for (const sub of subcollections) {
    const snap = await getDocs(collection(db, "users", uid, sub));
    for (const d of snap.docs) {
      await deleteDoc(d.ref);
    }
  }

  // Delete user profile document
  await deleteDoc(doc(db, "users", uid));

  // Delete Firebase Auth user
  await deleteUser(user);
};
