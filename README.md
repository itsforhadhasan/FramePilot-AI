# FramePilot AI 0.2.1 · Windows x64

FramePilot helps you make a short video on your Windows PC. Plan five scenes, add clips and a voiceover, then export an MP4. You can write your instructions in English or Bangla.

## Languages

These percentages are based on the size of the [source files and tests in v0.2.1](https://github.com/itsforhadhasan/FramePilot-AI/tree/de2662baa9bd8d718328f5e5d7e31235a468201e). Together, they take up 141,292 bytes.

| Language | Share | What it does |
| --- | ---: | --- |
| JavaScript | 78.11% | Runs the editor, animations, local Node.js server and tests |
| CSS | 12.33% | Sets the layout and colors |
| HTML | 8.24% | Defines the panels, buttons and other controls |
| C# | 1.17% | Starts the app from the Windows launcher |
| Batchfile | 0.15% | Starts the app when you open `Start FramePilot.cmd` |

## What you need

- A 64-bit Windows PC
- Node.js 22.12 or later
- Microsoft Edge or Google Chrome
- FFmpeg with H.264 and AAC support. Add FFmpeg to your Windows `PATH` so the app can find it.

You can run FramePilot on your PC without a hosting service or an `npm install` step.

## Open FramePilot

1. If you downloaded a ZIP file, right-click it and select **Extract All**. Keep the files together in one folder.
2. Double-click **Start FramePilot.cmd**. Keep the command window open while you work.
3. If the editor does not open, copy the local link from the command window into your browser.

Opening `index.html` directly leaves MP4 export and direct AI requests unavailable. If Windows shows a security warning, keep your security settings in place.

## Connect an AI tool

When you open FramePilot, it checks whether you are signed in to Codex and Antigravity on your PC. A **Signed in** message appears briefly. Click the account button at the top to see your connected accounts. If you switch accounts, click **Recheck**.

- **Codex** — Choose **Sign in with ChatGPT**. Use any sign-in option shown on the official ChatGPT page.
- **Antigravity** — Choose **Sign in with Google**. After you confirm, the installed Antigravity tool opens the sign-in page. Finish signing in, then click **Recheck**.
- **Google Flow, ElevenLabs, Gemini, Google AI Studio or ChatGPT on the web** — Sign in on the official website. In FramePilot, open **AI prompt**, choose the service and click **Copy prompt**. Paste the text into the website. If the browser blocks copying, press **Ctrl+C** while the text is selected.

**Keep your account details private.** Enter passwords and login codes only on the official sign-in page. Never paste them or an API key into FramePilot.

Signing in does not send a prompt. You review each request before it goes out. Your provider may charge for a request or count it toward your plan’s limit.

## Make your first video

1. **Write a brief.** Open **Brief**. Replace the sample brand and instructions, choose a video shape and click **Approve brief**.
2. **Draft the scenes.** Open **Draft scenes with AI** or **AI prompt**. Choose Codex or Antigravity and click **Review AI request**. Use **Check status** if needed. Click **Review & send once** to read the full prompt. FramePilot sends it only when you click **Send text once**.
3. **Review the five scenes.** If you used a website, open **Paste AI scene draft**. Paste only the list of scenes in JSON format, from the opening `[` to the closing `]`. Click **Preview draft**. Under **Review proposed scenes**, click **Apply to draft** to update unlocked scenes. You can also edit each one in **Scene**.
4. **Add video clips.** You can use a separate Google Flow prompt for each scene. Download each clip and add it under **Scene → Scene background**. FramePilot crops the center of the clip to fill the frame. Short clips repeat. The clip’s own audio stays muted.
5. **Add your voiceover and captions.** The ElevenLabs option copies only the narration text. Create the voiceover on ElevenLabs, then add the audio under **Media**. You can also add an SRT subtitle file saved as UTF-8, a font and a logo. For Bangla text, choose a font that supports Bangla letters.
6. **Check the timing.** Play the preview and adjust each scene. Review and approve **Brief**, **Script**, **Scenes**, **Media**, **Motion** and **Export** separately.
7. **Save the video.** Click **Export MP4**, then **Render MP4**. Keep the window open until the export finishes. Look for the video in `Documents/Codex/FramePilot-Exports`.

FramePilot saves the video on your PC. You decide where and when to post it.

## Save your work and come back later

Click **Save plan** before closing the editor. The JSON file stores your text, settings and file names. Keep the original media files separately.

To continue, click **Open plan** and choose the JSON file. Confirm that you want to replace the current draft. Add the media files again and review each step.

## Video settings

- **Length** — Five scenes, each 2 to 120 seconds long.
- **Size** — Landscape (1920 × 1080), portrait (1080 × 1920) or square (1080 × 1080).
- **Format** — MP4 with H.264 video at 30 frames per second and optional AAC audio.
- **Captions** — Captions become part of the video. The safe area guides appear only in the preview.

Your browser determines which video, audio and font files you can open.

## How direct AI requests work

FramePilot sends text only. It keeps one reviewed request ready for up to three minutes. Reviewing a new request cancels the previous approval. **Stop waiting** cannot take back text you already sent.

Codex runs in a temporary, read-only session. FramePilot checks that Antigravity uses `plan` mode and `strict` permissions. If it cannot confirm both settings, it blocks the request. Review any warnings, tool activity, blocked actions or incomplete replies. If direct sending is unavailable, copy the prompt into the official app and review any actions there.

Each service manages its own sign-in. Signing in on a website may leave the command-line tool (CLI) signed out. FramePilot checks the local [Codex account](https://learn.chatgpt.com/docs/app-server) without renewing your sign-in. It shows the Antigravity email only if the CLI provides it. Otherwise, you may see **Email unavailable**.

FramePilot does not read browser sign-ins. Your account email stays out of saved plans, prompts and videos. FramePilot does not save it in a separate file.

For setup help, see [Codex sign-in](https://developers.openai.com/codex/auth/), [Antigravity installation](https://antigravity.google/docs/install/) and [Antigravity headless mode](https://antigravity.google/docs/cli/headless/).

## Developer notes

The launcher looks for Node.js in Program Files or on your Windows `PATH`. Some Windows systems block the optional unsigned EXE. Use **Start FramePilot.cmd** to start the editor.

The server runs only on your PC. It chooses a local port at startup and stops after 20 minutes of inactivity. Closing the editor discards unsaved changes.

Run these commands from the project folder.

| Command | What it does |
| --- | --- |
| `node server.cjs --verify` | Checks that the editor can start |
| `node doctor.cjs` | Checks the installed versions of the command-line tools |
| `npm test` | Runs offline tests with sample media and simulated sign-ins. Media tests need FFmpeg and FFprobe. |
| `node build.cjs` | Rebuilds the Windows launcher. This needs the .NET Framework x64 compiler. |
