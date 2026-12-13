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

## Setup (Windows) — KaliNagin launcher
1. Upar green **Code** button → **Download ZIP**, phir **Extract All**
2. Folder kholo, address bar mein `powershell` likhkar Enter
3. Ye paste karke Enter:
   ```powershell
   powershell -ExecutionPolicy Bypass -File KaliNagin.ps1
   ```
4. **KALI NAGIN** banner aayega. Pehli baar **[1] Install** dabao — saaf screen par percentage ke saath install hoga, faltu logs nahi dikhenge
5. Install sirf ek baar hoga. Uske baad har baar seedha **[1] Start / [2] Exit** aayega
6. **Start** dabate hi tool browser mein khulega: `http://127.0.0.1:8990`
7. Settings mein apni AI key daalo (Gemini key: aistudio.google.com → Get API key), model `gemini-2.5-flash` rakho
8. Reel link daalo → **Recreate** → template taiyaar → Premiere/VN/CapCut mein kholo

Seedha install karna ho to purana tareeka bhi hai: `powershell -ExecutionPolicy Bypass -File install.ps1`

Mac: Terminal mein folder mein jaakar `sh install.sh`

## Hamare channels
- Instagram: [@shanir.ai](https://www.instagram.com/shanir.ai)
- YouTube: [@JavaGoat9](https://www.youtube.com/@JavaGoat9)
- Telegram: [@shaniraii](https://t.me/shaniraii)

## Credit
Based on **Reel-Recreate by Vineet** ([@thisis.vineet](https://www.instagram.com/thisis.vineet/)), MIT License — dekho `LICENSE` file. Kali Nagin UI/design aur naam hamara hai; engine ka credit asli banane wale ko.
