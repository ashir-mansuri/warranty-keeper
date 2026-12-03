# Setting up the online features

This guide walks you through **your part** of switching on the online features of Warranty Keeper. You only click, copy and paste. There's nothing to install on your computer.

The app keeps working without any of this. Each part switches on one more feature, so you can stop after any part.

| Part | What it switches on | Needs | Time |
|---|---|---|---|
| A | Family sharing: everyone in the home sees the same items on their own phone | A free Supabase account | 20 min |
| B | Phone reminders on the morning something needs attention | Part A | 15 min |
| C | Email bills to the app from Gmail | Part A, Gmail | 15 min |
| D | Automatic backup to your Google Drive | A Google account (works without Part A) | 15 min |

**Your app address** is your GitHub Pages link, for example `https://ashir-mansuri.github.io/warranty-keeper/`. Wherever this guide says *your app*, open that link.

**The setup helper** is at your app address plus `setup.html`, for example `https://ashir-mansuri.github.io/warranty-keeper/setup.html`. It makes the keys you need and checks your work. After each part, open it and click **Check now**.

> **Two things never go in `config.js` or anywhere on GitHub:** the Supabase **secret** key and the notification **private** key. They go only into Supabase's *Secrets* screen. Everything that goes into `config.js` is safe to publish.

Websites change their buttons from time to time. If a name below doesn't match exactly, look for the closest one.

---

## Before you start: upload the new files

1. Unzip `warranty-keeper.zip`.
2. Open your `warranty-keeper` repository on GitHub and click **Add file → Upload files**.
3. Drag in **everything** from the unzipped folder: `index.html`, `config.js`, `setup.html`, `sw.js`, `manifest.webmanifest`, `README.md`, `SETUP-ONLINE.md` and the folders `icons`, `supabase` and `google-apps-script`. Click **Commit changes**.
4. Wait two minutes, then open your app and reload it once.

---

## Part A: Family sharing (Supabase)

Supabase is a free online service that stores the shared items and bills. Your data stays in **your own** Supabase project.

### A1. Create a Supabase project
1. Go to **supabase.com** and click **Start your project**. Signing in with GitHub is easiest.
2. Click **New project**.
3. Fill in:
   - **Name:** `warranty-keeper`
   - **Database password:** click **Generate a password**, then save it somewhere safe, such as your password manager. You rarely need it, but keep it.
   - **Region:** the one closest to you (in India, choose **Mumbai**).
   - **Plan:** Free.
4. Click **Create new project** and wait about two minutes until it says the project is ready.

### A2. Create the database tables
1. In the left menu, click **SQL Editor**.
2. Click **+ New query**.
3. On GitHub, open `supabase/schema.sql` in your repository. Click the **Copy raw file** button (two overlapping squares) at the top right of the file.
4. Paste it into the Supabase query box and click **Run**.
5. You should see **Success. No rows returned**. If you see an error, run it once more. It's safe to run again.

### A3. Turn off email confirmation
Supabase's free email sender only delivers to the project owner, so sign-up emails wouldn't reach your family. Turn confirmation off instead:

1. In the left menu, click **Authentication**, then **Sign In / Providers**.
2. Make sure **Allow new users to sign up** is on.
3. Open **Email**. Keep **Enable Email provider** on, turn **Confirm email** **off**, then click **Save**.

### A4. Copy your two connection values
1. Click the **gear icon (Project Settings)**, then **API Keys**.
2. Copy the **Publishable key**. It starts with `sb_publishable_`. If you only see older keys, click **Create new API keys** first.
   *Don't copy the Secret key.*
3. Find your **Project URL**. It looks like `https://abcdefghijkl.supabase.co`. It's under **Project Settings → Data API**, or behind the **Connect** button at the top of the dashboard.

### A5. Put them in config.js
1. On GitHub, open `config.js` in your repository and click the **pencil icon (Edit)**.
2. Paste between the quotes:
   ```js
   supabaseUrl: 'https://abcdefghijkl.supabase.co',
   supabaseKey: 'sb_publishable_xxxxxxxxxxxx',
   ```
3. Click **Commit changes**, then **Commit changes** again.
4. Wait two minutes. Open `setup.html` and click **Check now**. Part A items should show ✓ (the functions for parts B and C will show ✗ for now; that's expected).

### A6. Start your home and invite family
1. Open your app and reload it. A **cloud button** appears at the top.
2. Tap the cloud, enter your email and a password, and tap **Create account**.
3. Under **Start a home**, enter a home name and your name, then tap **Start home**. The items on this device are copied into the home. Sample items stay only on your device.
4. You'll see a **join code** of 10 letters and numbers, like `ABCDE-FGH23`. Send it to your family together with your app address.
5. Each family member opens the app on their phone, taps the cloud, taps **Create account** with their own email and password, then uses **Join a home** with the code.
6. **When everyone has an account, close the door to strangers.** In Supabase, open **Authentication → Sign In / Providers**, switch off **Allow new users to sign up**, and click **Save**. Everyone who already has an account can still sign in. To add someone later, switch it on, let them create their account, then switch it off again.

Everyone now sees the same items. Changes appear on the other phones within seconds when the app is open, and otherwise the next time they open it.

---

## Part B: Phone reminders

### B1. Make the keys
1. Open `setup.html` and click **Make notification keys**.
2. Keep that page open. You'll copy from it in the next steps.

### B2. Put the public key in config.js
1. On GitHub, edit `config.js` and paste the **public key** into `vapidPublicKey: ''`.
2. Click **Commit changes**.

### B3. Add the secrets in Supabase
1. In Supabase, click **Edge Functions** in the left menu, then **Secrets**.
2. Add these three. Type the name exactly as shown, paste the value, and click **Save** after each:

   | Name | Value |
   |---|---|
   | `VAPID_PRIVATE_KEY` | The whole **private key** from `setup.html`, starting with `{` and ending with `}` |
   | `VAPID_CONTACT` | `mailto:` followed by your email, for example `mailto:you@gmail.com` |
   | `CRON_SECRET` | On `setup.html`, click **Make cron secret and SQL**, then copy the **cron secret** |

### B4. Add the reminder function
1. In Supabase, open **Edge Functions** and click **Deploy a new function → Via Editor**.
2. Delete the example code in the editor.
3. On GitHub, open `supabase/functions/send-reminders/index.ts`, click **Copy raw file**, and paste it into the editor.
4. Name the function exactly `send-reminders` and click **Deploy function**. Wait until it says it's deployed.
5. Open the function's **Details** (or **Settings**) and turn **Verify JWT** (also called *Enforce JWT verification*) **off**, then save. The function checks access itself.

### B5. Switch on scheduled jobs
1. In Supabase, open **Database → Extensions**.
2. Search for `pg_cron` and switch it on. Then search for `pg_net` and switch it on.

### B6. Schedule the morning run
1. On `setup.html`, copy the **SQL** under *Daily reminder job*. It was made together with your cron secret in B3, so they match.
2. In Supabase, open **SQL Editor → + New query**, paste it and click **Run**.

Reminders now go out every morning at 9:00 India time when something needs attention.

### B7. Turn reminders on, on each phone
- **Android (Chrome):** open your app, tap the browser menu and choose **Install app** (recommended). In the app, tap the cloud, then **Turn on reminders** and **Allow**. Then tap **Send a test**.
- **iPhone or iPad:** open your app in **Safari**, tap **Share → Add to Home Screen**, then open the app **from the Home Screen icon**. Tap the cloud, then **Turn on reminders** and **Allow**. Then tap **Send a test**. *(Apple only allows web app reminders for apps added to the Home Screen.)*
- **Computer:** tap the cloud, then **Turn on reminders**.

Each family member does this on their own phone.

---

## Part C: Email bills to the app (Gmail)

### C1. Add the email function
Do the same as **B4**, but use `supabase/functions/email-inbox/index.ts` and name it exactly `email-inbox`. Turn **Verify JWT off**.

### C2. Get your email key
In the app, tap the cloud, then under **Email bills to the app** tap **Show my email key**. Keep this open. You'll copy the **key** and the **function address** in the next step.

> Each family member who wants this gets their own key and their own Gmail script.

### C3. Add the Gmail script
1. Go to **script.google.com**, signed in with the Gmail account that receives your bills. Click **New project**.
2. Click **Untitled project** at the top and rename it `Warranty Keeper email`.
3. Delete everything in the editor. On GitHub, open `google-apps-script/Code.gs`, click **Copy raw file** and paste it in.
4. Replace `PASTE-THE-FUNCTION-ADDRESS-HERE` with your **function address** and `PASTE-YOUR-EMAIL-KEY-HERE` with your **email key**. Keep the quotes.
5. Click the **Save** (disk) icon.
6. In the function list at the top, choose **setUp** and click **Run**.
7. Google asks for permission: click **Review permissions**, choose your account, then **Advanced → Go to Warranty Keeper email (unsafe)** and **Allow**. It says *unsafe* only because Google hasn't reviewed your own private script.
8. The log at the bottom should end with **Done**.

### C4. Send bills to the app
- **By hand:** open an order or bill email in Gmail, tap the **label icon**, choose **Warranty Keeper** and apply it.
- **Automatically (optional):** in Gmail, open the search options (the slider icon in the search box), put the shop's order email in **From**, for example `auto-confirm@amazon.in`, click **Create filter**, tick **Apply the label → Warranty Keeper**, and click **Create filter**.

Within about 15 minutes, the app shows **A bill arrived by email → Review**. Tap **Add as item**, check the filled-in details, and save. The email gets the label *Warranty Keeper added* so it isn't sent twice.

---

## Part D: Google Drive backup

### D1. Create a Google Cloud project
1. Go to **console.cloud.google.com** and sign in.
2. Click the project picker at the top, then **New project**. Name it `Warranty Keeper` and click **Create**. Make sure it's selected afterwards.

### D2. Turn on Google Drive
In the search bar at the top, search for **Google Drive API**, open it and click **Enable**.

### D3. Set up sign-in
1. Search for **Google Auth Platform** (older screens call it *OAuth consent screen*) and click **Get started**.
2. **App name:** `Warranty Keeper`. **User support email:** your email.
3. **Audience:** choose **External**.
4. **Contact information:** your email. Agree to the policy and click **Create**.

### D4. Allow your family
1. Open **Audience**. Under **Test users**, click **Add users**.
2. Add your Gmail address and those of family members who will use Drive backup, then click **Save**.

This keeps the app private to these people, so Google doesn't need to review it.

### D5. Create the client ID
1. Open **Clients** and click **Create client**.
2. **Application type:** Web application. **Name:** `Warranty Keeper`.
3. Under **Authorized JavaScript origins**, click **Add URI** and enter only the start of your address, with no slash at the end and no folder name, for example `https://ashir-mansuri.github.io`.
4. Click **Create** and copy the **Client ID**. It ends with `.apps.googleusercontent.com`.

### D6. Put it in config.js
On GitHub, edit `config.js`, paste the Client ID into `googleClientId: ''`, and click **Commit changes**.

### D7. Connect
1. In the app, tap the cloud. Under **Google Drive backup**, tap **Connect and back up**.
2. Choose your Google account. If you see **Google hasn't verified this app**, click **Continue**.
3. Allow access to the files this app creates. It can't see your other Drive files.

A **Warranty Keeper** folder appears in your Drive with `Warranty Keeper backup.json`. While the app is open, it updates about 30 seconds after each change. Now and then Google asks you to tap **Back up now** to sign in again.

---

## Keeping it running

- **Free limits:** Supabase's free plan includes 1 GB for bills and photos and 500 MB of data, which is plenty for a household.
- **Pausing:** Supabase pauses free projects after 7 days without activity. The morning reminder job (Part B) keeps it active. If it does pause, Supabase emails you; open the project and click **Restore**. Your data is kept.
- **Forgot a password:** password reset emails don't work with the free email setup. On `setup.html`, use **Reset a family member's password** and run the SQL it makes in the SQL Editor.
- **Remove someone from the home:** in Supabase, open **Table Editor → household_members** and delete their row. Then in the app, tap **New code**, so the old join code stops working.
- **Updating the app later:** upload the new files, and in `sw.js` change `const VERSION = 'wk-v8'` to the next number. If `supabase/schema.sql` changed, paste all of it into the **SQL Editor** again and click **Run** (it's safe to run again and keeps your data). To update a function, open it in **Edge Functions**, paste the new code and deploy.
- **Leak check:** if you ever pasted the Supabase secret key or the private notification key anywhere public, delete that key in Supabase (**API Keys**) or make new notification keys (B1 to B3), and have everyone turn reminders off and on again.

## If something doesn't work

| What you see | What to do |
|---|---|
| "Too many wrong codes" | Someone typed a wrong join code 10 times. Wait an hour, then type it again carefully (the dash and capital letters don't matter). |
| "New accounts are switched off" | Switch on **Allow new users to sign up** (A6 step 6), create the account, then switch it off again. |
| No cloud button in the app | `config.js` isn't uploaded or values are empty. Check it on GitHub, wait two minutes, reload. |
| "The database isn't set up yet" | Run `supabase/schema.sql` again (A2). |
| "Email confirmation" message when creating an account | Turn **Confirm email** off (A3), then sign in. |
| "That email and password don't match" | Check the password. To reset it, use the tool on `setup.html`. |
| A function shows ✗ on `setup.html` | Check its exact name, that it's deployed, and that **Verify JWT** is off. |
| "Send a test" says no device got it | Tap **Turn off**, then **Turn on reminders** again. On iPhone, open the app from the Home Screen icon. |
| Reminders never arrive in the morning | Check B3 (all three secrets), B5 and B6. In Supabase, open **Integrations → Cron → Jobs** and look at the job's history. |
| Emails don't arrive in the app | In script.google.com, open **Executions** and look for errors. Check the address and key in the script (C3). |
| Google Drive: "redirect" or "origin" error | The address in D5 must exactly match the start of your app address, with no slash at the end. |
| Google Drive: "access blocked" | Add that Gmail address as a test user (D4). |
