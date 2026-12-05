import { describe, expect, it, vi } from "vitest";
import {
  fetchPublicDemoPosts,
  PUBLIC_DEMO_API_URL,
  PUBLIC_DEMO_CACHE_KEY,
  type PublicDemoPost,
} from "./publicDemoFeedService";

const posts: PublicDemoPost[] = [
  { userId: 1, id: 1, title: "First update", body: "First body" },
  { userId: 1, id: 2, title: "Second update", body: "Second body" },
  { userId: 1, id: 3, title: "Third update", body: "Third body" },
];

const createResponse = (payload: unknown, status = 200) =>
  new Response(JSON.stringify(payload), { status });

describe("fetchPublicDemoPosts", () => {
  it("fetches public placeholder posts and stores only those posts in tab storage", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(createResponse(posts));
    const storage = { setItem: vi.fn() };
    const signal = new AbortController().signal;

    await expect(fetchPublicDemoPosts(fetcher, storage, signal)).resolves.toEqual(posts);
    expect(fetcher).toHaveBeenCalledWith(PUBLIC_DEMO_API_URL, {
      headers: { Accept: "application/json" },
      signal,
    });
    expect(storage.setItem).toHaveBeenCalledWith(PUBLIC_DEMO_CACHE_KEY, JSON.stringify(posts));
  });

  it("surfaces API status failures without writing storage", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(createResponse({}, 503));
    const storage = { setItem: vi.fn() };

    await expect(fetchPublicDemoPosts(fetcher, storage)).rejects.toThrow("HTTP 503");
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("rejects malformed response shapes", async () => {
    const storage = { setItem: vi.fn() };
    const invalidPosts: unknown[] = [
      null,
      "not a post",
      { userId: "1", id: 1, title: "title", body: "body" },
      { userId: 1, id: "1", title: "title", body: "body" },
      { userId: 1, id: 1, title: 2, body: "body" },
      { userId: 1, id: 1, title: "title", body: null },
    ];

    for (const payload of [null, ...invalidPosts.map((post) => [post])]) {
      const fetcher = vi.fn<typeof fetch>().mockResolvedValue(createResponse(payload));
      await expect(fetchPublicDemoPosts(fetcher, storage))
        .rejects.toThrow("invalid response");
    }
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("propagates tab storage failures instead of hiding them", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(createResponse(posts));
    const storage = {
      setItem: vi.fn(() => {
        throw new Error("Storage is unavailable.");
      }),
    };

    await expect(fetchPublicDemoPosts(fetcher, storage)).rejects.toThrow("Storage is unavailable.");
  });

  it("allows an empty public feed and caches the empty response", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(createResponse([]));
    const storage = { setItem: vi.fn() };

    await expect(fetchPublicDemoPosts(fetcher, storage)).resolves.toEqual([]);
    expect(storage.setItem).toHaveBeenCalledWith(PUBLIC_DEMO_CACHE_KEY, "[]");
  });
});
