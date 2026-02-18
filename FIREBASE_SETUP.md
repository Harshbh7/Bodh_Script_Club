# Firebase Project Setup Guide

## Step 1: Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click **"Add project"**
3. Enter project name: `bodh-script-club` (or your preferred name)
4. **Disable Google Analytics** (not needed for this project)
5. Click **"Create project"**

## Step 2: Enable Firebase Authentication

1. In Firebase Console, go to **Build** → **Authentication**
2. Click **"Get started"**
3. Go to **Sign-in method** tab
4. Enable **Email/Password** provider:
   - Click on "Email/Password"
   - Toggle "Enable" to ON
   - Click "Save"

## Step 3: Create Realtime Database

1. In Firebase Console, go to **Build** → **Realtime Database**
2. Click **"Create Database"**
3. Select location: **United States (us-central1)** or closest to your users
4. Start in **"Test mode"** for now (we'll add rules later)
5. Click **"Enable"**

## Step 4: Get Web App Configuration

1. In Firebase Console, click the **gear icon** → **Project settings**
2. Scroll down to **"Your apps"** section
3. Click the **Web icon** (`</>`) to add a web app
4. Enter app nickname: `bodh-script-club-web`
5. **Check** "Also set up Firebase Hosting" (optional)
6. Click **"Register app"**
7. **COPY the Firebase configuration** - you'll see something like:

```javascript
const firebaseConfig = {
  apiKey: "AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
  authDomain: "your-project.firebaseapp.com",
  databaseURL: "https://your-project.firebaseio.com",
  projectId: "your-project-id",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef1234567890"
};
```

**⚠️ SAVE THESE VALUES - You'll need them for the `.env` file**

## Step 5: Generate Firebase Admin SDK Private Key

1. In Firebase Console, click the **gear icon** → **Project settings**
2. Go to **Service accounts** tab
3. Click **"Generate new private key"**
4. A JSON file will download - **KEEP THIS SECURE**
5. Open the JSON file and note these values:
   - `project_id`
   - `client_email`
   - `private_key` (entire string including `-----BEGIN PRIVATE KEY-----`)

## Step 6: Set Up Firebase Security Rules

### Realtime Database Rules

1. Go to **Realtime Database** → **Rules** tab
2. Replace with these rules:

```json
{
  "rules": {
    "users": {
      "$uid": {
        ".read": "$uid === auth.uid || root.child('users').child(auth.uid).child('role').val() === 'admin'",
        ".write": "$uid === auth.uid || root.child('users').child(auth.uid).child('role').val() === 'admin'"
      }
    },
    "events": {
      ".read": true,
      ".write": "root.child('users').child(auth.uid).child('role').val() === 'admin'"
    },
    "eventRegistrations": {
      ".read": "root.child('users').child(auth.uid).child('role').val() === 'admin'",
      ".write": true
    },
    "members": {
      ".read": true,
      ".write": "root.child('users').child(auth.uid).child('role').val() === 'admin'"
    },
    "submissions": {
      ".read": "root.child('users').child(auth.uid).child('role').val() === 'admin'",
      ".write": true
    },
    "gallery": {
      ".read": true,
      ".write": "root.child('users').child(auth.uid).child('role').val() === 'admin'"
    },
    "testimonials": {
      ".read": true,
      ".write": true
    },
    "about": {
      ".read": true,
      ".write": "root.child('users').child(auth.uid).child('role').val() === 'admin'"
    }
  }
}
```

3. Click **"Publish"**

## Step 7: Set Admin User (After First Signup)

After creating your first user account through the app:

1. Go to **Realtime Database**
2. Navigate to `users/{your-user-id}`
3. Add a field: `role: "admin"`
4. Your account now has admin privileges

## Step 8: Get ImageKit.io URL Endpoint

1. Go to [ImageKit.io Dashboard](https://imagekit.io/dashboard)
2. In the left sidebar, click **"Developer options"**
3. Under **"URL-endpoint"**, copy your URL (format: `https://ik.imagekit.io/your-id`)

## Step 9: Update Environment Variables

Create/update your `.env` file with all the values from above.

## Next Steps

After completing all steps above, paste the following into your `.env` file:

```bash
# Firebase Web Config (from Step 4)
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_DATABASE_URL=https://your-project.firebaseio.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789012
VITE_FIREBASE_APP_ID=1:123456789012:web:abcdef

# Firebase Admin (from Step 5 - Service Account JSON)
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYour-Private-Key-Here\n-----END PRIVATE KEY-----\n"

# ImageKit.io (from Step 8)
VITE_IMAGEKIT_PUBLIC_KEY=public_QFQEuP+ShqiF2APVChm9jaN2+dU=
VITE_IMAGEKIT_URL_ENDPOINT=https://ik.imagekit.io/your-id
IMAGEKIT_PRIVATE_KEY=private_R9fPt/xpxv64NSWOuUjBr1D9Pf4=
```

Then run: `npm run dev`
