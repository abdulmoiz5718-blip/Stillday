(function accounts(){
  'use strict';

  const config = window.stilldayFirebaseConfig;
  let pending;
  let profile = null;
  let notify = () => {};

  function update(user) {
    const google = user?.providerData.find(provider => provider.providerId === 'google.com');
    profile = google ? {uid:user.uid, name:google.displayName?.trim() || user.displayName?.trim() || ''} : null;
    notify(profile);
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
      app,
      active: uid => !!uid && auth.currentUser?.uid === uid,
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
      case 'auth/cancelled-popup-request': return 'Sign-in cancelled. Try again when you’re ready.';
      case 'auth/popup-blocked': return 'Allow pop-ups for Stillday, then try again.';
      case 'auth/user-disabled': return 'This account is disabled. Try another Google account.';
      case 'auth/unauthorized-domain':
      case 'auth/operation-not-allowed':
      case 'auth/invalid-api-key': return 'Google sign-in isn’t available on this site yet.';
      case 'auth/network-request-failed': return 'Check your internet connection and try again.';
      case 'auth/web-storage-unsupported': return 'Allow browser storage to use Google sign-in.';
      default: return 'Couldn’t connect to Google. Please try again.';
    }
  }

  window.StilldayAccount = Object.freeze({
    get current() { return profile; },
    ready,
    message,
    subscribe(listener) { notify = listener; }
  });
})();
