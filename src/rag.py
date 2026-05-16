from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_community.vectorstores import FAISS


class RAGPipeline:
    def __init__(self):
        self.db = None
        self.embeddings = HuggingFaceEmbeddings(
            model_name="sentence-transformers/all-MiniLM-L6-v2"
        )
        self.splitter = RecursiveCharacterTextSplitter(
            chunk_size=500,
            chunk_overlap=50
        )

    def load_and_index(self, pdf_path: str):
        loader = PyPDFLoader(pdf_path)
        docs = loader.load()
        chunks = self.splitter.split_documents(docs)
        self.db = FAISS.from_documents(chunks, self.embeddings)

    def retrieve(self, query: str, k: int = 3) -> list:
        if not self.db:
            return []
        results = self.db.similarity_search(query, k=k)
        return [doc.page_content for doc in results]

    def is_ready(self) -> bool:
        return self.db is not None
