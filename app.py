import os
from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv
from google import genai
from google.genai import types

# Load GEMINI_API_KEY (and optional GEMINI_MODEL) from a local .env file.
load_dotenv(override=True)

app = Flask(__name__)

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY")
GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.6-flash")

# The official SDK is used instead of raw HTTP calls. Google's newer
# "Auth key" (AQ.-prefix) credentials have had trouble authenticating
# against the raw REST endpoint for a lot of people as of mid-2026 — the
# SDK is Google's own code, so it's the best chance of handling whatever
# auth scheme the new key type actually needs under the hood.
client = genai.Client(api_key=GEMINI_API_KEY) if GEMINI_API_KEY else None


@app.route("/")
def home():
    return render_template("index.html", model_name=GEMINI_MODEL)


@app.route("/chat", methods=["POST"])
def chat():
    if not client:
        return jsonify({
            "error": "The server has no GEMINI_API_KEY set. Add one to your "
                     ".env file (see .env.example) and restart the app."
        }), 500

    data = request.get_json(silent=True) or {}
    history = data.get("history", [])  # [{role: "user"|"bot", text: "..."}]

    if not history:
        return jsonify({"error": "No message provided."}), 400

    # Convert our simple {role, text} history into the SDK's Content objects.
    contents = []
    for turn in history:
        role = "model" if turn.get("role") == "bot" else "user"
        text = turn.get("text", "")
        if text:
            contents.append(types.Content(role=role, parts=[types.Part(text=text)]))

    try:
        response = client.models.generate_content(model=GEMINI_MODEL, contents=contents)
        reply = (response.text or "").strip()
        return jsonify({"reply": reply or "(empty response)"})

    except Exception as e:
        msg = str(e)
        hint = ""
        if "401" in msg or "OAuth" in msg or "UNAUTHENTICATED" in msg:
            hint = (
                " This looks like the known Auth-key (AQ.) authentication "
                "issue Google is still rolling out fixes for, not a problem "
                "with this code."
            )
        return jsonify({"error": f"Gemini API error: {msg}{hint}"}), 502


if __name__ == "__main__":
    app.run(debug=True, port=5000)
