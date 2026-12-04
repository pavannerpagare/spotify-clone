// Auth screen: sign up, sign in, and continue as guest.

import { getSupabase, setSession } from "./supabase-client.js";
import { showError, showSuccess } from "./toast.js";
import { migrateLocalDataToCloud } from "./data.js";

export function showAuthScreen(onAuthSuccess) {
  const overlay = document.getElementById("authOverlay");
  overlay.classList.add("auth-visible");

  const tabs = {
    signIn: document.getElementById("authTabSignIn"),
    signUp: document.getElementById("authTabSignUp"),
  };
  const forms = {
    signIn: document.getElementById("signInForm"),
    signUp: document.getElementById("signUpForm"),
  };
  const subtitle = document.getElementById("authSubtitle");

  function switchTab(tab) {
    for (const key of Object.keys(tabs)) {
      tabs[key].classList.toggle("auth-tab-active", key === tab);
      forms[key].classList.toggle("auth-form-visible", key === tab);
    }
    subtitle.textContent =
      tab === "signIn"
        ? "Sign in to sync your music everywhere."
        : "Create a free account to save your music.";
  }

  tabs.signIn.addEventListener("click", () => switchTab("signIn"));
  tabs.signUp.addEventListener("click", () => switchTab("signUp"));

  document.getElementById("guestBtn").addEventListener("click", () => {
    overlay.classList.remove("auth-visible");
    showSuccess("Browsing as guest — data is saved on this device only.");
  });

  // Sign up
  forms.signUp.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("signUpName").value.trim();
    const email = document.getElementById("signUpEmail").value.trim();
    const password = document.getElementById("signUpPassword").value;

    if (password.length < 6) {
      showError("Password must be at least 6 characters.");
      return;
    }

    const submitBtn = forms.signUp.querySelector("button[type=submit]");
    submitBtn.disabled = true;
    submitBtn.textContent = "Creating account...";

    const supabase = getSupabase();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: name || undefined } },
    });

    submitBtn.disabled = false;
    submitBtn.textContent = "Create account";

    if (error) {
      showError(authErrorMessage(error));
      return;
    }

    if (data.session) {
      await supabase
        .from("profiles")
        .upsert({ id: data.user.id, display_name: name || "Music Lover" });
      await finishAuth(data.user, onAuthSuccess);
    } else {
      showSuccess("Account created. Please sign in.");
      switchTab("signIn");
      document.getElementById("signInEmail").value = email;
    }
  });

  // Sign in
  forms.signIn.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("signInEmail").value.trim();
    const password = document.getElementById("signInPassword").value;

    const submitBtn = forms.signIn.querySelector("button[type=submit]");
    submitBtn.disabled = true;
    submitBtn.textContent = "Signing in...";

    const { data, error } = await getSupabase().auth.signInWithPassword({
      email,
      password,
    });

    submitBtn.disabled = false;
    submitBtn.textContent = "Sign in";

    if (error) {
      showError(authErrorMessage(error));
      return;
    }

    await finishAuth(data.user, onAuthSuccess);
  });

  async function finishAuth(user, callback) {
    setSession(user);
    await migrateLocalDataToCloud();
    overlay.classList.remove("auth-visible");
    showSuccess(`Welcome, ${user.email.split("@")[0]}! Your library is synced.`);
    callback();
  }
}

function authErrorMessage(error) {
  const message = error.message || "";
  if (message.includes("Invalid login")) return "Wrong email or password.";
  if (message.includes("already registered")) return "This email already has an account. Try signing in.";
  if (message.includes("rate limit")) return "Too many attempts. Please wait a moment.";
  if (message.includes("valid email")) return "Please enter a valid email address.";
  return "Something went wrong. Please try again.";
}
