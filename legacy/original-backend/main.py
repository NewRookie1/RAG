import os
import shutil
from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from rag_engine import add_pdf_to_index, ask_campusgpt

app = FastAPI(title="CampusGPT API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class QueryRequest(BaseModel):
    question: str


@app.post("/upload")
async def upload_pdf(file: UploadFile = File(...)):
    os.makedirs("uploads", exist_ok=True)
    file_path = os.path.join("uploads", file.filename)

    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    chunks_added = add_pdf_to_index(file_path)
    return {
        "status": "indexed",
        "filename": file.filename,
        "chunks_added": chunks_added,
    }


@app.post("/ask")
async def ask_endpoint(request: QueryRequest):
    answer, sources = ask_campusgpt(request.question)
    return {"answer": answer, "sources": sources}
