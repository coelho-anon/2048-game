# 2048 Impact Edition — Windows desktop build

This branch adds an Electron shell around the existing web game. The original HTML, CSS and JavaScript remain the game runtime; no gameplay rewrite is intended.

## Requirements

- Windows 10/11 (64-bit) for the packaged app
- Node.js LTS and npm
- Internet connection for the global Supabase leaderboard and remote fonts/assets

## Run in development

From the repository root:

```bash
npm install
npm start
```

## Build Windows executables

```bash
npm run dist:win
```

Artifacts are written to `release/`:

- NSIS installer: installable application with optional install directory and shortcuts
- Portable executable: runs without a traditional installation

You can build either target independently with `npm run dist:win:installer` or `npm run dist:win:portable`.

## Current behavior and boundaries

- The app loads the local `index.html`; gameplay assets stay local inside the packaged application.
- Existing keyboard controls (arrows and WASD), mouse and touch behavior are retained.
- The existing fullscreen prompt remains part of the game UI.
- Local browser storage is kept in Electron's persistent app data between launches.
- The global leaderboard, Google Fonts and any remote image assets still require internet access.
- No Node integration is exposed to the game page. Context isolation and sandboxing are enabled.
- External HTTP(S) links are opened in the system browser.

## Validation checklist

Before calling a Windows build ready for distribution:

1. Run `npm install` and `npm start` on Windows.
2. Confirm the game boots and the board accepts arrows/WASD.
3. Test fullscreen, new game, game-over flow, screenshots and local persistence.
4. Test ranking with internet available and confirm graceful behavior offline.
5. Build both targets and launch the installer and portable executable on a clean Windows account.
6. Check window scaling at 100%, 125% and 150% display scaling.

The executable is not code-signed in this initial setup. Windows SmartScreen may show an unknown-publisher warning until a trusted code-signing certificate is configured.

## Scope

This is a separate desktop experiment. It does not change `main`, the web deployment, or the existing game design. Desktop-specific visual tuning and performance profiling should follow actual Windows testing rather than being assumed from the packaging setup.
