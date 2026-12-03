// Warranty Keeper settings for the online features.
// Leave everything empty to use the app on its own, with no account and nothing online.
// Fill these in by following SETUP-ONLINE.md. Edit this file on GitHub, then click "Commit changes".
// These values are safe to publish: your data is protected by sign-in and the database rules.
window.WK_CONFIG = {
  // Part A: from Supabase > Project Settings > API Keys (and the Project URL)
  supabaseUrl: '',          // looks like https://abcdefghijklmnop.supabase.co
  supabaseKey: '',          // the publishable key, starts with sb_publishable_

  // Part B: the public key made on setup.html, for phone reminders
  vapidPublicKey: '',       // a long code that starts with B

  // Part D: from Google Cloud, for Google Drive backup
  googleClientId: '',       // ends with .apps.googleusercontent.com
};
