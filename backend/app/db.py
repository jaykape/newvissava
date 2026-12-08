"""Connection pool. Each request gets one connection inside one transaction."""
import os
from collections.abc import Iterator

from psycopg import Connection
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

# The local PostgreSQL 19 on this machine listens on port 5433 (5432 is not in use).
DATABASE_URL = os.environ.get(
    "DATABASE_URL",
    "postgresql://postgres:admin@127.0.0.1:5433/test-vissava",
)

pool = ConnectionPool(
    DATABASE_URL,
    kwargs={"row_factory": dict_row},
    min_size=1,
    max_size=10,
    open=False,
)


def get_conn() -> Iterator[Connection]:
    """FastAPI dependency: commits when the request succeeds, rolls back on any error."""
    with pool.connection() as conn:
        with conn.transaction():
            yield conn
