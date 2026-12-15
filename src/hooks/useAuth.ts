"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createUserCenterClient } from "@user-center/next-better-auth/client";
import { useCtxAuth } from "@/providers/AuthProviders";

export function useAuth() {
  const router = useRouter();
  const { authEnabled, setUser, user, authUnavailable, setAuthUnavailable, publicConfig } =
    useCtxAuth();
  const [authLoading, setAuthLoading] = useState(authEnabled);
  const [checkVersion, setCheckVersion] = useState(0);
  const onVerificationSuccess = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    if (!authEnabled) {
      onVerificationSuccess.current = undefined;
      setAuthLoading(false);
      return;
    }
    let active = true;
    setAuthLoading(true);
    void (async () => {
      let verified = false;
      try {
        const response = await fetch("/api/me", { cache: "no-store" });
        if (response.ok) {
          const body = await response.json();
          if (active) {
            const verifiedUser = body.data?.user ?? null;
            setAuthUnavailable(false);
            setUser(verifiedUser);
            verified = response.status === 200 && Boolean(verifiedUser?.id);
          }
        } else {
          await response.arrayBuffer();
          if (active) {
            setAuthUnavailable(response.status >= 500);
            setUser(null);
            verified = response.status === 401;
          }
        }
      } catch {
        if (active) {
          setAuthUnavailable(true);
          setUser(null);
        }
      } finally {
        if (active) {
          const onVerified = onVerificationSuccess.current;
          onVerificationSuccess.current = undefined;
          setAuthLoading(false);
          if (verified) onVerified?.();
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [authEnabled, setUser, setAuthUnavailable, checkVersion]);
  async function logout() {
    try {
      if (!publicConfig) throw Error("SIGN_OUT_UNCONFIRMED");
      await createUserCenterClient(publicConfig).signOut();
      setUser(null);
      setAuthUnavailable(false);
      router.push("/login");
    } catch {
      setAuthUnavailable(true);
      throw Error("SIGN_OUT_UNCONFIRMED");
    }
  }
  return {
    authEnabled,
    user,
    authLoading,
    authUnavailable,
    logout,
    canSignOut: publicConfig !== null,
    retry: (onVerified?: () => void) => {
      if (!authEnabled || authLoading) return;
      onVerificationSuccess.current = onVerified;
      setAuthLoading(true);
      setCheckVersion((version) => version + 1);
    },
    isAuthenticated: !!user,
    isAdmin: user?.role === "ADMIN",
    isRoot: user?.role === "ROOT",
  };
}
