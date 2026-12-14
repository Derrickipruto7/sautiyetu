# Sauti Yetu — Our Voices

An open, community-built dataset of **Kenyan languages**. Anyone can add everyday phrases in their mother tongue, as text and in their own voice, straight from a phone browser. No account, no install, no server.

**Live app:** enable GitHub Pages (Settings → Pages → `main` → `/ (root)`) and open `https://<your-username>.github.io/sautiyetu/`.

## How it works
1. A contributor agrees to the consent notice (18+, public release under CC0 or CC BY 4.0).
2. They pick their language, see an English phrase, type it in their language and optionally record themselves saying it. 114 phrases across 13 everyday topics. There are points, streaks and badges to keep it fun.
3. Everything is saved **on their device** (IndexedDB). Nothing is uploaded automatically.
4. They tap **Export** and download a zip, then open an issue on this repo and drag the zip in.
5. Maintainers merge accepted zips into the dataset (see below).

## Merge contributions (maintainers)
Download the zips from issues into a folder, then:
```
python tools/merge.py contributions/ -o dataset/
python tools/merge.py contributions/ -o dataset/ --remove <contributor-id>   # honour a removal request
pytest -q
```
The tool (standard library only) validates each zip, rejects unsafe file paths, unknown licences and rows with neither text nor audio, keeps the newest entry per contributor/language/phrase, and writes `dataset/metadata.csv`, `dataset/audio/` and `dataset/stats.json`.

## Privacy and data protection
Voice recordings are personal data (Kenya Data Protection Act, 2019). The app collects only a random contributor ID, the language/dialect, and optionally age group, gender and county. No names, phone numbers or emails. Contributors must be 18+, are told that submitted data becomes public, and can request removal using their contributor ID. Maintainers should honour removal requests promptly and keep the raw zips private once merged.

## Add phrases or languages
Edit `prompts.js` (never renumber an existing id) and the `LANGUAGES` list in `app.js`.

## Licences
Code: MIT. Dataset: each contribution carries its own licence (CC0-1.0 or CC-BY-4.0) in `metadata.csv`.
