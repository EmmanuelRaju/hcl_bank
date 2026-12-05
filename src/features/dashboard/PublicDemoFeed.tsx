import { ExternalLink, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import {
  fetchPublicDemoPosts,
  PUBLIC_DEMO_API_URL,
  PUBLIC_DEMO_CACHE_KEY,
  type PublicDemoPost,
} from "../../services/publicDemoFeedService";

export function PublicDemoFeed() {
  const [posts, setPosts] = useState<PublicDemoPost[]>([]);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchPublicDemoPosts(fetch, sessionStorage, controller.signal)
      .then(setPosts)
      .catch((requestError: unknown) => {
        if (!controller.signal.aborted) {
          setError(requestError instanceof Error ? requestError.message : "The public demo feed could not be loaded.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [attempt]);

  return (
    <Card as="section" className="public-demo-feed" aria-labelledby="public-demo-feed-heading">
      <div className="public-demo-feed-header">
        <div>
          <h2 id="public-demo-feed-heading">Public demo feed</h2>
          <p>Sample posts only. No account or personal data is sent.</p>
        </div>
        <a href={PUBLIC_DEMO_API_URL} target="_blank" rel="noreferrer">
          JSONPlaceholder <ExternalLink size={14} aria-hidden="true" />
        </a>
      </div>
      <p className="public-demo-feed-storage">
        Response cache: <code>sessionStorage</code> · <code>{PUBLIC_DEMO_CACHE_KEY}</code>
      </p>
      {isLoading && <p role="status">Loading public sample posts…</p>}
      {error && (
        <div className="public-demo-feed-error" role="alert">
          <p>{error}</p>
          <Button
            size="small"
            variant="outline"
            onClick={() => {
              setError("");
              setIsLoading(true);
              setAttempt((value) => value + 1);
            }}
          >
            <RefreshCw size={14} aria-hidden="true" /> Retry
          </Button>
        </div>
      )}
      {!isLoading && !error && (
        <ul className="public-demo-feed-list">
          {posts.map((post) => (
            <li key={post.id}>
              <strong>{post.title}</strong>
              <p>{post.body}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
