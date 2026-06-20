let _getToken: (() => Promise<string | null>) | null = null;

export function setGlobalGetToken(fn: (() => Promise<string | null>) | null) {
  _getToken = fn;
}

export async function authFetch(input: RequestInfo, init?: RequestInit): Promise<Response> {
  const token = _getToken ? await _getToken() : null;
  const headers = new Headers(init?.headers as HeadersInit | undefined);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(input, { credentials: "include", ...init, headers });
}
