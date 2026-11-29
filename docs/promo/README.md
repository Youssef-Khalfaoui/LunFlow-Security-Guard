# Lunflow SecureData — 30-second product film

An original widescreen SaaS-style motion explainer for this academic project.

## Deliverables

- `lunflow-securedata-promo.mp4`: 1920 × 1080, 30 fps, exactly 30 seconds, H.264 / AAC, web-optimized MP4.
- `poster.jpg`: closing-card thumbnail.
- `index.html`: responsive player and download page.
- `render.py`: editable animation source, scene timings, typography, colors, screenshot selection, and FFmpeg export.
- `assets/voiceover.mp3`: selected AI-generated English narration, original speed.
- `assets/DejaVuSans*.ttf`: bundled fonts for portable rendering; see `assets/FONT-LICENSE.txt`.

The finished MP4 and poster are included as requested deliverables (about 2 MB total). Additional scratch exports belong in the ignored `dist/` directory. The application and database do not need to be running. Rendering does not access application credentials or live business data.

## Rebuild

From the repository root (Python 3.10+):

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r docs/promo/requirements.txt
.venv/bin/python docs/promo/render.py
```

The `imageio-ffmpeg` package supplies an FFmpeg executable on supported platforms. The first command requires Python's venv support. No Node dependencies or external font downloads are required.

To check a frame or customize an export path:

```bash
.venv/bin/python docs/promo/render.py --still 13 --output docs/promo/dist/frame.png
.venv/bin/python docs/promo/render.py --output docs/promo/dist/custom.mp4
.venv/bin/python -m unittest discover -s docs/promo -p 'test_*.py'
```

Serve the player locally:

```bash
python3 -m http.server 8080 --bind 0.0.0.0 --directory docs/promo
```

Open the server's root URL. Through Arena, use the provided live-preview URL rather than localhost.

## Creative direction

Dark navy canvas, mint accents, large kinetic type, staggered card entrances, motion paths, short chapter transitions, cropped real UI screenshots, and a direct GitHub call to action. The illustrated shield is an original promo graphic, not a replacement for the project's existing brand assets. Screenshot metrics are synthetic demonstration evidence, not current live telemetry.

Reference direction supplied by the user:

- Coinest explainer: https://www.youtube.com/watch?v=T-4EwdmOLto
- ARCIFAB explainer: https://www.youtube.com/watch?v=x0CX5Sn5JTc

Only reference-page metadata/descriptions were accessible during production; the reference animations themselves were not viewed. This film interprets the general SaaS-explainer format rather than recreating their exact timing or visuals. No reference footage, narration, or music is included. Audio is narration only; there is no music bed.

## Storyboard

| Time | Visual / message |
| --- | --- |
| 0.0–4.7 | Not everyone needs everything. Animated permission cards. |
| 4.7–8.0 | Meet Lunflow SecureData. Security-dashboard reveal. |
| 8.0–11.5 | Two independent layers: Express API and native MongoDB RBAC. |
| 11.5–16.5 | HR-agent screenshot and server-side sensitive-field filtering. |
| 16.5–19.0 | API → TLS → database diagram with moving packets. |
| 19.0–23.0 | Security-monitoring screenshot and append-only activity logging. |
| 23.0–25.5 | React, Express, MongoDB stack cards. |
| 25.5–30.0 | Brand, tagline, GitHub URL, student credit. |

## Narration script

> Your data powers your business. But not everyone should see everything. Meet Lunflow SecureData. Two layers of access control. One clear view. Give every team the access they need. Keep sensitive salaries private. Encrypt database connections with TLS. And trace activity with an append-only audit log. Built with React, Express, and MongoDB. Lunflow SecureData. The right data. The right people. Explore the project on GitHub.

The supplied voice recording is approximately 33.7 seconds at its original pace. The export uses pitch-preserving `atempo=1.17`, followed by silence padding and an end fade, for an exact 30-second runtime. Scene titles summarize the narration; they are not word-for-word captions. Regenerate narration separately if changing the script substantially.

## Accuracy and scope

Claims reflect the repository's README and existing screenshots: native database RBAC, API role/ownership checks, TLS-required database connections, salary masking, and append-only audit logging. No claim is made that all data is encrypted at rest, that the product is certified, or that this academic simulation is a commercially affiliated Lunflow product. Every frame identifies it as an academic demo using synthetic data. No security-test suite was rerun for the promotional export.
