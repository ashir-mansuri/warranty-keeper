/**
 * Warranty Keeper: sends bill and order emails from your Gmail to the app.
 *
 * How it works: any email you give the Gmail label "Warranty Keeper" is sent to the app
 * (text and PDF or photo attachments). After that, the label changes to "Warranty Keeper added".
 * In the app you then choose "Add as item" or "Dismiss".
 *
 * Setup (see SETUP-ONLINE.md, part C):
 * 1. Paste your two values below.
 * 2. Click Save, choose the function "setUp" at the top, click Run and allow access.
 */

// 1. From the app: Online features > Email bills to the app > Function address
const FUNCTION_URL = 'PASTE-THE-FUNCTION-ADDRESS-HERE';
// 2. From the app: Online features > Email bills to the app > Your email key
const EMAIL_KEY = 'PASTE-YOUR-EMAIL-KEY-HERE';

const LABEL = 'Warranty Keeper';
const DONE_LABEL = 'Warranty Keeper added';
const MAX_FILE_BYTES = 8 * 1024 * 1024;

function sendBillsToApp() {
  const label = GmailApp.getUserLabelByName(LABEL) || GmailApp.createLabel(LABEL);
  const done = GmailApp.getUserLabelByName(DONE_LABEL) || GmailApp.createLabel(DONE_LABEL);
  const threads = label.getThreads(0, 10);
  threads.forEach(function (thread) {
    const messages = thread.getMessages().map(function (m) {
      const files = m.getAttachments({ includeInlineImages: false })
        .filter(function (a) { return /^(application\/pdf|image\/(jpeg|png|webp|gif))$/.test(a.getContentType()) && a.getSize() <= MAX_FILE_BYTES; })
        .slice(0, 4)
        .map(function (a) { return { name: a.getName(), type: a.getContentType(), data: Utilities.base64Encode(a.getBytes()) }; });
      return {
        id: m.getId(),
        subject: m.getSubject(),
        from: m.getFrom(),
        date: m.getDate().toISOString(),
        body: m.getPlainBody().slice(0, 20000),
        files: files,
      };
    });
    const res = UrlFetchApp.fetch(FUNCTION_URL, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ token: EMAIL_KEY, messages: messages }),
      muteHttpExceptions: true,
    });
    if (res.getResponseCode() === 200) {
      thread.removeLabel(label);
      thread.addLabel(done);
    } else {
      console.log('Warranty Keeper said: ' + res.getResponseCode() + ' ' + res.getContentText());
    }
  });
}

// Run this once. It checks every 15 minutes from then on.
function setUp() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'sendBillsToApp') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('sendBillsToApp').timeBased().everyMinutes(15).create();
  sendBillsToApp();
  console.log('Done. Emails labelled "' + LABEL + '" will reach the app within about 15 minutes.');
}
