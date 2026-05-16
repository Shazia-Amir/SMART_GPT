import os
from pathlib import Path
from langchain_openai import ChatOpenAI
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage
from dotenv import load_dotenv

load_dotenv(dotenv_path=Path(__file__).resolve().parent.parent / ".env", encoding="utf-8-sig")

SYSTEM_PROMPT = """You are SMART GPT, an intelligent and helpful AI assistant.
You provide clear, accurate, and thoughtful responses.
When given document context, base your answer on that context.
Always be concise but thorough."""


def get_llm():
    api_key = os.getenv("OPENROUTER_API_KEY")
    if not api_key:
        raise ValueError("OPENROUTER_API_KEY not found in .env file!")
    return ChatOpenAI(
        base_url="https://openrouter.ai/api/v1",
        api_key=api_key,
        model="openrouter/auto",
        temperature=0.7,
    )


def get_chat_response(user_message: str, history: list, context: list = None) -> str:
    llm = get_llm()
    messages = [SystemMessage(content=SYSTEM_PROMPT)]

    for msg in history[-10:]:
        if msg["role"] == "user":
            messages.append(HumanMessage(content=msg["content"]))
        elif msg["role"] == "assistant":
            messages.append(AIMessage(content=msg["content"]))

    if context:
        context_text = "\n\n".join([f"[Source {i+1}]: {c}" for i, c in enumerate(context)])
        user_message = f"Based on the following document context:\n\n{context_text}\n\nAnswer this question: {user_message}"

    messages.append(HumanMessage(content=user_message))
    response = llm.invoke(messages)
    return response.content
