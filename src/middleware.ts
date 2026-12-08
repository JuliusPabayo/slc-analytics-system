import { NextRequest, NextResponse } from "next/server";
export function middleware(req: NextRequest) {
  if (!req.cookies.get("slc_session")?.value && !req.nextUrl.pathname.startsWith("/login")) {
    const url = req.nextUrl.clone(); url.pathname = "/login"; url.search = ""; return NextResponse.redirect(url);
  }
}
export const config = { matcher: ["/((?!_next|favicon.ico).*)"] };
