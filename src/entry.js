// Old case bookmarks and Supabase callbacks can arrive at the origin with a fragment.
const workspace =
  /^#(?:case\/|proposal\/|.*(?:access_token|error|type)=)/i.test(
    location.hash,
  ) || /[?&](code|error|token_hash)=/.test(location.search);
location.replace(
  (workspace ? "/app" : "/home") + location.search + location.hash,
);
