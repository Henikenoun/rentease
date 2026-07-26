export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const baseUrl = (
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "/api"
).replace(/\/$/, "");

type RequestOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
};

let refreshSessionPromise: Promise<boolean> | null = null;

function readCookie(name: string): string | undefined {
  if (typeof document === "undefined") {
    return undefined;
  }

  const prefix = `${encodeURIComponent(name)}=`;
  const cookie = document.cookie
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(prefix));

  return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : undefined;
}

function normalizePath(path: string): string {
  return path.startsWith("/") ? path : `/${path}`;
}

export function apiResourceUrl(path: string): string {
  return `${baseUrl}${normalizePath(path)}`;
}

function shouldTrySessionRefresh(path: string): boolean {
  return !["/auth/login", "/auth/refresh", "/auth/csrf"].includes(normalizePath(path));
}

async function executeRequest(
  path: string,
  { body, headers, ...options }: RequestOptions = {},
): Promise<Response> {
  const method = (options.method ?? "GET").toUpperCase();
  const isFormData =
    typeof FormData !== "undefined" && body instanceof FormData;
  const csrfToken = ["POST", "PUT", "PATCH", "DELETE"].includes(method)
    ? readCookie("rentease_csrf")
    : undefined;

  return fetch(`${baseUrl}${normalizePath(path)}`, {
    ...options,
    body:
      body === undefined
        ? undefined
        : isFormData
          ? body
          : JSON.stringify(body),
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(body === undefined || isFormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...(csrfToken ? { "x-csrf-token": csrfToken } : {}),
      ...headers,
    },
  });
}

async function refreshSession(): Promise<boolean> {
  if (!refreshSessionPromise) {
    refreshSessionPromise = executeRequest("/auth/refresh", { method: "POST" })
      .then((response) => response.ok)
      .catch(() => false)
      .finally(() => {
        refreshSessionPromise = null;
      });
  }

  return refreshSessionPromise;
}

async function readResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type");
  const payload = contentType?.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const responseMessage =
      typeof payload === "object" && payload !== null && "message" in payload
        ? payload.message
        : undefined;
    const message =
      typeof responseMessage === "string"
        ? responseMessage
        : Array.isArray(responseMessage) &&
            responseMessage.every((item) => typeof item === "string")
          ? responseMessage.join(" ")
          : "Une erreur est survenue. Réessayez dans un instant.";
    throw new ApiError(message, response.status, payload);
  }

  return payload as T;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  let response = await executeRequest(path, options);

  if (response.status === 401 && shouldTrySessionRefresh(path)) {
    const refreshed = await refreshSession();
    if (refreshed) {
      response = await executeRequest(path, options);
    }
  }

  return readResponse<T>(response);
}
