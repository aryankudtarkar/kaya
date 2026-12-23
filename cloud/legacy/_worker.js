// Fixed destination. Never forward API bodies or credentials to another origin.
export default {
  async fetch(request) {
    const { pathname, search } = new URL(request.url);
    const headers = {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    };
    if (
      !["GET", "HEAD"].includes(request.method) ||
      pathname.startsWith("/api/")
    ) {
      return new Response(null, { status: 410, headers });
    }
    // Browsers carry the original hash (case, proposal, or auth callback) forward.
    return new Response(null, {
      status: 302,
      headers: { ...headers, Location: "https://kayaai.pages.dev/" + search },
    });
  },
};
