# Kali Nagin — Reel Recreate Tool

Instagram/YouTube reel ka link daalo, **editable Premiere Pro template** pao — wahi cuts, wahi text usi time par, asli awaaz. Phir apne clips daal do.

- Har shot apni nested sequence, apne video ke liye khaali track
- Har text asli Premiere text clip — click karo, type karo
- Apne computer par chalta hai, apni AI key ke saath
- Loading percentage ke saath, steps: audio, cuts, text, timing, effects, editor file
- Export buttons: Premiere Pro, After Effects, DaVinci Resolve, CapCut, VN

## Chahiye
- Windows 10/11 (Mac version included, tested nahi)
- Premiere Pro 2022 ya naya
- AI key: Google Gemini (default model `gemini-2.5-flash`), Claude, OpenAI, OpenRouter ya Others
- Internet (install, reel download, AI ke liye)

Python/FFmpeg alag se install nahi karna padta.

## Setup (Windows)
1. Upar green **Code** button → **Download ZIP**, phir **Extract All**
2. Folder kholo jahan `install.ps1` hai, address bar mein `powershell` likhkar Enter
3. Ye paste karke Enter:
   ```powershell
   powershell -ExecutionPolicy Bypass -File install.ps1
   ```
4. Install ke baad tool browser mein khulega: `http://127.0.0.1:8990`
5. Settings mein apni AI key daalo (Gemini key: aistudio.google.com → Get API key), model `gemini-2.5-flash` rakho
6. Reel link daalo → **Recreate** → template taiyaar → Premiere mein kholo

Mac: Terminal mein folder mein jaakar `sh install.sh`

## Hamare channels
- Instagram: [@shanir.ai](https://www.instagram.com/shanir.ai)
- YouTube: [@JavaGoat9](https://www.youtube.com/@JavaGoat9)
- Telegram: [@shaniraii](https://t.me/shaniraii)

## Credit
Based on **Reel-Recreate by Vineet** ([@thisis.vineet](https://www.instagram.com/thisis.vineet/)), MIT License — dekho `LICENSE` file. Kali Nagin UI/design aur naam hamara hai; engine ka credit asli banane wale ko.
