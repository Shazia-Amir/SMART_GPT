import os
from pathlib import Path
from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv

# Load .env from same directory as app.py
load_dotenv(dotenv_path=Path(__file__).resolve().parent / ".env", encoding="utf-8-sig")

from src.chatbot import get_chat_response
from src.rag import RAGPipeline

app = Flask(__name__)
app.secret_key = os.getenv("SECRET_KEY", "smartgpt-secret-key")

rag = RAGPipeline()


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/chat", methods=["POST"])
def chat():
    data = request.get_json()
    user_message = data.get("message", "").strip()
    history = data.get("history", [])

    if not user_message:
        return jsonify({"error": "Message cannot be empty"}), 400

    try:
        response = get_chat_response(user_message, history)
        return jsonify({"response": response, "status": "success"})
    except Exception as e:
        return jsonify({"error": str(e), "status": "error"}), 500


@app.route("/api/upload-pdf", methods=["POST"])
def upload_pdf():
    if "file" not in request.files:
        return jsonify({"error": "No file uploaded"}), 400

    file = request.files["file"]
    if file.filename == "" or not file.filename.endswith(".pdf"):
        return jsonify({"error": "Please upload a valid PDF file"}), 400

    save_path = os.path.join("data", file.filename)
    file.save(save_path)

    try:
        rag.load_and_index(save_path)
        return jsonify({"message": f"{file.filename} uploaded and indexed successfully!", "status": "success"})
    except Exception as e:
        return jsonify({"error": str(e), "status": "error"}), 500


@app.route("/api/rag-query", methods=["POST"])
def rag_query():
    data = request.get_json()
    query = data.get("query", "").strip()

    if not query:
        return jsonify({"error": "Query cannot be empty"}), 400

    if not rag.is_ready():
        return jsonify({"error": "No PDF loaded yet. Please upload a PDF first."}), 400

    try:
        results = rag.retrieve(query)
        response = get_chat_response(query, [], context=results)
        return jsonify({"response": response, "sources": results, "status": "success"})
    except Exception as e:
        return jsonify({"error": str(e), "status": "error"}), 500


@app.route("/api/clear", methods=["POST"])
def clear_chat():
    return jsonify({"message": "Chat cleared", "status": "success"})


if __name__ == "__main__":
    app.run(debug=False, port=5000, host="127.0.0.1")
