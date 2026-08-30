# ZEOLUTION — Gemini Chatbot (Flask, direct free API)

A small local website: a Python/Flask backend that talks to Google's
Gemini API directly with a free API key, and a branded chat page in the
browser. The API key lives only on the server side — the browser never
sees it.

This version deliberately avoids any paid subscription (like RapidAPI) —
good for learning how the backend actually works, without billing to
worry about.

## 1. Get a free Gemini API key

Go to https://aistudio.google.com/app/apikey, sign in with a Google
account, and generate a key. No credit card, no subscription — just a
free tier with rate limits (a handful of requests per minute, a daily
cap). That's fine for learning; it just means don't hammer it with
rapid-fire requests.

## 2. Install dependencies

```
pip install -r requirements.txt
```

(Use a virtual environment if you want to keep this separate from other
Python projects: `python -m venv venv` then activate it before installing.)

## 3. Add your API key

Copy `.env.example` to a new file named `.env`, then edit it:

```
GEMINI_API_KEY=your_real_key_here
```

`.env` is already listed in `.gitignore` — if you push this project to
GitHub, your key will NOT be uploaded, as long as you don't rename or
remove that file.

## 4. Run it

```
python app.py
```

Then open http://127.0.0.1:5000 in your browser.

## How it works, step by step

1. You type a message and hit send. `script.js` adds it to an in-memory
   `history` array and sends the *whole* array to `/chat` as JSON —
   Gemini doesn't remember earlier turns on its own, so the full
   conversation has to be resent every time.
2. Flask's `/chat` route in `app.py` receives that JSON, reshapes it into
   the exact structure Google's API expects (`{"contents": [{"role":
   ..., "parts": [{"text": ...}]}]}`), and attaches your API key as a
   header — never in the URL, never sent to the browser.
3. `requests.post(...)` calls `https://generativelanguage.googleapis.com/
   v1beta/models/<model>:generateContent`.
4. Google's response has a fixed, documented shape:
   `candidates[0].content.parts[0].text` is the model's reply. The code
   pulls that out and sends just the text back to the browser as JSON.
5. `script.js` drops that text into the chat log and appends it to
   `history` so the next request includes it as context.

If you hit a `429` error, that's the free tier's rate limit — wait a
minute and try again, it's expected, not a bug in the code.

## Changing the model

```
GEMINI_MODEL=gemini-2.5-flash
```

Check https://ai.google.dev/gemini-api/docs/models for current model
names if this one ever stops working — Google's lineup changes over time.

## If you want this reachable outside your own machine

Right now this only runs on your computer (`127.0.0.1` = localhost). To make
it a public website, you'd deploy the Flask app to a host like Render,
Railway, or PythonAnywhere, and set `GEMINI_API_KEY` as an environment
variable in that host's dashboard (not in a committed `.env` file). At
that point you'd also want to move off the free tier's rate limits if
you expect real traffic — a separate step from anything here.
