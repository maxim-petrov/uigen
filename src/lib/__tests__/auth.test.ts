import { describe, test, expect, vi, beforeEach } from "vitest";

// Mock server-only before importing auth
vi.mock("server-only", () => ({}));

// Mock next/headers
vi.mock("next/headers", () => ({
  cookies: vi.fn(),
}));

// Mock jose
vi.mock("jose", () => ({
  SignJWT: vi.fn(),
  jwtVerify: vi.fn(),
}));

import { createSession, getSession, deleteSession } from "@/lib/auth";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";

// Get mocked functions
const mockCookies = vi.mocked(cookies);
const mockSignJWT = vi.mocked(SignJWT);
const mockJwtVerify = vi.mocked(jwtVerify);

describe("createSession", () => {
  let mockCookieStore: {
    set: ReturnType<typeof vi.fn>;
    get: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };

  let mockSign: ReturnType<typeof vi.fn>;
  let mockSetProtectedHeader: ReturnType<typeof vi.fn>;
  let mockSetExpirationTime: ReturnType<typeof vi.fn>;
  let mockSetIssuedAt: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();

    // Setup cookie store mock
    mockCookieStore = {
      set: vi.fn(),
      get: vi.fn(),
      delete: vi.fn(),
    };
    mockCookies.mockResolvedValue(mockCookieStore as any);

    // Setup SignJWT mock
    mockSign = vi.fn().mockResolvedValue("mock-jwt-token");
    mockSetProtectedHeader = vi.fn().mockReturnThis();
    mockSetExpirationTime = vi.fn().mockReturnThis();
    mockSetIssuedAt = vi.fn().mockReturnThis();

    mockSignJWT.mockImplementation(() => ({
      setProtectedHeader: mockSetProtectedHeader,
      setExpirationTime: mockSetExpirationTime,
      setIssuedAt: mockSetIssuedAt,
      sign: mockSign,
    }));
  });

  test("creates a session with userId and email", async () => {
    await createSession("user-123", "test@example.com");

    expect(mockSign).toHaveBeenCalledTimes(1);
    expect(mockCookieStore.set).toHaveBeenCalledTimes(1);
  });

  test("sets cookie with correct name and token", async () => {
    await createSession("user-123", "test@example.com");

    expect(mockCookieStore.set).toHaveBeenCalledWith(
      "auth-token",
      "mock-jwt-token",
      expect.any(Object)
    );
  });

  test("sets cookie with httpOnly flag", async () => {
    await createSession("user-123", "test@example.com");

    const cookieOptions = mockCookieStore.set.mock.calls[0][2];
    expect(cookieOptions.httpOnly).toBe(true);
  });

  test("sets cookie with sameSite lax", async () => {
    await createSession("user-123", "test@example.com");

    const cookieOptions = mockCookieStore.set.mock.calls[0][2];
    expect(cookieOptions.sameSite).toBe("lax");
  });

  test("sets cookie with path /", async () => {
    await createSession("user-123", "test@example.com");

    const cookieOptions = mockCookieStore.set.mock.calls[0][2];
    expect(cookieOptions.path).toBe("/");
  });

  test("sets cookie with 7-day expiration", async () => {
    const beforeTime = Date.now();
    await createSession("user-123", "test@example.com");
    const afterTime = Date.now();

    const cookieOptions = mockCookieStore.set.mock.calls[0][2];
    const expiresTime = cookieOptions.expires.getTime();

    // Expiration should be approximately 7 days from now (within a few seconds tolerance)
    const sevenDays = 7 * 24 * 60 * 60 * 1000;
    expect(expiresTime).toBeGreaterThanOrEqual(beforeTime + sevenDays);
    expect(expiresTime).toBeLessThanOrEqual(afterTime + sevenDays);
  });

  test("sets cookie secure flag in production", async () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";

    await createSession("user-123", "test@example.com");

    const cookieOptions = mockCookieStore.set.mock.calls[0][2];
    expect(cookieOptions.secure).toBe(true);

    process.env.NODE_ENV = originalEnv;
  });

  test("does not set secure flag in development", async () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "development";

    await createSession("user-123", "test@example.com");

    const cookieOptions = mockCookieStore.set.mock.calls[0][2];
    expect(cookieOptions.secure).toBe(false);

    process.env.NODE_ENV = originalEnv;
  });

  test("creates JWT with correct payload structure", async () => {
    let capturedPayload: any;

    mockSignJWT.mockImplementationOnce((payload: any) => {
      capturedPayload = payload;
      return {
        setProtectedHeader: vi.fn().mockReturnThis(),
        setExpirationTime: vi.fn().mockReturnThis(),
        setIssuedAt: vi.fn().mockReturnThis(),
        sign: mockSign,
      };
    });

    await createSession("user-123", "test@example.com");

    expect(capturedPayload).toMatchObject({
      userId: "user-123",
      email: "test@example.com",
      expiresAt: expect.any(Date),
    });
  });

  test("sets JWT protected header to HS256", async () => {
    const mockSetProtectedHeader = vi.fn().mockReturnThis();

    mockSignJWT.mockImplementationOnce(() => ({
      setProtectedHeader: mockSetProtectedHeader,
      setExpirationTime: vi.fn().mockReturnThis(),
      setIssuedAt: vi.fn().mockReturnThis(),
      sign: mockSign,
    }));

    await createSession("user-123", "test@example.com");

    expect(mockSetProtectedHeader).toHaveBeenCalledWith({ alg: "HS256" });
  });

  test("sets JWT expiration time to 7 days", async () => {
    const mockSetExpirationTime = vi.fn().mockReturnThis();

    mockSignJWT.mockImplementationOnce(() => ({
      setProtectedHeader: vi.fn().mockReturnThis(),
      setExpirationTime: mockSetExpirationTime,
      setIssuedAt: vi.fn().mockReturnThis(),
      sign: mockSign,
    }));

    await createSession("user-123", "test@example.com");

    expect(mockSetExpirationTime).toHaveBeenCalledWith("7d");
  });

  test("sets JWT issued at time", async () => {
    const mockSetIssuedAt = vi.fn().mockReturnThis();

    mockSignJWT.mockImplementationOnce(() => ({
      setProtectedHeader: vi.fn().mockReturnThis(),
      setExpirationTime: vi.fn().mockReturnThis(),
      setIssuedAt: mockSetIssuedAt,
      sign: mockSign,
    }));

    await createSession("user-123", "test@example.com");

    expect(mockSetIssuedAt).toHaveBeenCalledTimes(1);
  });

  test("handles different user IDs correctly", async () => {
    const userIds: string[] = [];

    mockSignJWT.mockImplementation((payload: any) => {
      userIds.push(payload.userId);
      return {
        setProtectedHeader: vi.fn().mockReturnThis(),
        setExpirationTime: vi.fn().mockReturnThis(),
        setIssuedAt: vi.fn().mockReturnThis(),
        sign: mockSign,
      };
    });

    await createSession("user-1", "user1@example.com");
    await createSession("user-2", "user2@example.com");
    await createSession("user-3", "user3@example.com");

    expect(userIds).toEqual(["user-1", "user-2", "user-3"]);
  });

  test("handles different email addresses correctly", async () => {
    const emails: string[] = [];

    mockSignJWT.mockImplementation((payload: any) => {
      emails.push(payload.email);
      return {
        setProtectedHeader: vi.fn().mockReturnThis(),
        setExpirationTime: vi.fn().mockReturnThis(),
        setIssuedAt: vi.fn().mockReturnThis(),
        sign: mockSign,
      };
    });

    await createSession("user-1", "test@example.com");
    await createSession("user-2", "admin@example.com");
    await createSession("user-3", "user@test.org");

    expect(emails).toEqual([
      "test@example.com",
      "admin@example.com",
      "user@test.org",
    ]);
  });
});

describe("getSession", () => {
  let mockCookieStore: {
    set: ReturnType<typeof vi.fn>;
    get: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vi.clearAllMocks();

    // Setup cookie store mock
    mockCookieStore = {
      set: vi.fn(),
      get: vi.fn(),
      delete: vi.fn(),
    };
    mockCookies.mockResolvedValue(mockCookieStore as any);
  });

  test("returns null when no auth token cookie exists", async () => {
    mockCookieStore.get.mockReturnValue(undefined);

    const result = await getSession();

    expect(result).toBeNull();
    expect(mockCookieStore.get).toHaveBeenCalledWith("auth-token");
    expect(mockJwtVerify).not.toHaveBeenCalled();
  });

  test("returns null when auth token cookie has no value", async () => {
    mockCookieStore.get.mockReturnValue({ name: "auth-token" });

    const result = await getSession();

    expect(result).toBeNull();
    expect(mockJwtVerify).not.toHaveBeenCalled();
  });

  test("returns null when JWT verification fails", async () => {
    mockCookieStore.get.mockReturnValue({ value: "invalid-token" });
    mockJwtVerify.mockRejectedValue(new Error("Invalid token"));

    const result = await getSession();

    expect(result).toBeNull();
    expect(mockJwtVerify).toHaveBeenCalledWith(
      "invalid-token",
      expect.any(Object)
    );
  });

  test("returns null when JWT is expired", async () => {
    mockCookieStore.get.mockReturnValue({ value: "expired-token" });
    mockJwtVerify.mockRejectedValue(new Error("Token expired"));

    const result = await getSession();

    expect(result).toBeNull();
  });

  test("returns session payload when JWT verification succeeds", async () => {
    const mockPayload = {
      userId: "user-123",
      email: "test@example.com",
      expiresAt: new Date("2025-12-31"),
    };

    mockCookieStore.get.mockReturnValue({ value: "valid-token" });
    mockJwtVerify.mockResolvedValue({
      payload: mockPayload,
      protectedHeader: { alg: "HS256" },
    } as any);

    const result = await getSession();

    expect(result).toEqual(mockPayload);
    expect(mockJwtVerify).toHaveBeenCalledWith(
      "valid-token",
      expect.any(Object)
    );
  });

  test("returns session with correct userId", async () => {
    const mockPayload = {
      userId: "user-456",
      email: "admin@example.com",
      expiresAt: new Date("2025-12-31"),
    };

    mockCookieStore.get.mockReturnValue({ value: "valid-token" });
    mockJwtVerify.mockResolvedValue({
      payload: mockPayload,
      protectedHeader: { alg: "HS256" },
    } as any);

    const result = await getSession();

    expect(result?.userId).toBe("user-456");
  });

  test("returns session with correct email", async () => {
    const mockPayload = {
      userId: "user-789",
      email: "user@test.org",
      expiresAt: new Date("2025-12-31"),
    };

    mockCookieStore.get.mockReturnValue({ value: "valid-token" });
    mockJwtVerify.mockResolvedValue({
      payload: mockPayload,
      protectedHeader: { alg: "HS256" },
    } as any);

    const result = await getSession();

    expect(result?.email).toBe("user@test.org");
  });

  test("returns session with correct expiresAt date", async () => {
    const expiresAt = new Date("2026-01-15T12:00:00Z");
    const mockPayload = {
      userId: "user-999",
      email: "date@example.com",
      expiresAt,
    };

    mockCookieStore.get.mockReturnValue({ value: "valid-token" });
    mockJwtVerify.mockResolvedValue({
      payload: mockPayload,
      protectedHeader: { alg: "HS256" },
    } as any);

    const result = await getSession();

    expect(result?.expiresAt).toEqual(expiresAt);
  });

  test("handles multiple sequential calls correctly", async () => {
    const mockPayload1 = {
      userId: "user-1",
      email: "user1@example.com",
      expiresAt: new Date("2025-12-31"),
    };

    const mockPayload2 = {
      userId: "user-2",
      email: "user2@example.com",
      expiresAt: new Date("2026-01-01"),
    };

    // First call - valid token
    mockCookieStore.get.mockReturnValueOnce({ value: "token-1" });
    mockJwtVerify.mockResolvedValueOnce({
      payload: mockPayload1,
      protectedHeader: { alg: "HS256" },
    } as any);

    const result1 = await getSession();
    expect(result1).toEqual(mockPayload1);

    // Second call - different valid token
    mockCookieStore.get.mockReturnValueOnce({ value: "token-2" });
    mockJwtVerify.mockResolvedValueOnce({
      payload: mockPayload2,
      protectedHeader: { alg: "HS256" },
    } as any);

    const result2 = await getSession();
    expect(result2).toEqual(mockPayload2);
  });

  test("handles JWT verification with malformed token gracefully", async () => {
    mockCookieStore.get.mockReturnValue({ value: "malformed.token.here" });
    mockJwtVerify.mockRejectedValue(new Error("Malformed JWT"));

    const result = await getSession();

    expect(result).toBeNull();
  });

  test("handles JWT verification with signature mismatch", async () => {
    mockCookieStore.get.mockReturnValue({ value: "tampered-token" });
    mockJwtVerify.mockRejectedValue(new Error("Signature verification failed"));

    const result = await getSession();

    expect(result).toBeNull();
  });

  test("uses JWT secret for verification", async () => {
    const mockPayload = {
      userId: "user-123",
      email: "test@example.com",
      expiresAt: new Date("2025-12-31"),
    };

    mockCookieStore.get.mockReturnValue({ value: "valid-token" });
    mockJwtVerify.mockResolvedValue({
      payload: mockPayload,
      protectedHeader: { alg: "HS256" },
    } as any);

    await getSession();

    // Verify that jwtVerify was called with the token and secret (as Object)
    expect(mockJwtVerify).toHaveBeenCalledWith("valid-token", expect.any(Object));
    expect(mockJwtVerify).toHaveBeenCalledTimes(1);
  });
});

describe("deleteSession", () => {
  let mockCookieStore: {
    set: ReturnType<typeof vi.fn>;
    get: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vi.clearAllMocks();

    // Setup cookie store mock
    mockCookieStore = {
      set: vi.fn(),
      get: vi.fn(),
      delete: vi.fn(),
    };
    mockCookies.mockResolvedValue(mockCookieStore as any);
  });

  test("deletes the auth token cookie", async () => {
    await deleteSession();

    expect(mockCookieStore.delete).toHaveBeenCalledTimes(1);
  });

  test("deletes cookie with correct name", async () => {
    await deleteSession();

    expect(mockCookieStore.delete).toHaveBeenCalledWith("auth-token");
  });

  test("calls cookies() to get cookie store", async () => {
    await deleteSession();

    expect(mockCookies).toHaveBeenCalledTimes(1);
  });

  test("handles multiple sequential calls correctly", async () => {
    await deleteSession();
    await deleteSession();
    await deleteSession();

    expect(mockCookieStore.delete).toHaveBeenCalledTimes(3);
    expect(mockCookieStore.delete).toHaveBeenNthCalledWith(1, "auth-token");
    expect(mockCookieStore.delete).toHaveBeenNthCalledWith(2, "auth-token");
    expect(mockCookieStore.delete).toHaveBeenNthCalledWith(3, "auth-token");
  });

  test("completes without errors", async () => {
    await expect(deleteSession()).resolves.toBeUndefined();
  });

  test("does not call set or get on cookie store", async () => {
    await deleteSession();

    expect(mockCookieStore.set).not.toHaveBeenCalled();
    expect(mockCookieStore.get).not.toHaveBeenCalled();
  });

  test("works correctly even if cookie does not exist", async () => {
    mockCookieStore.delete.mockImplementation(() => {});

    await expect(deleteSession()).resolves.toBeUndefined();
    expect(mockCookieStore.delete).toHaveBeenCalledWith("auth-token");
  });

  test("handles cookie store delete errors gracefully", async () => {
    mockCookieStore.delete.mockImplementation(() => {
      throw new Error("Cookie deletion failed");
    });

    await expect(deleteSession()).rejects.toThrow("Cookie deletion failed");
  });
});
