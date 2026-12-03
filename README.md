# Warranty Keeper

Keep every bill and warranty card in one place. See what is still covered, get help when something breaks, track repairs and regular upkeep, and get reminders before a warranty or return window ends.

**Live app:** `https://YOUR-GITHUB-USERNAME.github.io/warranty-keeper/` (replace this line with your real link after publishing)

## What it does

**Everyday**
- **Items with their bills**: name, brand, model, serial number, purchase date, price, shop, warranty length and any extended warranty, plus photos or PDFs of the bill and warranty card.
- **Read the bill for you**: take a photo of the bill and the app fills in the date, price, shop, model and serial number. Always check what it filled in.
- **Coming up**: one list of what needs attention soon, including warranties ending, return windows closing and upkeep that is due or overdue.
- **12-month calendar**: which warranties end in which month, including parts with their own warranty.
- **Search and filter** by name, brand, shop, serial number, category or warranty status.

**When something breaks**
- **"Something's not working" helper**: shows whether the item (or one of its parts) is still covered, lists what the service centre will ask for, and writes a ready-made repair request. Copy it, send it on WhatsApp or by email, or share it together with the bill.
- **Share the bill** straight to WhatsApp, email or Drive from your phone.
- **Repair and service history**: log each visit with the date, what was done, who did it, the cost and whether the warranty covered it.

**Smarter adding**
- **Fuller bill reading**: besides the date, price and shop, it picks up the brand, model, product type, warranty length and part warranties (like "compressor 10 years").
- **Paste an order email**: paste the text of an online order confirmation and the form fills itself, including the return deadline and order number.
- **Scan a barcode** on the box or serial sticker with the phone camera.
- **One bill, several items**: add a TV and its wall mount from the same bill, and each shows the other.
- **Voice search** on phones and browsers that support it.

**Ask a question**
- Type or say questions like "Is the fridge still under warranty?", "What ends this month?" or "How much did I spend on repairs this year?" and get answers from your saved items. It's built in: no internet, account or API needed.

**Complaints and decisions**
- **Complaint tracker**: save the complaint number, follow its progress (raised, technician visited, waiting for part, fixed), get follow-up reminders and a ready-made firm follow-up message.
- **Repair or replace advice** based on age, price and past repairs, with a quick check of any repair quote.

**Home inventory**
- **Item photo, room and owner**, with filters by room and person, plus **manuals and documents** and web links for each item.

**Planning ahead**
- **Parts with their own warranty**, for example a 10-year compressor or a 5-year motor.
- **Return window**: the last day to return or replace an online order.
- **Regular upkeep**: repeating jobs like changing a water filter every 6 months, with "Mark done" and repeating calendar reminders.
- **Calendar reminders** you can add to Google Calendar, Outlook or your phone.
- **Spending summary** by category and by year.

**Online (optional, see SETUP-ONLINE.md)**
- **Family sharing**: everyone in the home sees and updates the same items and bills from their own phone, with live updates.
- **Phone reminders** on the morning a warranty is about to end, a return window closes, upkeep is due or a complaint needs a follow-up.
- **Email bills to the app** by giving them a Gmail label.
- **Automatic Google Drive backup.**

**Your data and settings**
- **Backup and restore** in one file (bills included), **share the backup** to Drive or WhatsApp, **export to Excel**, and **print or save a PDF report**.
- **Dark mode**, **large text** and a choice of **currency**.
- **Install as an app** on a phone or computer. It then opens from the home screen and works without internet.

## Privacy

Without the online features, everything is stored only in your own browser on your own device: no account, no server, nothing uploaded. The bill reader and barcode scanner run inside your browser too (they download their reading tools the first time).

If you switch on the online features, shared items and bills are stored in **your own** Supabase project, protected by sign-in and database rules so only members of your home can see them. Google Drive backups go to your own Drive.

Download a backup now and then. If you clear browser data or change phones without sharing or Drive backup switched on, the backup file is how you get your items back.

## Files

| File | What it is |
|---|---|
| `index.html` | The whole app |
| `config.js` | Settings for the online features (empty means offline only) |
| `setup.html` | Setup helper: makes keys and checks the online setup |
| `manifest.webmanifest`, `icons/` | Let phones and computers install it as an app |
| `sw.js` | Lets the app open without internet and shows reminders |
| `supabase/schema.sql` | Database setup for the online features |
| `supabase/functions/` | Two small server functions: morning reminders and the email inbox |
| `google-apps-script/Code.gs` | The Gmail script that sends labelled bill emails to the app |
| `SETUP-ONLINE.md` | Step-by-step guide for switching on the online features |
| `LICENSE` | The MIT licence: the terms for using and sharing this code |

## How to publish it on GitHub Pages

1. Sign in to GitHub and create a new **public** repository named `warranty-keeper` (or open the one you already have).
2. Click **Add file → Upload files**. Drag in everything from the unzipped folder, including the `icons`, `supabase` and `google-apps-script` folders. Click **Commit changes**.
3. Go to **Settings → Pages**. Under *Build and deployment*, choose **Deploy from a branch**, pick **main** and **/ (root)**, then click **Save**.
4. After a minute or two your link appears at the top of the Pages screen.
5. Paste the link at the top of this README and in the repository's **About** box.

**When you update the app later:** in `sw.js`, change `const VERSION = 'wk-v8'` to a new name (for example `'wk-v9'`) and upload it with the new `index.html`. Installed copies then pick up the update the next time they open with internet.

## Built with

Plain HTML, CSS and JavaScript. No frameworks, no build step, no tracking. Bill reading uses [Tesseract.js](https://github.com/naptha/tesseract.js) and barcode scanning uses [barcode-detector](https://github.com/Sec-ant/barcode-detector), both loaded only when you use them. Online features use [Supabase](https://supabase.com) and [PushForge](https://github.com/draphy/pushforge). The font is [Atkinson Hyperlegible](https://fonts.google.com/specimen/Atkinson+Hyperlegible), which was designed to be easy to read.

## Licence

Warranty Keeper is free and open source under the [MIT licence](LICENSE). You can use, copy, change and share it, including in your own projects, as long as you keep the copyright notice and licence text. It comes with no warranty.

Copyright © 2026 Ashir Mansuri
