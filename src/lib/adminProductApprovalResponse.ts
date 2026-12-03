export async function assertAdminProductApprovalResponse(
  response: Response
): Promise<void> {
  if (response.ok) return;

  const data: unknown = await response.json().catch(() => null);

  let detail: unknown;

  if (
    data !== null &&
    typeof data === "object" &&
    "message" in data
  ) {
    detail = (data as { message: unknown }).message;
  }

  const message =
    typeof detail === "string"
      ? detail.trim()
      : Array.isArray(detail)
        ? detail
            .filter(
              (item): item is string => typeof item === "string"
            )
            .join(", ")
        : "";

  throw new Error(
    message || `Sunucu hatası (HTTP ${response.status})`
  );
}
