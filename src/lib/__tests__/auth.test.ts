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

import { createSession } from "@/lib/auth";
import { cookies } from "next/headers";
import { SignJWT } from "jose";

// Get mocked functions
const mockCookies = vi.mocked(cookies);
const mockSignJWT = vi.mocked(SignJWT);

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
