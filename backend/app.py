import os

import psycopg
from flask import Flask, request
from psycopg.rows import dict_row

app = Flask(__name__)


def connect_db():
    return psycopg.connect(
        host=os.getenv("POSTGRES_HOST", "127.0.0.1"),
        port=os.getenv("POSTGRES_PORT", "15432"),
        dbname=os.getenv("POSTGRES_DB", "cloudboard"),
        user=os.getenv("POSTGRES_USER", "board_app"),
        password=os.environ["POSTGRES_PASSWORD"],
        connect_timeout=3,
        row_factory=dict_row,
    )


@app.get("/api/posts")
def list_posts():
    with connect_db() as conn:
        posts = conn.execute(
            "SELECT id, title, content FROM posts ORDER BY id DESC"
        ).fetchall()
    return {"posts": posts}


def read_post_fields():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return None, "JSON 객체를 보내주세요."

    title = data.get("title")
    content = data.get("content")
    if not isinstance(title, str) or not 1 <= len(title.strip()) <= 120:
        return None, "제목은 1~120자로 입력해주세요."
    if not isinstance(content, str) or not content.strip():
        return None, "본문을 입력해주세요."

    return (title.strip(), content.strip()), None


@app.post("/api/posts")
def create_post():
    fields, error = read_post_fields()
    if error:
        return {"error": error}, 400

    with connect_db() as conn:
        post = conn.execute(
            """
            INSERT INTO posts (title, content)
            VALUES (%s, %s)
            RETURNING id, title, content
            """,
            fields,
        ).fetchone()

    return post, 201


@app.put("/api/posts/<int:post_id>")
def update_post(post_id):
    fields, error = read_post_fields()
    if error:
        return {"error": error}, 400

    title, content = fields
    with connect_db() as conn:
        post = conn.execute(
            """
            UPDATE posts
            SET title = %s, content = %s
            WHERE id = %s
            RETURNING id, title, content
            """,
            (title, content, post_id),
        ).fetchone()

    if post is None:
        return {"error": "게시글을 찾을 수 없습니다."}, 404
    return post, 200


@app.delete("/api/posts/<int:post_id>")
def delete_post(post_id):
    with connect_db() as conn:
        deleted = conn.execute(
            "DELETE FROM posts WHERE id = %s RETURNING id",
            (post_id,),
        ).fetchone()

    if deleted is None:
        return {"error": "게시글을 찾을 수 없습니다."}, 404
    return "", 204
