import os
import numpy as np
import faiss
from pypdf import PdfReader
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv()
genai.configure(api_key=os.getenv("GEMINI_API_KEY"))

GEN_MODEL_NAME = "gemini-2.5-flash"
EMBED_MODEL_NAME = "models/gemini-embedding-001"
gen_model = genai.GenerativeModel(GEN_MODEL_NAME)

# Global state to store indexed chunks, FAISS index, and chat memory
all_chunks = []
vector_index = None
chat_history = []


def embed_texts(texts, task_type="retrieval_document"):
    """Generates normalized float32 numpy embeddings using Gemini."""
    result = genai.embed_content(
        model=EMBED_MODEL_NAME,
        content=texts,
        task_type=task_type,
    )
    embeddings = np.array(result["embedding"], dtype="float32")
    if embeddings.ndim == 1:
        embeddings = np.expand_dims(embeddings, axis=0)
    return embeddings


def load_pdf(file_path):
    reader = PdfReader(file_path)
    source_name = os.path.basename(file_path)
    pages_data = []

    for i, page in enumerate(reader.pages, start=1):
        text = (page.extract_text() or "").strip()
        if text:
            pages_data.append({"source": source_name, "page": i, "text": text})
    return pages_data


def chunk_pages(pages_data, chunk_size=150, overlap=30):
    chunks = []
    chunk_id = len(all_chunks)

    for page in pages_data:
        words = page["text"].split()
        start = 0
        while start < len(words):
            end = start + chunk_size
            chunk_text = " ".join(words[start:end])
            chunks.append({
                "id": chunk_id,
                "text": chunk_text,
                "source": page["source"],
                "page": page["page"],
            })
            chunk_id += 1
            if end >= len(words):
                break
            start = end - overlap
    return chunks


def add_pdf_to_index(file_path: str):
    """Extracts, chunks, embeds, and appends a PDF to the FAISS index."""
    global all_chunks, vector_index

    pages_data = load_pdf(file_path)
    new_chunks = chunk_pages(pages_data, chunk_size=150, overlap=30)
    if not new_chunks:
        return 0

    texts = [c["text"] for c in new_chunks]
    embeddings = embed_texts(texts, task_type="retrieval_document")
    faiss.normalize_L2(embeddings)

    if vector_index is None:
        dim = embeddings.shape[1]
        vector_index = faiss.IndexFlatIP(dim)

    vector_index.add(embeddings)
    all_chunks.extend(new_chunks)
    return len(new_chunks)


def retrieve_relevant_chunks(question, top_k=4):
    if vector_index is None or not all_chunks:
        return []

    query_embedding = embed_texts([question], task_type="retrieval_query")
    faiss.normalize_L2(query_embedding)

    scores, indices = vector_index.search(query_embedding, top_k)
    results = []
    for score, idx in zip(scores[0], indices[0]):
        if idx == -1 or idx >= len(all_chunks):
            continue
        chunk = all_chunks[idx].copy()
        chunk["score"] = float(score)
        results.append(chunk)
    return results


def build_prompt(question, retrieved_chunks):
    context_blocks = [
        f"[Source: {c['source']}, Page: {c['page']}]\n{c['text']}"
        for c in retrieved_chunks
    ]
    context = "\n\n---\n\n".join(context_blocks)

    history_text = ""
    if chat_history:
        for turn in chat_history[-6:]:
            history_text += f"{turn['role'].capitalize()}: {turn['content']}\n"

    return f"""You are CampusGPT, an AI learning assistant for students.
Answer ONLY using the context below, which comes from the student's own
uploaded documents.

If the answer is not present in the context, reply exactly with:
"I couldn't find that information in the uploaded PDF(s)."

Cite the source and page for any fact you use, like this: (Source: file.pdf, Page: 3)

Previous conversation (if relevant):
{history_text}

Context:
{context}

Question:
{question}
"""


def ask_campusgpt(question: str, top_k=4):
    retrieved = retrieve_relevant_chunks(question, top_k=top_k)

    if not retrieved:
        answer = "I couldn't find that information in the uploaded PDF(s)."
    else:
        prompt = build_prompt(question, retrieved)
        response = gen_model.generate_content(prompt)
        answer = response.text

    chat_history.append({"role": "user", "content": question})
    chat_history.append({"role": "assistant", "content": answer})

    # Format unique sources + pages to display on the Next.js frontend
    sources = list({f"{c['source']} (Page {c['page']})" for c in retrieved})
    return answer, sources
