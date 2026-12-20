# Google Play Console Release Checklist — TrimVault (FreeCut)

- **App Name**: TrimVault (FreeCut)
- **Package Name**: `com.trimvault.app`
- **Current Uploaded Release**: `versionCode = 1`, `versionName = 1.0` (`internal` track, status: `completed`, Edit ID: `12299742248530678458`)
- **SDK Levels**: `minSdkVersion = 24`, `compileSdkVersion = 36`, `targetSdkVersion = 36` (`android/variables.gradle`)
- **RTL Support**: Enabled (`android:supportsRtl="true"`, `layoutDirection` in `android:configChanges`)

---

## 1. Privacy Policy URL

- **Repository files**:
  - `docs/privacy-policy.html` (GitHub Pages source)
  - `public/privacy-policy.html` (bundled with web build)
- **GitHub Pages URL** (after enabling **Settings → Pages → Deploy from a branch → `main` / `/docs`** on `khyas3697/FreeCut`):
  - `https://khyas3697.github.io/FreeCut/privacy-policy.html`
- **Privacy Contact**: `fahd@privatedao.org`

---

## 2. Permissions (`android/app/src/main/AndroidManifest.xml`)

- **Declared Permissions**:
  - `android.permission.INTERNET` (only declared permission)
- **Storage / Media Access**:
  - **No** `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, `READ_MEDIA_IMAGES`, or `READ_MEDIA_VIDEO` permissions declared.
  - Media selection relies on the system file/photo picker (Scoped Storage), so no broad media-access declaration is required in Play Console.

---

## 3. Data Safety Form Answers (Aligned with `src/` & `AndroidManifest.xml`)

| Play Console Question | Recommended Answer | Codebase Basis |
| --- | --- | --- |
| Does your app collect or share any of the required user data types? | **Yes** (only if user enables optional Google Sign-In / Drive / AI Studio / Maps); core local video & image trimming collects **no** data. | Local canvas/media export in `src/lib/mediaExport.ts`; optional Firebase Auth/Firestore in `src/lib/firebase.ts` & `src/lib/firestoreExports.ts`; optional AI proxy in `src/components/AiStudioScreen.tsx`. |
| Is all of the user data collected by your app encrypted in transit? | **Yes** | All network calls (Firebase, Google Drive API, Maps, AI proxy) use HTTPS; Capacitor uses `androidScheme: 'https'`. |
| Do you provide a way for users to request that their data is deleted? | **Yes** | Privacy policy provides deletion request contact (`fahd@privatedao.org`). |
| Does your app sell user data? | **No** | Confirmed in `docs/privacy-policy.html`. |
| **Personal info** (Name / Email / User IDs) | Collected **optionally** (Account management / App functionality, not shared, not sold) — only when user signs in with Google. | `src/lib/firebase.ts` (`GoogleAuthProvider`, Firebase Auth UID/email). |
| **Photos and videos** | **Not collected** for core local editing; **optionally processed ephemerally** if user invokes Pro AI Studio (`VITE_AI_PROXY_URL`) or explicitly uploads an export to their own Google Drive. | `src/components/AiStudioScreen.tsx` (compressed base64 preview sent to `/api/ai/*` only on user action); `src/lib/googleDrive.ts` (user-initiated Drive upload). |
| **Location** | **Not collected** by default (Location Map screen uses Google Maps Places search only if `VITE_GOOGLE_MAPS_API_KEY` is configured). | `src/components/LocationMapScreen.tsx`. |

---

## 4. Store Listing Assets

| Asset | Path | Spec | Play Console Status |
| --- | --- | --- | --- |
| App Icon (512×512) | `design/play-store-icon-512.png` | 512×512 opaque RGB PNG | Uploaded (`en-US`) |
| Feature Graphic (1024×500) | `design/feature-graphic-1024x500.png` | 1024×500 opaque RGB PNG | Uploaded (`en-US`) |
| Source Vector Logo | `design/icon.svg` | 512×512 SVG | Source asset |
| Adaptive / Launcher Icons | `android/app/src/main/res/mipmap-*/` | `mdpi` → `xxxhdpi` + `#0F172A` background | Bundled in AAB |

---

## 5. Remaining Play Console Dashboard Items (Manual)

- [ ] Enable GitHub Pages (`main` → `/docs`) and paste `https://khyas3697.github.io/FreeCut/privacy-policy.html` into **App content → Privacy policy**.
- [ ] Complete **App content** declarations: App access, Ads declaration, Content rating (IARC), Target audience, Data safety, Government apps, Financial features.
- [ ] Add at least 2 phone screenshots (`16:9` or `9:16`) in **Main store listing**.
- [ ] Add internal testers under **Testing → Internal testing → Testers** and share the opt-in link.
- [ ] For future releases, increment `versionCode` and `versionName` in `android/app/build.gradle`, then run:
  ```bash
  npm run android:sync && npm run android:bundle && python3 upload_play.py
  ```
