import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { HttpError } from "./errors";

export function createApiResponse<T>(
  data: T | null,
  options: { status?: number; error?: string; cacheControl?: string } = {},
) {
  const {
    status = 200,
    error,
    cacheControl = "private, no-store, max-age=0",
  } = options;

  if (error) {
    return NextResponse.json(
      { error },
      { status, headers: { "Cache-Control": cacheControl } },
    );
  }

  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": cacheControl },
  });
}

export function handleApiError(error: unknown) {
  if (error instanceof ZodError) {
    return createApiResponse(null, {
      status: 400,
      error: "Invalid request data: " + error.message,
    });
  }
  if (error instanceof HttpError) {
    return createApiResponse(null, { status: error.status, error: error.message });
  }
  if (error instanceof SyntaxError) {
    return createApiResponse(null, { status: 400, error: "Invalid request" });
  }
  if (error instanceof Error && error.message === "Unauthorized") {
    return createApiResponse(null, { status: 401, error: "Unauthorized" });
  }
  const message =
    error instanceof Error ? error.message : "Internal Server Error";
  console.error("API Error:", error);
  return createApiResponse(null, { status: 500, error: message });
}
