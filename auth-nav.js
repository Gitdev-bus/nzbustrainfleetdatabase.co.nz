import { supabase } from "./supabase-client.js";

// Keep the navigation consistent with the current login session on every page.
function updateAccountNavigation(session) {
  const nav = document.querySelector(".navlinks");
  if (!nav) return;

  const signInLink = [...nav.querySelectorAll("a")].find(link =>
    /\/sign-in\/?(?:\?|$)/.test(new URL(link.href, window.location.href).pathname)
  );
  const signUpLink = [...nav.querySelectorAll("a")].find(link =>
    /\/sign-up\/?(?:\?|$)/.test(new URL(link.href, window.location.href).pathname)
  );

  if (session) {
    if (signInLink) {
      signInLink.href = new URL("../account/", import.meta.url).href;
      signInLink.textContent = "My Account";
      signInLink.setAttribute("aria-label", "Open your account");
    } else {
      const accountLink = document.createElement("a");
      accountLink.href = new URL("../account/", import.meta.url).href;
      accountLink.textContent = "My Account";
      accountLink.setAttribute("aria-label", "Open your account");
      nav.appendChild(accountLink);
    }
    signUpLink?.remove();
  } else if (signInLink) {
    signInLink.href = new URL("../sign-in/", import.meta.url).href;
    signInLink.textContent = "Sign In";
    signInLink.removeAttribute("aria-label");
    if (signUpLink && !signUpLink.isConnected) nav.appendChild(signUpLink);
  }
}

const { data } = await supabase.auth.getSession();
updateAccountNavigation(data.session);
supabase.auth.onAuthStateChange((_event, session) => {
  updateAccountNavigation(session);
});
