"""Read-only LangChain chatbot for pharmacy_inventory.db.

Run with:
    streamlit run pharmacy_rag_chatbot.py

Required environment variable:
    GROQ_API_KEY=your_groq_api_key in .env
"""

from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Any

import streamlit as st
from dotenv import load_dotenv
from langchain_classic.chains import create_sql_query_chain
from langchain_community.utilities import SQLDatabase
from langchain_groq import ChatGroq
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser


BASE_DIR = Path(__file__).resolve().parent
DATABASE_PATH = BASE_DIR / "pharmacy_inventory.db"
MODEL_NAME = "openai/gpt-oss-120b"

load_dotenv(BASE_DIR / ".env", override=True)


@st.cache_resource
def get_database() -> SQLDatabase:
    """Create one cached SQLDatabase connection for the app session."""
    if not DATABASE_PATH.exists():
        raise FileNotFoundError(f"Database not found: {DATABASE_PATH}")
    return SQLDatabase.from_uri(f"sqlite:///{DATABASE_PATH.as_posix()}")


@st.cache_resource
def get_llm() -> ChatGroq:
    """Create the Groq-hosted OpenAI-compatible model client."""
    if not os.getenv("GROQ_API_KEY"):
        raise RuntimeError("GROQ_API_KEY is not set in the environment.")

    return ChatGroq(
        model=MODEL_NAME,
        temperature=0,
    )


def clean_sql(raw_sql: str) -> str:
    """Extract a single read-only SQL statement from the model output."""
    sql = raw_sql.strip()
    fenced_match = re.search(
        r"```(?:sql)?\s*(.*?)```", sql, flags=re.IGNORECASE | re.DOTALL
    )
    if fenced_match:
        sql = fenced_match.group(1).strip()

    statement_match = re.search(
        r"\b(?:SELECT|WITH)\b.*", sql, flags=re.IGNORECASE | re.DOTALL
    )
    if statement_match:
        sql = statement_match.group(0).strip()

    return sql.rstrip(";").strip()


def validate_read_only_sql(sql: str) -> None:
    """Reject anything except one SELECT/WITH statement before execution."""
    normalized = re.sub(r"\s+", " ", sql.strip()).lower()
    if not re.match(r"^(select|with)\b", normalized):
        raise ValueError("Only SELECT queries are allowed.")
    if ";" in sql:
        raise ValueError("Multiple SQL statements are not allowed.")

    blocked_words = (
        "insert ",
        "update ",
        "delete ",
        "drop ",
        "alter ",
        "create ",
        "replace ",
        "attach ",
        "detach ",
        "pragma ",
    )
    if any(word in normalized for word in blocked_words):
        raise ValueError(
            "The generated query contains a write or database-control operation."
        )


def answer_question(question: str) -> dict[str, Any]:
    """Generate SQL, execute it, and summarize the result for the user."""
    database = get_database()
    llm = get_llm()

    sql_chain = create_sql_query_chain(llm, database)
    raw_sql = sql_chain.invoke({"question": question})
    sql = clean_sql(str(raw_sql))
    validate_read_only_sql(sql)

    result = database.run(sql)
    answer_prompt = ChatPromptTemplate.from_messages(
        [
            (
                "system",
                "You answer pharmacy database questions using only the SQL result provided. "
                "Be concise, mention the relevant period or filters, and do not invent values.",
            ),
            (
                "human",
                "Question: {question}\nSQL query: {sql}\nSQL result: {result}\n"
                "Write the final answer in natural language.",
            ),
        ]
    )
    answer_chain = answer_prompt | llm | StrOutputParser()
    answer = answer_chain.invoke({"question": question, "sql": sql, "result": result})

    return {"answer": answer, "sql": sql, "result": result}


st.set_page_config(page_title="Pharmacy Database Chatbot", page_icon="💊")
st.title("Pharmacy Database Chatbot")
st.caption("Ask questions about medicines, inventory, and sales.")

try:
    get_database()
    get_llm()
except Exception as error:
    st.error(str(error))
    st.stop()

if "messages" not in st.session_state:
    st.session_state.messages = []

for message in st.session_state.messages:
    with st.chat_message(message["role"]):
        st.markdown(message["content"])
        if message.get("sql"):
            with st.expander("Generated SQL"):
                st.code(message["sql"], language="sql")

question = st.chat_input("Example: What was the total number of sales in August 2025?")

if question:
    st.session_state.messages.append({"role": "user", "content": question})
    with st.chat_message("user"):
        st.markdown(question)

    with st.chat_message("assistant"):
        with st.spinner("Querying the pharmacy database..."):
            try:
                response = answer_question(question)
                st.markdown(response["answer"])
                with st.expander("Generated SQL"):
                    st.code(response["sql"], language="sql")
                st.session_state.messages.append(
                    {
                        "role": "assistant",
                        "content": response["answer"],
                        "sql": response["sql"],
                    }
                )
            except Exception as error:
                error_message = f"I could not answer that question: {error}"
                st.error(error_message)
                st.session_state.messages.append(
                    {"role": "assistant", "content": error_message}
                )
