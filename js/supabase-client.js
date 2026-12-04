// Supabase client singleton + current-session helpers.

let client = null;
let sessionState = {
  userId: null,
  displayName: null,
};

export function getSupabase() {
  if (!client) {
    client = window.supabase.createClient(
      "https://ejjlpbajjakrzojqidvl.supabase.co",
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVqamxwYmFqamFrcnpvanFpZHZsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzODQ0MTUsImV4cCI6MjExMTk2MDQxNX0.UxlytOmgaa-NqOMyyt9BzdzK5N3bthpsSamtqwS2b7E"
    );
  }
  return client;
}

export function isSignedIn() {
  return sessionState.userId !== null;
}

export function getUserId() {
  return sessionState.userId;
}

export function getDisplayName() {
  return sessionState.displayName;
}

export function setSession(user) {
  sessionState.userId = user ? user.id : null;
  sessionState.displayName = user
    ? user.user_metadata?.display_name || user.email?.split("@")[0] || "Music Lover"
    : null;
}

export function clearSession() {
  sessionState.userId = null;
  sessionState.displayName = null;
}
