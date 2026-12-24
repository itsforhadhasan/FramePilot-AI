# FramePilot AI 0.2.1 · Windows x64

## Languages

[v0.2.1-এর সোর্স কোড](https://github.com/itsforhadhasan/FramePilot-AI/tree/de2662baa9bd8d718328f5e5d7e31235a468201e) ও টেস্টের 141,292 বাইট ধরে এই হিসাব করা হয়েছে।

| ভাষা | শতাংশ | কোথায় ব্যবহার হয়েছে |
| --- | ---: | --- |
| JavaScript | 78.11% | এডিটর, অ্যানিমেশন, Node.js সার্ভার ও টেস্ট |
| CSS | 12.33% | এডিটরের লেআউট ও রঙ |
| HTML | 8.24% | এডিটরের প্যানেল ও কন্ট্রোল |
| C# | 1.17% | Windows লঞ্চার |
| Batchfile | 0.15% | `Start FramePilot.cmd` দিয়ে অ্যাপ চালু করা |

## শুরু করার নিয়ম

১. পুরো ফোল্ডার একসঙ্গে রাখো। ZIP থেকে ব্যবহার করলে আগে Extract All করো। **Start FramePilot.cmd** দিয়ে চালু করো। এডিটর নিজে থেকে না খুললে কমান্ড উইন্ডোর লোকাল লিংকটি খোলো। কাজ শেষ হওয়া পর্যন্ত ওই উইন্ডো খোলা রাখো। Windows কোনো নিরাপত্তা সতর্কতা দেখালে সেটিংস বদলাবে না। শুধু index.html থেকে CLI আর MP4 চালানো যায় না।

২. অ্যাপ চালু হলে এই পিসির Codex ও Antigravity সাইন ইন যাচাই হয়। সফল হলে কিছুক্ষণ **Signed in** পপআপ দেখাবে। ওপরের অ্যাকাউন্ট বোতামে ক্লিক করলে প্রতিটি সংযুক্ত সেবার ইমেইল দেখতে পাবে। অন্য অ্যাকাউন্টে গেলে **Recheck** চাপো। সেবাটি ইমেইল না জানালে **Email unavailable** দেখাবে। পপআপ সরে গেলেও অ্যাকাউন্টের তালিকায় ইমেইল থাকবে। অ্যাপ বন্ধ করলে ইমেইল আলাদা ফাইলে রাখা হয় না।

- **Codex** এর জন্য **Sign in with ChatGPT** বেছে নাও। ChatGPT যে অপশন দেখায়, তার মধ্যে নিজের Google, Microsoft, Apple বা ইমেইল ও পাসওয়ার্ড ব্যবহার করো।
- **Antigravity** এর জন্য **Sign in with Google** চাপো। অনুমতি দিলে কম্পিউটারে থাকা agy CLI ব্রাউজারে সাইন ইন শুরু করবে। শেষে **Recheck** চাপো। সাইন ইন করা থাকলেও plan এবং strict যাচাই না হওয়া পর্যন্ত প্রম্পট আটকে থাকবে।
- **Google Flow, ElevenLabs, Gemini, Google AI Studio ও ChatGPT ওয়েব** খুলে নিজে সাইন ইন করো। Web tools অ্যাপে অ্যাকাউন্টের নিয়ন্ত্রণ দেয় না। AI prompt থেকে সঠিক সেবাটি বেছে Copy prompt করে সাইটে পেস্ট করো। কপি আটকে গেলে Ctrl+C চাপো।

শুধু সেবাদাতার অফিসিয়াল পেজে লগইন করো। FramePilot-এ পাসওয়ার্ড, লগইন কোড বা API key লিখবে না। সংযোগ থাকা আর AI-কে প্রম্পট পাঠানোর অনুমতি আলাদা। CLI অ্যাকাউন্টের কোটা বা খরচ প্রযোজ্য হতে পারে।

## প্রথম ভিডিও

1. **Brief** থেকে নমুনা ব্র্যান্ড, নির্দেশনা ও অনুপাত বদলাও। বাংলা বা ইংরেজিতে লেখো। **Approve brief** চাপলে প্রথম ধাপ শেষ হবে।
2. **Draft scenes with AI** বা **AI prompt** থেকে Codex / Antigravity বেছে **Review AI request** চাপো। দরকার হলে **Check status** চাপো। লেখা দেখে **Review & send once** চাপলে শেষবার পুরো লেখা দেখাবে। **Send text once** ছাড়া প্রম্পট যাবে না।
3. **Review proposed scenes** থেকে পাঁচটি দৃশ্য মিলিয়ে দেখো। ওয়েবসাইটের উত্তর হলে **Paste AI scene draft** থেকে শুধু JSON array পেস্ট করে **Preview draft** চাপো। **Apply to draft** দিলে শুধু আনলক করা দৃশ্য বদলাবে। ছোটখাটো পরিবর্তন **Scene** থেকে সরাসরি করা যায়।
4. Flow-তে প্রতিটি দৃশ্যের আলাদা প্রম্পট ব্যবহার করা যায়। ডাউনলোড করা ক্লিপ **Scene → Scene background** থেকে যোগ করো। দৃশ্য পূর্ণ করতে ক্লিপটি মাঝখান থেকে ক্রপ হয়, ছোট হলে বারবার চলে। ক্লিপের অডিও বন্ধ থাকে।
5. ElevenLabs বেছে নিলে শুধু ভয়েসওভারের লেখা পাবে। অডিও, UTF-8 SRT, নিজের ফন্ট আর লোগো **Media** থেকে যোগ করো। বাংলা ফন্টে বাংলা অক্ষর থাকা জরুরি। প্রিভিউ দেখে প্রয়োজনমতো টাইমিং ঠিক করো।
6. Brief, Script, Scenes, Media, Motion এবং Export আলাদা করে দেখে অনুমোদন দাও। **Export MP4 → Render MP4** চাপলে কম্পিউটারের Documents/Codex/FramePilot-Exports ফোল্ডারে ভিডিও সেভ হবে। শেষ না হওয়া পর্যন্ত উইন্ডো খোলা রাখো। Safe area শুধু প্রিভিউতে দেখা যায়।

**Save plan** দিয়ে JSON রেখে দাও। এতে লেখাগুলো, সেটিংস ও ফাইলের নাম থাকে। ফাইলগুলো আলাদা রাখতে হবে। Open plan দিয়ে খোলার সময় আগের খসড়া বদলের জন্য সম্মতি লাগবে। আবার মিডিয়া যোগ করো আর প্রতিটি ধাপ পর্যালোচনা করো। কোনো ধাপ থেকেই ভিডিও নিজে থেকে পোস্ট হয় না।

## Technical notes

Windows x64 with Node.js 22.12 or newer, Edge or Chrome, and FFmpeg with H.264 and AAC on PATH. The recommended launcher is Start FramePilot.cmd. It starts the local editor with the Node installation in Program Files or on PATH. The optional unsigned EXE may fail on Windows systems with application controls. Keep the whole extracted folder together. No npm install or hosted service is required. The local server uses a random loopback port and stops after 20 minutes without activity. Closing the editor discards unsaved work.

FramePilot reads the signed-in ChatGPT email from the local [Codex account API](https://learn.chatgpt.com/docs/app-server) without requesting a token refresh. For Antigravity it displays the email when reported by the installed CLI. The address is shown in the local interface and excluded from saved project files, prompts and video. Web-only sessions are not inspected.

A provider CLI manages its own credentials. The app runs local status commands, displays normalized results and never asks for credentials. It starts an official browser login only after confirmation. A website session may be separate from a CLI login. See [Codex authentication](https://developers.openai.com/codex/auth/) and [Antigravity installation](https://antigravity.google/docs/install/).

Direct requests are text-only. The server holds one reviewed request for up to three minutes. A new review invalidates the previous ticket. Codex uses ephemeral read-only execution. Antigravity is launched with explicit plan and strict settings. An unverifiable initialization blocks sending, including when the CLI omits a required field. CLI warnings, reported tool activity, incomplete output or denied actions require review. See [Antigravity headless mode](https://antigravity.google/docs/cli/headless/). Stop waiting cannot retract text already sent. If direct sending is unavailable, copy your prompt to the official app and review any actions separately.

The current timeline has five scenes, each 2–120 seconds. Output is 30 fps H.264 in 1920×1080, 1080×1920 or 1080×1080, with optional AAC voice. Captions are burned in. Browser support determines accepted video, font and audio formats. Video generation on third-party sites, account creation, publishing and payment remain manual.

Run `node server.cjs --verify` for a startup check, `node doctor.cjs` for local CLI version checks and `npm test` for offline tests. The media tests require FFmpeg and FFprobe. The tests use mock sign-ins and synthetic media. Rebuild the launcher with `node build.cjs` on Windows with the .NET Framework x64 compiler.
