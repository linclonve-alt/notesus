# Annotation Notepad

A shared notepad for two people. Pick BODY PART, CLOTHING or OVERALL, pick a subcategory, write a note of at least 30 words, post it, and copy any note with one tap. Suggested notes, descriptive words and your SOP reminders are built in, and you can highlight words in any color before posting. For CLOTHING you can also pick which of the 8 reference outfits the note is about.

Plain HTML, CSS and JavaScript. No build step.

```
index.html
css/style.css
js/firebase-config.js   your Firebase keys
js/data.js              categories, reference outfits, suggestions, words, SOP
js/store.js             Firestore + this-device storage
js/app.js               the app
images/                 the 8 reference outfits
firestore.rules         paste into Firebase (step 3)
```

## Setup (one time, about 5 minutes)

### 1. Create the Firestore database
Firebase console, project **notesus-fc6c8**, then **Build > Firestore Database > Create database**. Pick any location and start in production mode.

### 2. Put the site on GitHub Pages
1. Create a repository and upload everything in this folder (keep the folder structure).
2. Repository **Settings > Pages**, set Source to **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. After a minute your site is at `https://YOUR-NAME.github.io/REPO-NAME/`.

### 3. Publish the security rules
The rules you have now (`allow read, write: if false`) block everything, so the app can't save anything. Replace them:
Firebase console, **Firestore Database > Rules**, paste the contents of `firestore.rules`, then **Publish**.

### 4. Share a room code
The first time you open the site it asks for a **room code**. You and your girlfriend both type the same one (8+ characters, for example `our-notes-9473`). Notes are stored under that code and sync live between you.

## Good to know
- The Firebase config in `js/firebase-config.js` is public by design. The room code plus the rules are what keep your notes private, so pick a code that isn't guessable and don't post it anywhere.
- There are no accounts. Anyone who knows the room code can read, add and delete notes in that room.
- If Firebase can't be reached, the app falls back to "this device only" and keeps working.
- To test on your own computer, don't double-click the file for Firebase; run `python3 -m http.server` in this folder and open `http://localhost:8000`.
- To change suggestions, categories, words or reference images, edit `js/data.js`. To add a reference image, put the file in `images/` and add a line to `REFS`.
- Analytics isn't used, so the `measurementId` in the config does nothing.
- Highlighting is manual. While writing, select some text, pick a color with the color wheel (bright yellow by default) and press **Highlight selection**. Select highlighted text and press **Remove highlight** to undo it. Highlights are saved with the note and show in the Notes list. Copying a note copies the plain text only. Nothing is highlighted automatically.
