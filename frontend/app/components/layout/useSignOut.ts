import { useState } from "react";
import { useAuth } from "@/app/lib/auth-context";

/** Signs out, and says so when it did not work. Forgetting the device is in Settings. */
export function useSignOut(onDone?: () => void) {
  const { logout } = useAuth();
  const [error, setError] = useState("");

  async function signOut() {
    setError("");
    try {
      await logout();
    } catch {
      setError("We could not sign you out. Check your connection and try again.");
      return;
    }
    onDone?.();
  }

  return { signOut, error };
}
