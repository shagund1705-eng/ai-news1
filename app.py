
import re
from html import unescape

import feedparser
import torch
from flask import Flask, render_template, jsonify, request
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM

app = Flask(__name__)

# Load FLAN-T5 Small locally
MODEL_NAME = "google/flan-t5-small"

print("Loading FLAN-T5 model...")
tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)
model = AutoModelForSeq2SeqLM.from_pretrained(MODEL_NAME)
model.eval()
print("FLAN-T5 model loaded successfully!")

# News RSS feeds
NEWS_FEEDS = [
    {
        "url": "https://news.google.com/rss/search?q=artificial+intelligence&hl=en-IN&gl=IN&ceid=IN:en",
        "category": "AI"
    },
    {
        "url": "https://news.google.com/rss/search?q=technology&hl=en-IN&gl=IN&ceid=IN:en",
        "category": "Technology"
    },
    {
        "url": "https://news.google.com/rss/search?q=machine+learning&hl=en-IN&gl=IN&ceid=IN:en",
        "category": "Research"
    }
]


def clean_text(text):
    text = re.sub(r"<[^>]+>", "", text)
    return unescape(text).strip()


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/api/news")
def get_news():
    articles = []

    for feed in NEWS_FEEDS:
        try:
            parsed = feedparser.parse(feed["url"])

            for entry in parsed.entries[:10]:
                articles.append({
                    "title": entry.get("title", "Untitled"),
                    "description": clean_text(
                        entry.get("summary", "No description available")
                    ),
                    "link": entry.get("link", "#"),
                    "published": entry.get("published", "Recently"),
                    "category": feed["category"],
                    "summary": ""
                })

        except Exception as error:
            print("News feed error:", error)

    if not articles:
        return jsonify({"error": "No news articles received"}), 503

    return jsonify({"articles": articles})


@app.route("/api/summarize", methods=["POST"])
def summarize():
    data = request.get_json(silent=True) or {}

    title = data.get("title", "")
    description = data.get("description", "")

    if not title and not description:
        return jsonify({"error": "No article content provided"}), 400

    try:
        article_text = (
            "Summarize this news article in 3 simple sentences. "
            "Use clear and easy language.\n\n"
            f"Title: {title}\n"
            f"Article: {description}"
        )

        inputs = tokenizer(
            article_text,
            return_tensors="pt",
            truncation=True,
            max_length=512
        )

        with torch.no_grad():
            outputs = model.generate(
                **inputs,
                max_new_tokens=100,
                min_new_tokens=15,
                num_beams=4,
                early_stopping=True
            )

        summary = tokenizer.decode(
            outputs[0],
            skip_special_tokens=True
        )

        return jsonify({"summary": summary})

    except Exception as error:
        print("Summarization error:", error)
        return jsonify({
            "error": "Could not generate summary. Please try again."
        }), 500


if __name__ == "__main__":
    app.run(debug=True)
