/**
 * Authorization and authentication utilities.
 * 
 * For now, this is a placeholder. A real implementation would check:
 * - Session tokens (from cookies or headers)
 * - User roles (admin, installer, ops)
 * - JWT claims or similar
 * 
 * TODO: Integrate with actual auth provider (e.g., Clerk, Auth0, NextAuth)
 */

import { ForbiddenError, UnauthorizedError } from "./errors";

/**
 * User role types.
 * - 'admin': Can verify and rework jobs (operations team)
 * - 'installer': Can update checks and submit jobs
 * - 'viewer': Read-only access (not yet used)
 */
export type UserRole = "admin" | "installer" | "viewer";

/**
 * User context extracted from request/session.
 */
export interface User {
  id: string;
  role: UserRole;
  name?: string;
}

/**
 * Extract current user from request context.
 * 
 * Currently returns a mock admin user for development.
 * In production, this should check:
 * - Cookie-based sessions
 * - JWT in Authorization header
 * - Server session state
 * 
 * @returns User object with role information
 * @throws UnauthorizedError if no valid session found
 */
export function getCurrentUser(): User {
  // TODO: Replace with real auth check
  // For now, return a mock admin (all operations allowed)
  // This is intentional for demo purposes.

  // When integrating real auth:
  // 1. Check for session cookie
  // 2. Verify JWT or session token
  // 3. Look up user from database
  // 4. Return role and user info

  return {
    id: "demo-admin-001",
    role: "admin",
    name: "Demo Admin",
  };
}

/**
 * Require admin role for an operation.
 * Use in server actions that modify critical data (verify, rework).
 * 
 * @throws ForbiddenError if user is not admin
 */
export function requireAdmin(): User {
  const user = getCurrentUser();
  if (user.role !== "admin") {
    throw new ForbiddenError("Only admin users can perform this action");
  }
  return user;
}

/**
 * Require installer or admin role.
 * Use in server actions for job submission and updates.
 * 
 * @throws ForbiddenError if user cannot perform installer actions
 */
export function requireInstallerOrAdmin(): User {
  const user = getCurrentUser();
  if (user.role !== "installer" && user.role !== "admin") {
    throw new ForbiddenError("Only installers and admins can perform this action");
  }
  return user;
}

/**
 * Require authenticated user (any role).
 * 
 * @throws UnauthorizedError if not authenticated
 */
export function requireAuth(): User {
  const user = getCurrentUser();
  if (!user) {
    throw new UnauthorizedError("You must be logged in");
  }
  return user;
}
