import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import {
  useUserConversations,
  useConversationMessages,
  useReplyInChat,
  useUserSecurity,
  useUserNotes,
  useAddUserNote,
  useUpdateUserNote,
  useDeleteUserNote,
  useClearLegacyNote,
} from '../../hooks/useAdminUserProfile'
import { TAG_OPTIONS } from '../../utils/userAdmin'
import { UPIcon } from './UPIcons'
import { fmtClock, fmtDate, fmtDateTime, initials, avatarColor, listTime } from './upUtils'

const Loading = () => <div className="up-state">Loading…</div>
const ErrorState = ({ error, onRetry }) => (
  <div className="up-state error">
    <span>{error?.message || 'Could not load this section.'}</span>
    {onRetry && <button type="button" className="up-link" onClick={onRetry}>Try again</button>}
  </div>
)

/* ───────────────────────── Messages ───────────────────────── */

export const MessagesTab = ({ user, go, act }) => {
  const { data, isLoading, error, refetch } = useUserConversations(user._id)
  const convs = data?.data?.conversations || []
  const total = data?.data?.totalMessages || 0
  const [sel, setSel] = useState(null)
  const [mobileThread, setMobileThread] = useState(false)
  const [draft, setDraft] = useState('')
  const endRef = useRef(null)
  const reply = useReplyInChat()

  useEffect(() => { setSel(null); setMobileThread(false); setDraft('') }, [user._id])
  useEffect(() => {
    if (!sel && convs.length) setSel(convs[0]._id)
  }, [convs, sel])

  const current = convs.find((c) => c._id === sel) || null
  const thread = useConversationMessages(user._id, current?._id)
  const msgs = useMemo(() => [...(thread.data?.data || [])].reverse(), [thread.data])

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }) }, [msgs.length, sel])

  const send = async () => {
    const text = draft.trim()
    if (!text || !current) return
    try {
      await reply.mutateAsync({ chatId: current._id, message: text })
      setDraft('')
      go.showToast('Reply sent as Admin')
    } catch (e) {
      go.showToast(e?.message || 'Could not send the reply')
    }
  }

  return (
    <div className="up">
      <div className="up-card up-msgs-card">
        <div className="up-head-row msgs-head">
          <h3 className="up-h xl">Messages ({total.toLocaleString('en-US')})</h3>
          <div className="up-head-btns">
            <button type="button" className="up-btn outline sm" onClick={() => act('email')}><UPIcon name="mail" size={14} /> Email</button>
            <button type="button" className="up-btn outline sm" onClick={() => act('sms')}><UPIcon name="phoneCall" size={14} /> SMS</button>
            <button type="button" className="up-btn dark" onClick={() => act('newMessage')}>
              <UPIcon name="plus" size={14} stroke={2.4} /> New Message
            </button>
          </div>
        </div>

        {isLoading ? <Loading /> : error ? <ErrorState error={error} onRetry={refetch} /> : !convs.length ? (
          <div className="up-empty">No conversations yet. Use New Message to start a support chat with this user.</div>
        ) : (
          <div className={`up-msgs${mobileThread ? ' show-thread' : ''}`}>
            <ul className="up-convs">
              {convs.map((c) => (
                <li key={c._id}>
                  <button
                    type="button"
                    className={`up-conv${c._id === sel ? ' on' : ''}`}
                    onClick={() => { setSel(c._id); setMobileThread(true) }}
                  >
                    <span className="up-av" style={{ background: avatarColor(c.other._id) }}>
                      {c.other.imgUrl ? <img src={c.other.imgUrl} alt="" /> : initials(c.other.name)}
                    </span>
                    <span className="up-conv-m">
                      <span className="up-conv-top"><b>{c.other.name || 'Unknown'}</b><time>{listTime(c.lastMessage?.at)}</time></span>
                      <span className="up-conv-prev">
                        <em>{c.lastMessage ? `${c.lastMessage.fromUser ? 'You: ' : ''}${c.lastMessage.content}` : 'No messages'}</em>
                        {c.unread > 0 ? <i className="up-unread" aria-label={`${c.unread} unread`} /> : null}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            <div className="up-thread">
              {current && (
                <>
                  <div className="up-thread-head">
                    <button type="button" className="up-back" onClick={() => setMobileThread(false)} aria-label="Back to conversations">
                      <UPIcon name="chevLeft" size={18} />
                    </button>
                    <span className="up-av sm" style={{ background: avatarColor(current.other._id) }}>
                      {current.other.imgUrl ? <img src={current.other.imgUrl} alt="" /> : initials(current.other.name)}
                    </span>
                    <div className="up-thread-who">
                      <b>{current.other.name}</b>
                      {current.property ? <span>RE: {current.property.address}</span> : null}
                    </div>
                    {current.other.phone ? (
                      <a className="up-iconbtn" href={`tel:${current.other.phone}`} aria-label="Call"><UPIcon name="phoneCall" size={16} /></a>
                    ) : null}
                    <button type="button" className="up-iconbtn" aria-label="Open in Chats" title="Open in Chats" onClick={() => go.navigate(`/admin/chats?user=${user._id}`)}>
                      <UPIcon name="more" size={18} />
                    </button>
                  </div>

                  <div className="up-bubbles">
                    {thread.isLoading ? <Loading /> : !msgs.length ? (
                      <div className="up-empty">No messages in this conversation.</div>
                    ) : msgs.map((m) => {
                      const mine = String(m.user) === String(user._id)
                      const kind = m.fromAdmin ? 'admin' : mine ? 'me' : 'them'
                      return (
                        <div key={m._id} className={`up-bub-wrap ${kind}`}>
                          {kind === 'admin' ? <small className="up-bub-by">Admin (support)</small> : null}
                          <div className={`up-bub ${kind}`}>{m.content}</div>
                          <span className="up-bub-time">
                            {fmtClock(m.createdAt)}
                            {kind !== 'them' ? <UPIcon name="check" size={11} stroke={2.6} className={m.isRead ? 'seen' : ''} /> : null}
                            {kind !== 'them' && m.isRead ? <span className="up-seen">Seen</span> : null}
                          </span>
                        </div>
                      )
                    })}
                    <div ref={endRef} />
                  </div>

                  <form className="up-compose" onSubmit={(e) => { e.preventDefault(); send() }}>
                    <span className="up-clip" aria-hidden="true"><UPIcon name="paperclip" size={17} /></span>
                    <input
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Type a message…"
                      maxLength={2000}
                      aria-label="Type a message"
                    />
                    <button type="submit" className="up-send" disabled={!draft.trim() || reply.isPending} aria-label="Send">
                      <UPIcon name="send" size={16} />
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/* ───────────────────────── Security ───────────────────────── */

const STATUS_COPY = {
  active: { label: 'Active', text: 'This account can sign in and use the platform.' },
  paused: { label: 'Paused', text: 'Sign-in is blocked until the account is reactivated.' },
  suspended: { label: 'Suspended', text: 'Sign-in is blocked. Reactivate to restore access.' },
}

const ACTION_LABEL = {
  status_changed: 'Account status changed',
  password_reset: 'Password reset',
  impersonated: 'Admin signed in as user',
  email_verified: 'Email verified',
  match_alerts_changed: 'Match alerts changed',
  subscription_changed: 'Subscription changed',
}

export const SecurityTab = ({ user, act }) => {
  const { user: viewer } = useAuth()
  const { data, isLoading, error, refetch } = useUserSecurity(user._id)
  const [all, setAll] = useState(false)
  if (isLoading) return <div className="up"><Loading /></div>
  if (error) return <div className="up"><ErrorState error={error} onRetry={refetch} /></div>
  const d = data.data
  const st = STATUS_COPY[d.account.status] || STATUS_COPY.active
  const logins = all ? d.logins : d.logins.slice(0, 3)
  const blocked = d.account.status !== 'active'

  return (
    <div className="up">
      <div className="up-card">
        <h3 className="up-h xl">Security &amp; Access</h3>
        <div className="up-tiles">
          <div className="up-tile">
            <span className={`up-tile-ico ${d.verification.email ? 'green' : 'gold'}`}><UPIcon name="shieldCheck" size={26} stroke={1.6} /></span>
            <div>
              <b>{d.verification.email ? 'Account Verified' : 'Not Verified'}</b>
              <span>{d.verification.email ? 'Email verified' : 'Email not verified'}</span>
            </div>
            {!d.verification.email && (
              <button type="button" className="up-pill-btn" onClick={() => act('verifyEmail')}>Verify</button>
            )}
          </div>
          <div className="up-tile">
            <span className="up-tile-ico gold"><UPIcon name="lock" size={26} stroke={1.6} /></span>
            <div>
              <b>Two-Factor Auth</b>
              <span>Not available yet</span>
            </div>
          </div>
        </div>

        <div className="up-head-row tight login">
          <h4 className="up-h2">Recent Login Activity</h4>
          {d.logins.length > 3 && (
            <button type="button" className="up-link" onClick={() => setAll((v) => !v)}>{all ? 'Show less' : 'View All'}</button>
          )}
        </div>
        {!d.logins.length ? (
          <div className="up-empty">No login has been recorded for this user yet.</div>
        ) : (
          <ul className="up-logins">
            {logins.map((l, i) => (
              <li key={l.id}>
                <span className="up-dev"><UPIcon name={l.device === 'mobile' ? 'phone' : 'laptop'} size={18} stroke={1.6} /></span>
                <div className="up-login-m">
                  <b>{[l.os, l.browser].filter(Boolean).join(' • ') || 'Unknown device'}</b>
                  <span>{l.location || (l.ip ? `IP ${l.ip}` : 'Location not available')}</span>
                </div>
                <time>{fmtDateTime(l.at)}</time>
                {i === 0 ? <span className="up-status completed">Latest</span> : null}
              </li>
            ))}
          </ul>
        )}
        {d.totalLogins > 0 ? <p className="up-fine">{d.totalLogins} login{d.totalLogins === 1 ? '' : 's'} recorded since login history was enabled.</p> : null}
      </div>

      <div className="up-card">
        <h3 className="up-h xl">Account Status</h3>
        <div className="up-status-row">
          <span className={`up-acc-pill ${d.account.status}`}>{st.label}</span>
          <span className="up-desc nm">{st.text}</span>
        </div>
        <div className="up-kv"><span>Member since:</span><b>{fmtDate(d.account.createdAt)}</b></div>
        <div className="up-kv"><span>Last login:</span><b>{d.account.lastLoginAt ? fmtDateTime(d.account.lastLoginAt) : 'Never recorded'}</b></div>
        <div className="up-kv"><span>Role:</span><b>{d.account.isAdmin ? 'Admin' : user.role}</b></div>
        <div className="up-btn-row">
          {blocked ? (
            <button type="button" className="up-btn outline" onClick={() => act('reactivate')}>Reactivate</button>
          ) : (
            <>
              <button type="button" className="up-btn outline" onClick={() => act('pause')}>Pause</button>
              <button type="button" className="up-btn outline danger" onClick={() => act('suspend')}>Suspend</button>
            </>
          )}
        </div>
      </div>

      <div className="up-card">
        <h3 className="up-h xl">Security Settings</h3>
        <div className="up-kv"><span>Email:</span><b>{d.verification.emailAddress || '—'}</b></div>
        <div className="up-kv"><span>Phone:</span><b>{d.verification.phone || 'Not provided'}</b></div>
        <div className="up-kv"><span>Google sign-in:</span><b>{d.verification.googleLinked ? 'Linked' : 'Not linked'}</b></div>
        <div className="up-btn-row">
          <button type="button" className="up-btn outline" onClick={() => act('resetPassword')}><UPIcon name="key" size={14} /> Reset Password</button>
          <button type="button" className="up-btn outline" onClick={() => act('impersonate')}><UPIcon name="login" size={14} /> Login As</button>
        </div>
        <p className="up-fine">Login As opens a 2-hour support session and is recorded in the admin audit trail below.</p>
      </div>

      {d.adminActions.length > 0 && (
        <div className="up-card">
          <h3 className="up-h xl">Admin Audit Trail</h3>
          <ul className="up-hist">
            {d.adminActions.map((a) => (
              <li key={a.id}>
                <span><b>{ACTION_LABEL[a.type] || 'Admin action'}</b>{a.detail ? ` • ${a.detail}` : ''}{a.by ? ` • ${a.by}` : ''}</span>
                <time>{fmtDateTime(a.at)}</time>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="up-card danger-zone">
        <h3 className="up-h xl">Danger Zone</h3>
        <p className="up-desc nm">
          {d.account.isAdmin && !viewer?.isSuperAdmin
            ? 'Only a super admin can delete admin accounts.'
            : 'Permanently delete this user together with their listings, conversations and Buy Box. This cannot be undone.'}
        </p>
        <button type="button" className="up-btn danger-solid" disabled={d.account.isAdmin && !viewer?.isSuperAdmin} onClick={() => act('delete')}>
          <UPIcon name="trash" size={14} /> Delete User
        </button>
      </div>
    </div>
  )
}

/* ───────────────────────── Notes ───────────────────────── */

const noteIcon = (n) => {
  const t = (n.tags || []).join(' ').toLowerCase()
  if (/vip|investor|premium/.test(t)) return 'tag'
  if (/support|watch/.test(t)) return 'chat'
  return 'file'
}

const Composer = ({ initial, busy, onSave, onCancel }) => {
  const [title, setTitle] = useState(initial?.title || '')
  const [content, setContent] = useState(initial?.content || '')
  const [tags, setTags] = useState(initial?.tags || [])
  const [custom, setCustom] = useState('')
  const toggle = (t) => setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : cur.length < 8 ? [...cur, t] : cur))
  const addCustom = () => {
    const t = custom.trim().slice(0, 24)
    if (t && !tags.includes(t) && tags.length < 8) setTags([...tags, t])
    setCustom('')
  }
  const options = [...new Set([...TAG_OPTIONS, ...tags])]
  return (
    <div className="up-card up-composer">
      <input className="up-input" placeholder="Title (optional)" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
      <textarea className="up-input" placeholder="Write an internal note. Only admins can see it." rows={4} maxLength={5000} value={content} onChange={(e) => setContent(e.target.value)} autoFocus />
      <div className="up-tagpick">
        {options.map((t) => (
          <button key={t} type="button" className={`up-tagchip${tags.includes(t) ? ' on' : ''}`} onClick={() => toggle(t)}>{t}</button>
        ))}
        <input
          className="up-tagadd"
          placeholder="+ tag"
          value={custom}
          maxLength={24}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustom() } }}
          onBlur={addCustom}
        />
      </div>
      <div className="up-btn-row end">
        <button type="button" className="up-btn outline" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="button" className="up-btn gold" disabled={busy || !content.trim()} onClick={() => onSave({ title: title.trim(), content: content.trim(), tags })}>
          {busy ? 'Saving…' : initial ? 'Save Changes' : 'Save Note'}
        </button>
      </div>
    </div>
  )
}

export const NotesTab = ({ user, go, confirmDelete }) => {
  const { data, isLoading, error, refetch } = useUserNotes(user._id)
  const add = useAddUserNote()
  const upd = useUpdateUserNote()
  const del = useDeleteUserNote()
  const clearLegacy = useClearLegacyNote()
  const [adding, setAdding] = useState(false)
  const [editId, setEditId] = useState(null)
  const d = data?.data
  const notes = d?.notes || []
  const count = notes.length + (d?.legacyNote ? 1 : 0)

  const save = async (payload) => {
    try {
      await add.mutateAsync({ userId: user._id, ...payload })
      setAdding(false)
      go.showToast('Note added')
    } catch (e) { go.showToast(e?.message || 'Could not save the note') }
  }
  const saveEdit = async (id, payload) => {
    try {
      await upd.mutateAsync({ userId: user._id, noteId: id, ...payload })
      setEditId(null)
      go.showToast('Note updated')
    } catch (e) { go.showToast(e?.message || 'Could not update the note') }
  }
  const remove = (note, legacy) => confirmDelete({
    title: 'Delete note?',
    body: 'This internal note will be permanently deleted. This cannot be undone.',
    confirmLabel: 'Delete Note',
    run: async () => {
      if (legacy) await clearLegacy.mutateAsync({ userId: user._id })
      else await del.mutateAsync({ userId: user._id, noteId: note._id })
      go.showToast('Note deleted')
    },
  })

  return (
    <div className="up">
      <div className="up-card up-notes-card">
        <div className="up-head-row tight">
          <h3 className="up-h xl">Internal Notes ({count})</h3>
          {!adding && (
            <button type="button" className="up-btn gold" onClick={() => { setAdding(true); setEditId(null) }}>
              <UPIcon name="plus" size={14} stroke={2.4} /> Add Note
            </button>
          )}
        </div>
        <p className="up-desc nm">Private to admins. Never shown to the user.</p>

        {adding && <Composer busy={add.isPending} onSave={save} onCancel={() => setAdding(false)} />}

        {isLoading ? <Loading /> : error ? <ErrorState error={error} onRetry={refetch} /> : (
          <>
            {!count && !adding && <div className="up-empty">No notes yet. Add the first internal note about this user.</div>}
            <ul className="up-notes">
              {d?.legacyNote ? (
                <li className="up-note">
                  <span className="up-note-ico"><UPIcon name="file" size={20} stroke={1.6} /></span>
                  <div className="up-note-b">
                    <b>Earlier note</b>
                    <p>{d.legacyNote}</p>
                    <div className="up-note-act"><button type="button" onClick={() => remove(null, true)}>Delete</button></div>
                  </div>
                  <div className="up-note-meta"><span>Imported</span></div>
                </li>
              ) : null}
              {notes.map((n) => (
                editId === n._id ? (
                  <li key={n._id} className="up-note-edit">
                    <Composer initial={n} busy={upd.isPending} onSave={(p) => saveEdit(n._id, p)} onCancel={() => setEditId(null)} />
                  </li>
                ) : (
                  <li key={n._id} className="up-note">
                    <span className="up-note-ico"><UPIcon name={noteIcon(n)} size={20} stroke={1.6} /></span>
                    <div className="up-note-b">
                      <b>{n.title || 'Note'}</b>
                      <p>{n.content}</p>
                      {n.tags.length > 0 && <div className="up-note-tags">{n.tags.map((t) => <span key={t}>{t}</span>)}</div>}
                      <div className="up-note-act">
                        <button type="button" onClick={() => { setEditId(n._id); setAdding(false) }}>Edit</button>
                        <button type="button" onClick={() => remove(n, false)}>Delete</button>
                      </div>
                    </div>
                    <div className="up-note-meta">
                      <span>{fmtDate(n.createdAt)}</span>
                      <span>{n.author}</span>
                      {n.editedBy ? <small>Edited by {n.editedBy}</small> : null}
                    </div>
                  </li>
                )
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}
