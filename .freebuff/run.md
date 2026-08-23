# Grind Dev Server — Run Doc

## Reproduce uncommitted artifacts

1. Copy `.env.local` from the main checkout if it exists and you need auth/sync:
   ```
   copy C:\Users\AFONSOLEAL\Documents\Grind\.env.local C:\Users\AFONSOLEAL\Documents\Grind\.env.local
   ```
   (Same directory in this case — main checkout equals worktree.)

2. Install dependencies:
   ```
   npm install
   ```

## Run the dev server

1. The project uses Vite on port 5173 by default (auto-falls-back if busy). Start it with:
   ```
   npx vite --port 5173
   ```
   Or via npm:
   ```
   npm run dev
   ```

2. If started from PowerShell:
   ```
   powershell -NoProfile -Command "(Start-Process -FilePath 'npm.cmd' -ArgumentList 'run','dev' -RedirectStandardOutput '<log>' -RedirectStandardError '<log>.err' -WindowStyle Hidden -PassThru).Id"
   ```

3. Confirm the server answers:
   ```
   curl -s -o /dev/null -w "%{http_code}" http://localhost:5173
   ```
   → 200

## Notes

- Port may shift if 5173 is in use; Vite prints the actual port to stdout.
- The `.freebuff/preview-*.log` file captures server output.
- This is a Vite React app; no build step needed for preview.