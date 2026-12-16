import { supabase } from "./supabase-client.js";

// Keep the navigation consistent with the current login session on every page.
function updateAccountNavigation(session) {
  const nav = document.querySelector(".navlinks");
  if (!nav) return;

  const links = [...nav.querySelectorAll("a")];
  const getPath = link => new URL(link.href, window.location.href).pathname;
  const signInLinks = links.filter(link => /\/sign-in\/?$/.test(getPath(link)));
  const signUpLinks = links.filter(link => /\/sign-up\/?$/.test(getPath(link)));
  const accountLinks = links.filter(link => /\/account\/?$/.test(getPath(link)));

  if (session) {
    const accountLink = accountLinks[0] || signInLinks[0] || document.createElement("a");
    accountLink.href = new URL("./account/", import.meta.url).href;
    accountLink.textContent = "My Account";
    accountLink.setAttribute("aria-label", "Open your account");

    if (!accountLink.isConnected) nav.appendChild(accountLink);
    [...accountLinks, ...signInLinks].filter(link => link !== accountLink).forEach(link => link.remove());
    signUpLinks.forEach(link => link.remove());
  } else {
    const signInLink = signInLinks[0] || accountLinks[0] || document.createElement("a");
    signInLink.href = new URL("./sign-in/", import.meta.url).href;
    signInLink.textContent = "Sign In";
    signInLink.removeAttribute("aria-label");

    if (!signInLink.isConnected) nav.appendChild(signInLink);
    [...signInLinks, ...accountLinks].filter(link => link !== signInLink).forEach(link => link.remove());

    if (!signUpLinks.length) {
      const signUpLink = document.createElement("a");
      signUpLink.href = new URL("./sign-up/", import.meta.url).href;
      signUpLink.textContent = "Sign Up";
      nav.appendChild(signUpLink);
    }
  }
}

const { data } = await supabase.auth.getSession();
updateAccountNavigation(data.session);
supabase.auth.onAuthStateChange((_event, session) => {
  updateAccountNavigation(session);
});
