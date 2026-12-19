# 0003 — Expand-Contract `installerId` Foreign Key Authorization

- **Status:** Accepted
- **Date:** 2026-12-18

## Context
Authorizing installer access via `Job.installerName === User.name` creates a collision risk if two installers in the same organization share a display name and orphans jobs if a user's name changes.

## Decision
Add a nullable `Job.installerId` FK referencing `User(id)` (`ON DELETE SET NULL`) with an Expand-Contract migration that backfills unambiguous matches while retaining `installerName` for backward compatibility and print snapshots. Authorization checks (`verifyJobAssignment`, `/install`, photo routes) require `installerId === session.user.id`.

## Consequences
- Immutable identity-based authorization with zero downtime during rolling deploys.
- Legacy unlinked rows (`installerId IS NULL`) fail closed until assigned by OPS/Admin.
