# Exam-Kraft Auto-Login (Firefox Extension)

WebExtension (Manifest V3) to save user profiles (Admin, Teacher, Student, or custom credentials) and automatically sign into Exam-Kraft `/login` pages (`frontend` on `:5173`, `frontend-vscode` on `:5174`, or `*.onrender.com`).

## Install in Firefox (Temporary Add-on)

1. Open Firefox and navigate to `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…**.
3. Select `/Users/aurtx/teamwork_projects/ezexam_reconstruction/firefox-extension/manifest.json`.
4. Pin the **Exam-Kraft Auto-Login** icon in the toolbar, choose or add your desired user profile, and either:
   - Toggle **Auto-login automatically on `/login`**, or
   - Click **Auto-Login Active Tab Now** while on `/login`.
