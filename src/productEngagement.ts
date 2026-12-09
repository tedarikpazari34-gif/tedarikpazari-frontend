export function recordProductEngagement(
  apiUrl: string,
  productId: string,
  kind: "VIEW" | "ADD_TO_CART",
) {
  const token = localStorage.getItem("token");
  if (!token) return;

  const base = apiUrl.replace(/\/$/, "");
  void fetch(`${base}/products/${encodeURIComponent(productId)}/engagement`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ kind }),
    keepalive: true,
  }).catch(() => undefined);
}
