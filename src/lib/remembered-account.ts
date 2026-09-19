export const REMEMBER_ACCOUNT_KEY = "utopia:remembered-account";
export const REMEMBER_LOGIN_KEY = "utopia:remember-login";

export type RememberedAccount = {
  email: string;
  nome: string;
  avatarUrl: string | null;
};

export function readRememberedAccount(): RememberedAccount | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(REMEMBER_ACCOUNT_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<RememberedAccount>;
    if (typeof value.email !== "string") return null;
    return {
      email: value.email,
      nome: typeof value.nome === "string" ? value.nome : value.email.split("@")[0],
      avatarUrl: typeof value.avatarUrl === "string" ? value.avatarUrl : null,
    };
  } catch {
    return null;
  }
}

export function rememberAccount(account: RememberedAccount) {
  try {
    window.localStorage.setItem(REMEMBER_ACCOUNT_KEY, JSON.stringify(account));
  } catch {
    window.localStorage.setItem(
      REMEMBER_ACCOUNT_KEY,
      JSON.stringify({ ...account, avatarUrl: null }),
    );
  }
}

export function forgetAccount() {
  window.localStorage.removeItem(REMEMBER_ACCOUNT_KEY);
  window.localStorage.removeItem(REMEMBER_LOGIN_KEY);
}