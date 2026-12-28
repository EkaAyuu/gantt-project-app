import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { LoginInput, RegisterInput, User } from "@gantt/shared";
import { api, getToken, setToken as persistToken } from "../lib/api";

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [token, setToken] = useState<string | null>(() => getToken());

  const meQuery = useQuery({
    queryKey: ["me", token],
    queryFn: api.auth.me,
    enabled: Boolean(token),
    retry: false,
  });

  useEffect(() => {
    const handleExpired = () => {
      persistToken(null);
      setToken(null);
      queryClient.clear();
    };
    window.addEventListener("auth:expired", handleExpired);
    return () => window.removeEventListener("auth:expired", handleExpired);
  }, [queryClient]);

  const login = useCallback(
    async (input: LoginInput) => {
      const response = await api.auth.login(input);
      persistToken(response.token);
      setToken(response.token);
      queryClient.setQueryData(["me", response.token], response.user);
    },
    [queryClient],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const response = await api.auth.register(input);
      persistToken(response.token);
      setToken(response.token);
      queryClient.setQueryData(["me", response.token], response.user);
    },
    [queryClient],
  );

  const logout = useCallback(() => {
    persistToken(null);
    setToken(null);
    queryClient.clear();
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: meQuery.data ?? null,
      token,
      isLoading: Boolean(token) && meQuery.isLoading,
      login,
      register,
      logout,
    }),
    [meQuery.data, meQuery.isLoading, token, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth harus dipakai di dalam AuthProvider");
  return context;
}
