import { useEffect, useState } from 'react'

const emptyDraft = { id: null, title: '', content: '' }

async function request(path, options) {
  const response = await fetch(path, options)

  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error ?? `요청 실패 (${response.status})`)
  }

  if (response.status === 204) return null
  return response.json()
}

export default function App() {
  const [posts, setPosts] = useState([])
  const [draft, setDraft] = useState(emptyDraft)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    request('/api/posts', { signal: controller.signal })
      .then(({ posts }) => setPosts(posts))
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [])

  async function savePost(event) {
    event.preventDefault()
    const { id, title, content } = draft
    const editing = id !== null

    setSaving(true)
    setError('')

    try {
      const saved = await request(editing ? `/api/posts/${id}` : '/api/posts', {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content }),
      })

      setPosts((current) =>
        editing
          ? current.map((post) => (post.id === id ? saved : post))
          : [saved, ...current],
      )
      setDraft(emptyDraft)
    } catch (error) {
      setError(error.message)
    } finally {
      setSaving(false)
    }
  }

  async function deletePost(id) {
    if (!window.confirm('이 게시글을 삭제할까요?')) return

    setSaving(true)
    setError('')

    try {
      await request(`/api/posts/${id}`, { method: 'DELETE' })
      setPosts((current) => current.filter((post) => post.id !== id))
      if (draft.id === id) setDraft(emptyDraft)
    } catch (error) {
      setError(error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <main>
      <h1>개발 실습 기록 게시판·자동 배포·시연용</h1>
      <form onSubmit={savePost}>
        <fieldset disabled={loading || saving}>
          <legend>{draft.id === null ? '게시글 작성' : '게시글 수정'}</legend>
          <label>
            제목
            <input
              value={draft.title}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              required
              maxLength={120}
            />
          </label>
          <label>
            본문
            <textarea
              value={draft.content}
              onChange={(event) => setDraft({ ...draft, content: event.target.value })}
              required
              rows={4}
            />
          </label>
          <button type="submit">{draft.id === null ? '작성' : '수정 저장'}</button>
          {draft.id !== null && (
            <button type="button" onClick={() => setDraft(emptyDraft)}>취소</button>
          )}
        </fieldset>
      </form>
      {error && <p role="alert">{error}</p>}

      <h2>게시글 목록</h2>
      {loading && <p>불러오는 중입니다.</p>}
      {!loading && !error && posts.length === 0 && <p>게시글이 없습니다.</p>}
      {posts.map((post) => (
        <article key={post.id}>
          <h3>{post.title}</h3>
          <p>{post.content}</p>
          <button type="button" disabled={saving} onClick={() => setDraft(post)}>수정</button>
          <button type="button" disabled={saving} onClick={() => deletePost(post.id)}>삭제</button>
        </article>
      ))}
    </main>
  )
}
