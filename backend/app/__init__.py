"""Loads backend/.env (OPENAI_API_KEY, optional OPENAI_MODEL and DATABASE_URL) before any module reads the environment.
Values already set in the environment win."""
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")
