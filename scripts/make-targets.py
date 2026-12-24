"""Writes server/targets.json: the sounds each lesson should contain.

Run after changing src/data/course.js:  pip install pronunciada==1.4.1 && python scripts/make-targets.py
"""
import json
import pathlib
import subprocess

from pronunciada.core import phones_for

root = pathlib.Path(__file__).resolve().parent.parent
course = (root / "src/data/course.js").as_uri()
code = f"import('{course}').then((c) => console.log(JSON.stringify([...c.LESSONS.map((l) => l.text)])))"
texts = json.loads(subprocess.check_output(["node", "-e", code]))
targets = {text: phones_for(text, "en") for text in texts}
# The dictionary has only "candi-dayts"; the noun is usually said "candi-dits", as the teacher does.
for target in targets.values():
    for word in target["words"]:
        if word["text"] == "candidates":
            phone = next(p for s in word["syllables"] for p in s["phones"] if p["ipa"] == "eɪ")
            phone["alts"] = [["ə", 0], ["ɪ", 0]]
(root / "server/targets.json").write_text(json.dumps(targets, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
print(len(targets), "targets")
