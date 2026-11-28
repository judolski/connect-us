import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "./utils/auth";

export async function middleware(request: NextRequest) {
  const token = request.headers.get("authorization");

  if (!token) {
    return NextResponse.json(
      { 
        success: false,
        error: {
          code: "AUTH_MISSING_TOKEN",
          message: "Authorization token is required"
        }
      },
      { status: 401 }
    );
  }

  const response = await verifyToken(token);

  if (response?.success) {
    const res = NextResponse.next();
    
    // Set user info in HTTP-only cookie
    res.cookies.set("user-info", JSON.stringify(response.data), {
      httpOnly: true,
      path: "/",
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 30 * 24 * 60 * 60, // 30 days
    });

    // Add caching headers for GET requests
    if (request.method === "GET") {
      res.headers.set("Cache-Control", "private, max-age=60"); // Cache for 60 seconds
    }

    return res;
  } else {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "AUTH_INVALID_TOKEN",
          message: "Token verification failed"
        }
      },
      { status: 401 }
    );
  }
}

export const config = {
  matcher: ["/api/messages/:path*", "/api/users/:path*", "/api/chats/:path*"],
};
