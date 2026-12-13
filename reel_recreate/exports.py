"""Export packs for CapCut, VN, After Effects and DaVinci Resolve.

Premiere gets its XML from build.py. Every other editor gets a real pack in
<folder>/exports/<app>/: the shots cut into numbered clips, the original
sound, every text with its timing, and the file that editor can open
(CapCut draft JSON, VN pack, After Effects .jsx, Resolve FCPXML + EDL).
"""
from __future__ import annotations

import json
import shutil
import subprocess
import uuid
from fractions import Fraction
from pathlib import Path
from xml.sax.saxutils import escape

try:
    from . import media
    _ffmpeg = lambda: media.tool("ffmpeg")
except Exception:  # pragma: no cover - media needs cv2, ffmpeg alone is enough here
    _ffmpeg = lambda: shutil.which("ffmpeg") or "ffmpeg"

APPS = {"capcut": "CapCut", "vn": "VN Video Editor", "aftereffects": "After Effects", "resolve": "DaVinci Resolve"}


def _load(folder):
    folder = Path(folder)
    plan = json.loads((folder / "plan.json").read_text("utf-8"))
    report = json.loads((folder / "report.json").read_text("utf-8"))
    fps = float(Fraction(report["reel"]["fps"]))
    return folder, plan, report, fps


def _clips(folder, report, fps, out):
    """Cut the guide video into one numbered clip per shot."""
    guide = folder / "media" / "guide-without-text.mp4"
    if not guide.is_file():
        guide = folder / "media" / "original-reel.mp4"
    made = []
    for i, (a, b) in enumerate(report["shots"], 1):
        clip = out / "clips" / f"clip-{i:02}.mp4"
        clip.parent.mkdir(parents=True, exist_ok=True)
        if not clip.is_file():
            subprocess.run([_ffmpeg(), "-y", "-v", "error", "-nostdin",
                            "-ss", f"{a / fps:.3f}", "-i", str(guide), "-t", f"{(b - a) / fps:.3f}",
                            "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", str(clip)],
                           check=True, capture_output=True)
        made.append(clip)
    return made


def _common(folder, plan, report, fps, out):
    out.mkdir(parents=True, exist_ok=True)
    clips = _clips(folder, report, fps, out)
    sound = folder / "media" / "original-sound.wav"
    if sound.is_file():
        shutil.copy2(sound, out / "original-sound.wav")
    rows = [{"clip": i + 1, "file": f"clips/{c.name}", "start_s": round(a / fps, 3), "end_s": round(b / fps, 3),
             "seconds": round((b - a) / fps, 3)} for i, (c, (a, b)) in enumerate(zip(clips, report["shots"]))]
    texts = [{"text": t["text"], "start_s": round(t["start"] / fps, 3), "end_s": round(t["end"] / fps, 3),
              "font": t.get("wanted_font") or t.get("font", ""), "size": t.get("size")} for t in report["text"]]
    (out / "timing.json").write_text(json.dumps({"name": plan["name"], "fps": fps, "size": plan["output_size"],
                                                 "clips": rows, "texts": texts}, indent=2, ensure_ascii=False), "utf-8")
    lines = [f"Kali Nagin template: {plan['name']}", "", "CLIPS (isi order mein timeline par lagao):"]
    lines += [f"{r['file']}  {r['start_s']}s - {r['end_s']}s  ({r['seconds']}s)" for r in rows]
    lines += ["", "TEXT (har text ko uske time par lagao):"]
    lines += [f"{t['start_s']}s - {t['end_s']}s  [{t['font']}]  {t['text']}" for t in texts] or ["(koi text nahi)"]
    if sound.is_file():
        lines += ["", "AWAAZ: original-sound.wav ko sabse neeche wali audio track par 0s se lagao."]
    (out / "texts-and-timing.txt").write_text("\n".join(lines), "utf-8")
    return clips, rows, texts


def _capcut(folder, plan, report, fps, out, clips, rows, texts):
    """A CapCut draft (draft_content.json) plus the guaranteed pack.

    CapCut changes its draft format between versions, so the draft is a
    best-effort import; the clips/texts/timing pack always works by hand.
    """
    us = 1_000_000
    materials_v, segments = [], []
    at = 0
    for r in rows:
        mid = uuid.uuid4().hex
        dur = int(r["seconds"] * us)
        materials_v.append({"id": mid, "type": "video", "path": r["file"], "duration": dur,
                            "width": plan["output_size"][0], "height": plan["output_size"][1]})
        segments.append({"id": uuid.uuid4().hex, "material_id": mid,
                         "target_timerange": {"start": at, "duration": dur},
                         "source_timerange": {"start": 0, "duration": dur}})
        at += dur
    materials_t, text_segments = [], []
    for t in texts:
        mid = uuid.uuid4().hex
        materials_t.append({"id": mid, "type": "text", "content": json.dumps(
            {"text": t["text"], "styles": [{"range": [0, len(t["text"])],
                                            "font": {"path": ""}, "size": 12,
                                            "fill": {"content": {"solid": {"color": [1, 1, 1]}}}}]},
            ensure_ascii=False)})
        text_segments.append({"id": uuid.uuid4().hex, "material_id": mid,
                              "target_timerange": {"start": int(t["start_s"] * us),
                                                   "duration": int((t["end_s"] - t["start_s"]) * us)}})
    draft = {"id": uuid.uuid4().hex, "name": plan["name"], "duration": at,
             "canvas_config": {"width": plan["output_size"][0], "height": plan["output_size"][1], "ratio": "original"},
             "materials": {"videos": materials_v, "texts": materials_t, "audios": []},
             "tracks": [{"id": uuid.uuid4().hex, "type": "video", "segments": segments},
                        {"id": uuid.uuid4().hex, "type": "text", "segments": text_segments}]}
    (out / "draft_content.json").write_text(json.dumps(draft, indent=2, ensure_ascii=False), "utf-8")
    (out / "README-CapCut.txt").write_text(
        "CapCut mein kholna:\n"
        "1. CapCut kholo, New project banao (9:16).\n"
        "2. clips folder ke saare clip-01, clip-02... isi order mein timeline par lagao.\n"
        "   Har clip ki lambai pehle se sahi kati hai — trim mat karo, bas apni video se replace karo.\n"
        "3. original-sound.wav ko audio track par 0s se lagao.\n"
        "4. texts-and-timing.txt dekh kar har text uske time par lagao.\n"
        "\ndraft_content.json CapCut draft format mein hai (version ke hisaab se import ho sakta hai);\n"
        "agar draft na khule to upar wale steps se pack hamesha kaam karega.\n", "utf-8")


def _vn(out):
    (out / "README-VN.txt").write_text(
        "VN Video Editor mein kholna:\n"
        "1. VN kholo, New Project, 9:16 chuno.\n"
        "2. clips folder ke saare clip-01, clip-02... isi order mein lagao.\n"
        "   Har clip pehle se sahi lambai ka kata hai — apni video se replace karna ho to utni hi lambai rakho.\n"
        "3. original-sound.wav ko music/audio track par 0s se lagao.\n"
        "4. texts-and-timing.txt dekh kar har text uske time par lagao.\n", "utf-8")


def _aftereffects(plan, fps, out, rows, texts):
    data = json.dumps({"name": plan["name"], "w": plan["output_size"][0], "h": plan["output_size"][1],
                       "fps": fps, "clips": rows, "texts": texts}, ensure_ascii=False)
    (out / "KaliNagin-AfterEffects.jsx").write_text(
        "// Kali Nagin — After Effects mein File > Scripts > Run Script File se ye file chalao.\n"
        "// Comp, clips (order mein) aur text layers apne aap ban jayenge.\n"
        f"var D = {data};\n"
        "app.beginUndoGroup('Kali Nagin');\n"
        "var here = File($.fileName).parent;\n"
        "var total = D.clips.length ? D.clips[D.clips.length-1].end_s : 10;\n"
        "var comp = app.project.items.addComp(D.name, D.w, D.h, 1, total, D.fps);\n"
        "for (var i = 0; i < D.clips.length; i++) {\n"
        "  var f = new File(here.fsName + '/' + D.clips[i].file);\n"
        "  if (!f.exists) continue;\n"
        "  var item = app.project.importFile(new ImportOptions(f));\n"
        "  var layer = comp.layers.add(item);\n"
        "  layer.startTime = D.clips[i].start_s;\n"
        "  layer.inPoint = D.clips[i].start_s; layer.outPoint = D.clips[i].end_s;\n"
        "}\n"
        "for (var j = 0; j < D.texts.length; j++) {\n"
        "  var tl = comp.layers.addText(D.texts[j].text);\n"
        "  tl.startTime = D.texts[j].start_s; tl.inPoint = D.texts[j].start_s; tl.outPoint = D.texts[j].end_s;\n"
        "}\n"
        "var snd = new File(here.fsName + '/original-sound.wav');\n"
        "if (snd.exists) { var si = app.project.importFile(new ImportOptions(snd)); comp.layers.add(si); }\n"
        "comp.openInViewer();\n"
        "app.endUndoGroup();\n", "utf-8")
    (out / "README-AfterEffects.txt").write_text(
        "After Effects mein kholna:\n"
        "1. After Effects kholo.\n"
        "2. File > Scripts > Run Script File, phir KaliNagin-AfterEffects.jsx chuno.\n"
        "3. Comp ban jayega — clips order mein, text layers apne time par, awaaz neeche.\n"
        "4. Kisi clip ko apni video se badalna ho to Project panel mein us clip par right-click > Replace Footage.\n", "utf-8")


def _tc(seconds, fps):
    f = round(seconds * fps)
    return f"{f // int(fps * 3600):02}:{f // int(fps * 60) % 60:02}:{f // int(fps) % 60:02}:{f % int(fps):02}"


def _resolve(plan, fps, out, rows, texts):
    w, h = plan["output_size"]
    assets, spine = [], []
    for i, r in enumerate(rows, 1):
        assets.append(f'    <asset id="r{i}" name="clip-{i:02}" src="file://./{r["file"]}" '
                      f'start="0s" duration="{r["seconds"]}s" hasVideo="1" format="r0"/>')
        spine.append(f'        <asset-clip ref="r{i}" offset="{r["start_s"]}s" duration="{r["seconds"]}s" start="0s"/>')
    total = rows[-1]["end_s"] if rows else 0
    (out / "timeline.fcpxml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<fcpxml version="1.10">\n  <resources>\n'
        f'    <format id="r0" frameDuration="1/{round(fps)}s" width="{w}" height="{h}"/>\n'
        + "\n".join(assets) +
        f'\n  </resources>\n  <library><event name="Kali Nagin"><project name="{escape(plan["name"])}">'
        f'<sequence format="r0" duration="{total}s"><spine>\n' + "\n".join(spine) +
        "\n</spine></sequence></project></event></library>\n</fcpxml>\n", "utf-8")
    edl = [f"TITLE: {plan['name']}", "FCM: NON-DROP FRAME", ""]
    for i, r in enumerate(rows, 1):
        edl += [f"{i:03}  AX       V     C        {_tc(0, fps)} {_tc(r['seconds'], fps)} "
                f"{_tc(r['start_s'], fps)} {_tc(r['end_s'], fps)}",
                f"* FROM CLIP NAME: clip-{i:02}.mp4"]
    (out / "timeline.edl").write_text("\n".join(edl) + "\n", "utf-8")
    (out / "README-Resolve.txt").write_text(
        "DaVinci Resolve mein kholna:\n"
        "1. Resolve kholo, File > Import > Timeline, phir timeline.fcpxml chuno\n"
        "   (na khule to timeline.edl try karo).\n"
        "2. Clips order mein timeline par aa jayenge. Media offline dikhe to clips folder se relink karo.\n"
        "3. original-sound.wav audio track par 0s se lagao.\n"
        "4. texts-and-timing.txt dekh kar har text uske time par lagao (Resolve mein text Fusion/Text+ se banta hai).\n", "utf-8")


def export(folder, app):
    """Build the pack for one editor and return (folder, message)."""
    if app not in APPS:
        raise ValueError("That editor is not supported.")
    folder, plan, report, fps = _load(folder)
    out = folder / "exports" / app
    clips, rows, texts = _common(folder, plan, report, fps, out)
    if app == "capcut":
        _capcut(folder, plan, report, fps, out, clips, rows, texts)
    elif app == "vn":
        _vn(out)
    elif app == "aftereffects":
        _aftereffects(plan, fps, out, rows, texts)
    else:
        _resolve(plan, fps, out, rows, texts)
    return out, f"{APPS[app]} pack taiyaar hai — folder khul gaya hai, README se steps dekho."
