import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/server-auth";
import { resolvePostLoginRedirect } from "@/lib/safe-redirect";

export async function GET(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const rawCallbackUrl = request.nextUrl.searchParams.get("callbackUrl");
  const target = resolvePostLoginRedirect(session.user.role, rawCallbackUrl);
  return NextResponse.redirect(new URL(target, request.url));
}
