(function accounts(){
  'use strict';

  const config = window.stilldayFirebaseConfig;
  const enabled = Boolean(config?.apiKey && config?.authDomain && config?.projectId && config?.appId);
  const resumeKey = 'stillday.resumeGoogleSession';
  let pending;
  let signedIn = false;
  let profile = null;
  let notify = () => {};

  // This flag only controls lazy loading. Firebase determines the signed-in user.
  function shouldResume() {
    try { return sessionStorage.getItem(resumeKey) === 'yes'; }
    catch { return false; }
  }

  function update(user) {
    const wasSignedIn = signedIn;
    signedIn = Boolean(user);
    const google = user?.providerData.find(provider => provider.providerId === 'google.com');
    const name = google?.displayName?.trim() || user?.displayName?.trim() || '';
    profile = user ? {name} : null;
    try {
      if (user) sessionStorage.setItem(resumeKey, 'yes');
      else sessionStorage.removeItem(resumeKey);
    } catch { /* A memory-only session can still work with restricted storage. */ }
    if (signedIn || wasSignedIn) notify(profile);
  }

  async function connect() {
    const [{initializeApp}, sdk] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js')
    ]);
    const app = initializeApp(config, 'stillday');
    const auth = sdk.initializeAuth(app, {
      persistence: [sdk.browserSessionPersistence, sdk.inMemoryPersistence],
      popupRedirectResolver: sdk.browserPopupRedirectResolver
    });
    await auth.authStateReady();
    sdk.onAuthStateChanged(auth, update);
    const provider = new sdk.GoogleAuthProvider();
    provider.setCustomParameters({prompt:'select_account'});
    return {
      signIn: () => sdk.signInWithPopup(auth, provider),
      signOut: () => sdk.signOut(auth)
    };
  }

  function ready() {
    if (!pending) {
      pending = connect().catch(error => {
        pending = null;
        throw error;
      });
    }
    return pending;
  }

  function message(error) {
    switch (error?.code) {
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request': return 'Sign-in cancelled. You can try again or continue as a guest.';
      case 'auth/popup-blocked': return 'Allow pop-ups for Stillday, then try again.';
      case 'auth/user-disabled': return 'This account is disabled. Try another Google account.';
      case 'auth/unauthorized-domain':
      case 'auth/operation-not-allowed':
      case 'auth/invalid-api-key': return 'Google sign-in isn’t available on this site yet. You can continue as a guest.';
      case 'auth/network-request-failed': return 'Check your internet connection and try again.';
      case 'auth/web-storage-unsupported': return 'Allow browser storage to use Google sign-in.';
      default: return 'Couldn’t connect to Google. Please try again or use guest mode.';
    }
  }

  window.StilldayAccount = Object.freeze({
    enabled,
    get current() { return profile; },
    ready,
    message,
    subscribe(listener) {
      notify = listener;
      if (enabled && shouldResume()) ready().catch(() => {
        // Never present a cached name as a verified session if the SDK failed to load.
        document.getElementById('account').title = 'Reconnect to Google to restore your session';
      });
    }
  });
})();
