export type PublicDemoPost = {
  userId: number;
  id: number;
  title: string;
  body: string;
};

export const PUBLIC_DEMO_API_URL = "https://jsonplaceholder.typicode.com/posts?_limit=3";
export const PUBLIC_DEMO_CACHE_KEY = "mybank:demo:public-feed";

function isPublicDemoPost(value: unknown): value is PublicDemoPost {
  if (typeof value !== "object" || value === null) return false;
  const post = value as Record<string, unknown>;
  return typeof post.userId === "number"
    && typeof post.id === "number"
    && typeof post.title === "string"
    && typeof post.body === "string";
}

export async function fetchPublicDemoPosts(
  fetcher: typeof fetch = globalThis.fetch,
  storage: Pick<Storage, "setItem"> = globalThis.sessionStorage,
  signal?: AbortSignal,
): Promise<PublicDemoPost[]> {
  const response = await fetcher(PUBLIC_DEMO_API_URL, {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!response.ok) {
    throw new Error(`Public demo API returned HTTP ${response.status}.`);
  }

  const payload: unknown = await response.json();
  if (!Array.isArray(payload) || !payload.every(isPublicDemoPost)) {
    throw new Error("Public demo API returned an invalid response.");
  }

  const posts = payload.slice(0, 3);
  storage.setItem(PUBLIC_DEMO_CACHE_KEY, JSON.stringify(posts));
  return posts;
}
