import psycopg2
from psycopg2 import pool
from psycopg2.extras import RealDictCursor
from contextlib import contextmanager
from typing import Generator
from config import settings

class DatabaseConnection:
    _pool: pool.SimpleConnectionPool = None

    @classmethod
    def initialize(cls):
        if cls._pool is None:
            cls._pool = pool.SimpleConnectionPool(
                minconn=1,
                maxconn=10,
                dsn=settings.DATABASE_URL
            )
            print(">>> PostgreSQL Connection Pool Initialized (Read-Only Mode)")

    @classmethod
    def close(cls):
        if cls._pool is not None:
            cls._pool.closeall()
            cls._pool = None
            print(">>> PostgreSQL Connection Pool Closed")

    @classmethod
    @contextmanager
    def get_cursor(cls) -> Generator[RealDictCursor, None, None]:
        if cls._pool is None:
            cls.initialize()
            
        conn = cls._pool.getconn()
        # Set session to READ ONLY untuk keamanan mutlak data
        conn.set_session(readonly=True, autocommit=True)
        try:
            with conn.cursor(cursor_factory=RealDictCursor) as cursor:
                yield cursor
        finally:
            cls._pool.putconn(conn)

def execute_readonly_query(query: str, params: tuple = ()) -> list[dict]:
    """Helper fungsi untuk menjalankan parameterized query read-only."""
    with DatabaseConnection.get_cursor() as cursor:
        cursor.execute(query, params)
        records = cursor.fetchall()
        return [dict(row) for row in records]

