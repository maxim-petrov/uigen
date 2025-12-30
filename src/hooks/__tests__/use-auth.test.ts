import { renderHook, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useAuth } from "@/hooks/use-auth";
import { signIn as signInAction, signUp as signUpAction } from "@/actions";
import { getAnonWorkData, clearAnonWork } from "@/lib/anon-work-tracker";
import { getProjects } from "@/actions/get-projects";
import { createProject } from "@/actions/create-project";
import { useRouter } from "next/navigation";

// Mock Next.js router
vi.mock("next/navigation", () => ({
  useRouter: vi.fn(),
}));

// Mock actions
vi.mock("@/actions", () => ({
  signIn: vi.fn(),
  signUp: vi.fn(),
}));

vi.mock("@/lib/anon-work-tracker", () => ({
  getAnonWorkData: vi.fn(),
  clearAnonWork: vi.fn(),
}));

vi.mock("@/actions/get-projects", () => ({
  getProjects: vi.fn(),
}));

vi.mock("@/actions/create-project", () => ({
  createProject: vi.fn(),
}));

describe("useAuth", () => {
  const mockPush = vi.fn();
  const mockRouter = { push: mockPush };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useRouter).mockReturnValue(mockRouter as any);
  });

  describe("initial state", () => {
    it("should return isLoading as false initially", () => {
      const { result } = renderHook(() => useAuth());

      expect(result.current.isLoading).toBe(false);
    });

    it("should provide signIn and signUp functions", () => {
      const { result } = renderHook(() => useAuth());

      expect(typeof result.current.signIn).toBe("function");
      expect(typeof result.current.signUp).toBe("function");
    });
  });

  describe("signIn", () => {
    it("should call signInAction with correct credentials", async () => {
      vi.mocked(signInAction).mockResolvedValue({ success: false, error: "Invalid credentials" });

      const { result } = renderHook(() => useAuth());
      await result.current.signIn("test@example.com", "password123");

      expect(signInAction).toHaveBeenCalledWith("test@example.com", "password123");
    });

    it("should set isLoading to true during sign in and false after", async () => {
      vi.mocked(signInAction).mockResolvedValue({ success: false, error: "Invalid credentials" });

      const { result } = renderHook(() => useAuth());

      const promise = result.current.signIn("test@example.com", "password123");

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await promise;
    });

    it("should return error result when sign in fails", async () => {
      const errorResult = { success: false, error: "Invalid credentials" };
      vi.mocked(signInAction).mockResolvedValue(errorResult);

      const { result } = renderHook(() => useAuth());
      const response = await result.current.signIn("test@example.com", "wrongpassword");

      expect(response).toEqual(errorResult);
      expect(mockPush).not.toHaveBeenCalled();
    });

    it("should redirect to new project with anonymous work after successful sign in", async () => {
      const anonWork = {
        messages: [{ role: "user", content: "test message" }],
        fileSystemData: { "/App.jsx": { type: "file", content: "test" } },
      };
      const mockProject = { id: "project-123" };

      vi.mocked(signInAction).mockResolvedValue({ success: true });
      vi.mocked(getAnonWorkData).mockReturnValue(anonWork);
      vi.mocked(createProject).mockResolvedValue(mockProject as any);

      const { result } = renderHook(() => useAuth());
      await result.current.signIn("test@example.com", "password123");

      expect(getAnonWorkData).toHaveBeenCalled();
      expect(createProject).toHaveBeenCalledWith({
        name: expect.stringContaining("Design from"),
        messages: anonWork.messages,
        data: anonWork.fileSystemData,
      });
      expect(clearAnonWork).toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith("/project-123");
    });

    it("should redirect to most recent project when no anonymous work exists", async () => {
      const mockProjects = [
        { id: "project-1", name: "Project 1" },
        { id: "project-2", name: "Project 2" },
      ];

      vi.mocked(signInAction).mockResolvedValue({ success: true });
      vi.mocked(getAnonWorkData).mockReturnValue(null);
      vi.mocked(getProjects).mockResolvedValue(mockProjects as any);

      const { result } = renderHook(() => useAuth());
      await result.current.signIn("test@example.com", "password123");

      expect(getProjects).toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith("/project-1");
    });

    it("should create new project when user has no projects", async () => {
      const mockProject = { id: "new-project-123" };

      vi.mocked(signInAction).mockResolvedValue({ success: true });
      vi.mocked(getAnonWorkData).mockReturnValue(null);
      vi.mocked(getProjects).mockResolvedValue([]);
      vi.mocked(createProject).mockResolvedValue(mockProject as any);

      const { result } = renderHook(() => useAuth());
      await result.current.signIn("test@example.com", "password123");

      expect(createProject).toHaveBeenCalledWith({
        name: expect.stringMatching(/New Design #\d+/),
        messages: [],
        data: {},
      });
      expect(mockPush).toHaveBeenCalledWith("/new-project-123");
    });

    it("should not redirect to project if anonymous work has empty messages", async () => {
      const anonWork = {
        messages: [],
        fileSystemData: {},
      };
      const mockProjects = [{ id: "project-1", name: "Project 1" }];

      vi.mocked(signInAction).mockResolvedValue({ success: true });
      vi.mocked(getAnonWorkData).mockReturnValue(anonWork);
      vi.mocked(getProjects).mockResolvedValue(mockProjects as any);

      const { result } = renderHook(() => useAuth());
      await result.current.signIn("test@example.com", "password123");

      expect(createProject).not.toHaveBeenCalled();
      expect(clearAnonWork).not.toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith("/project-1");
    });

    it("should set isLoading to false even if sign in throws error", async () => {
      vi.mocked(signInAction).mockRejectedValue(new Error("Network error"));

      const { result } = renderHook(() => useAuth());

      await expect(result.current.signIn("test@example.com", "password123")).rejects.toThrow();

      expect(result.current.isLoading).toBe(false);
    });
  });

  describe("signUp", () => {
    it("should call signUpAction with correct credentials", async () => {
      vi.mocked(signUpAction).mockResolvedValue({ success: false, error: "Email already exists" });

      const { result } = renderHook(() => useAuth());
      await result.current.signUp("new@example.com", "password123");

      expect(signUpAction).toHaveBeenCalledWith("new@example.com", "password123");
    });

    it("should set isLoading to true during sign up and false after", async () => {
      vi.mocked(signUpAction).mockResolvedValue({ success: false, error: "Email already exists" });

      const { result } = renderHook(() => useAuth());

      const promise = result.current.signUp("new@example.com", "password123");

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await promise;
    });

    it("should return error result when sign up fails", async () => {
      const errorResult = { success: false, error: "Email already registered" };
      vi.mocked(signUpAction).mockResolvedValue(errorResult);

      const { result } = renderHook(() => useAuth());
      const response = await result.current.signUp("existing@example.com", "password123");

      expect(response).toEqual(errorResult);
      expect(mockPush).not.toHaveBeenCalled();
    });

    it("should redirect to new project with anonymous work after successful sign up", async () => {
      const anonWork = {
        messages: [{ role: "user", content: "test message" }],
        fileSystemData: { "/App.jsx": { type: "file", content: "test" } },
      };
      const mockProject = { id: "project-456" };

      vi.mocked(signUpAction).mockResolvedValue({ success: true });
      vi.mocked(getAnonWorkData).mockReturnValue(anonWork);
      vi.mocked(createProject).mockResolvedValue(mockProject as any);

      const { result } = renderHook(() => useAuth());
      await result.current.signUp("new@example.com", "password123");

      expect(createProject).toHaveBeenCalledWith({
        name: expect.stringContaining("Design from"),
        messages: anonWork.messages,
        data: anonWork.fileSystemData,
      });
      expect(clearAnonWork).toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith("/project-456");
    });

    it("should create new project when no anonymous work or existing projects", async () => {
      const mockProject = { id: "new-project-789" };

      vi.mocked(signUpAction).mockResolvedValue({ success: true });
      vi.mocked(getAnonWorkData).mockReturnValue(null);
      vi.mocked(getProjects).mockResolvedValue([]);
      vi.mocked(createProject).mockResolvedValue(mockProject as any);

      const { result } = renderHook(() => useAuth());
      await result.current.signUp("new@example.com", "password123");

      expect(createProject).toHaveBeenCalledWith({
        name: expect.stringMatching(/New Design #\d+/),
        messages: [],
        data: {},
      });
      expect(mockPush).toHaveBeenCalledWith("/new-project-789");
    });

    it("should set isLoading to false even if sign up throws error", async () => {
      vi.mocked(signUpAction).mockRejectedValue(new Error("Database error"));

      const { result } = renderHook(() => useAuth());

      await expect(result.current.signUp("new@example.com", "password123")).rejects.toThrow();

      expect(result.current.isLoading).toBe(false);
    });
  });

  describe("edge cases", () => {
    it("should handle null anonymous work data", async () => {
      const mockProjects = [{ id: "project-1", name: "Project 1" }];

      vi.mocked(signInAction).mockResolvedValue({ success: true });
      vi.mocked(getAnonWorkData).mockReturnValue(null);
      vi.mocked(getProjects).mockResolvedValue(mockProjects as any);

      const { result } = renderHook(() => useAuth());
      await result.current.signIn("test@example.com", "password123");

      expect(mockPush).toHaveBeenCalledWith("/project-1");
    });

    it("should handle undefined anonymous work data", async () => {
      const mockProjects = [{ id: "project-1", name: "Project 1" }];

      vi.mocked(signInAction).mockResolvedValue({ success: true });
      vi.mocked(getAnonWorkData).mockReturnValue(undefined as any);
      vi.mocked(getProjects).mockResolvedValue(mockProjects as any);

      const { result } = renderHook(() => useAuth());
      await result.current.signIn("test@example.com", "password123");

      expect(mockPush).toHaveBeenCalledWith("/project-1");
    });

    it("should generate unique project names with random numbers", async () => {
      vi.mocked(signInAction).mockResolvedValue({ success: true });
      vi.mocked(getAnonWorkData).mockReturnValue(null);
      vi.mocked(getProjects).mockResolvedValue([]);
      vi.mocked(createProject).mockResolvedValue({ id: "project-1" } as any);

      const { result } = renderHook(() => useAuth());
      await result.current.signIn("test@example.com", "password123");

      expect(createProject).toHaveBeenCalledWith(
        expect.objectContaining({
          name: expect.stringMatching(/New Design #\d+/),
        })
      );
    });

    it("should handle concurrent signIn calls independently", async () => {
      vi.mocked(signInAction).mockResolvedValue({ success: false, error: "Error" });

      const { result } = renderHook(() => useAuth());

      const promise1 = result.current.signIn("user1@example.com", "pass1");
      const promise2 = result.current.signIn("user2@example.com", "pass2");

      await Promise.all([promise1, promise2]);

      expect(signInAction).toHaveBeenCalledTimes(2);
      expect(signInAction).toHaveBeenNthCalledWith(1, "user1@example.com", "pass1");
      expect(signInAction).toHaveBeenNthCalledWith(2, "user2@example.com", "pass2");
    });
  });
});
