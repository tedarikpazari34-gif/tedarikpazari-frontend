export async function openVerificationDocument(
  apiBase: string,
  endpoint: string,
  failureMessage: string,
): Promise<void> {
  const token = localStorage.getItem("token");

  if (!token) {
    window.alert(failureMessage);
    return;
  }

  const tab = window.open("about:blank", "_blank");

  if (!tab) {
    window.alert(failureMessage);
    return;
  }

  tab.opener = null;

  try {
    const response = await fetch(`${apiBase}${endpoint}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data: unknown = await response.json().catch(() => null);

    if (
      !response.ok ||
      !data ||
      typeof data !== "object" ||
      !("url" in data) ||
      typeof data.url !== "string"
    ) {
      throw new Error("Document access failed");
    }

    const url = new URL(data.url);

    if (
      url.protocol !== "https:" ||
      !["api.cloudinary.com", "res.cloudinary.com"].includes(url.hostname) ||
      url.username ||
      url.password ||
      url.port
    ) {
      throw new Error("Invalid document URL");
    }

    if (tab.closed) {
      throw new Error("Document tab closed");
    }

    tab.location.replace(url.href);
  } catch {
    if (!tab.closed) tab.close();
    window.alert(failureMessage);
  }
}
