import { useEffect, useState } from 'react'
import { useDeleteAdminUser } from '../../hooks/useAdminQueries'
import { useAuth } from '../../context/AuthContext'
import { useEmailUser, useSmsUser, useSendDirectMessage } from '../../hooks/useAdminUserProfile'
import { formatPhone } from '../../utils/phone'

const STATUS_COPY = {
  paused: {
    title: 'Pause this account?',
    body: (n) => `${n} will be signed out and blocked from logging in until the account is reactivated. Their listings stay in the database.`,
    confirm: 'Pause Account',
  },
  suspended: {
    title: 'Suspend this account?',
    body: (n) => `${n} will be blocked from logging in. Use this for policy violations. You can reactivate the account at any time.`,
    confirm: 'Suspend Account',
    danger: true,
  },
  active: {
    title: 'Reactivate this account?',
    body: (n) => `${n} will be able to sign in and use the platform again.`,
    confirm: 'Reactivate',
  },
}

/**
 * Confirm / compose dialogs for the user profile drawer. Rendered by AdminUsers
 * for modal types: status, delete, sendEmail, sendSms, newMessage, matchAlert,
 * verifyEmail, confirm. Reuses the page's .um-modal styles.
 */
const UPDialogs = ({ modal, onClose, showToast, onApplyStatus, onDeleted, onMatchAlert, onVerifyEmail }) => {
  const { user: viewer } = useAuth()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [subject, setSubject] = useState('')
  const [text, setText] = useState('')
  const del = useDeleteAdminUser()
  const emailMut = useEmailUser()
  const smsMut = useSmsUser()
  const dmMut = useSendDirectMessage()

  useEffect(() => { setBusy(false); setErr(''); setSubject(''); setText('') }, [modal?.type, modal?.user?._id, modal?.title])

  if (!modal) return null
  const user = modal.user
  const name = user?.name || user?.email || 'this user'

  const run = async (fn) => {
    setBusy(true)
    setErr('')
    try { await fn() } catch (e) { setErr(e?.message || 'Something went wrong') } finally { setBusy(false) }
  }

  const shell = (children) => (
    <div className="um-modal-backdrop" onClick={() => !busy && onClose()}>
      <div className="um-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        {children}
        {err ? <p className="um-add-error">{err}</p> : null}
      </div>
    </div>
  )

  if (modal.type === 'status') {
    const c = STATUS_COPY[modal.status]
    return shell(
      <>
        <h3>{c.title}</h3>
        <p>{c.body(name)}</p>
        <div className="um-modal-actions">
          <button type="button" className="um-btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button
            type="button"
            className={`um-btn ${c.danger ? 'danger' : 'primary'}`}
            disabled={busy}
            onClick={() => run(async () => { await onApplyStatus(user, modal.status); onClose() })}
          >
            {busy ? 'Saving…' : c.confirm}
          </button>
        </div>
      </>
    )
  }

  if (modal.type === 'delete') {
    const blocked = Boolean(user?.isAdmin) && !viewer?.isSuperAdmin
    return shell(
      <>
        <h3>Delete user</h3>
        {blocked ? (
          <p>
            <strong>{name}</strong> is an admin account. Only a super admin can delete admin accounts.
          </p>
        ) : (
          <p>
            Permanently delete <strong>{name}</strong>? This also deletes their listings, conversations, saved properties,
            Buy Box, subscription record and notes. <strong>This cannot be undone.</strong>
          </p>
        )}
        <div className="um-modal-actions">
          <button type="button" className="um-btn" onClick={onClose} disabled={busy}>Cancel</button>
          {!blocked && (
            <button
              type="button"
              className="um-btn danger"
              disabled={busy || del.isPending}
              onClick={() => run(async () => {
                await del.mutateAsync(user._id)
                onDeleted(user)
                onClose()
              })}
            >
              {busy ? 'Deleting…' : 'Delete Forever'}
            </button>
          )}
        </div>
      </>
    )
  }

  if (modal.type === 'matchAlert') {
    return shell(
      <>
        <h3>Create match alert</h3>
        <p>Turn on deal alerts for <strong>{name}</strong>? They will receive emails when new listings match their Buy Box.</p>
        <div className="um-modal-actions">
          <button type="button" className="um-btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="um-btn primary" disabled={busy} onClick={() => run(async () => { await onMatchAlert(user); onClose() })}>
            {busy ? 'Saving…' : 'Turn On Alerts'}
          </button>
        </div>
      </>
    )
  }

  if (modal.type === 'verifyEmail') {
    return shell(
      <>
        <h3>Verify email</h3>
        <p>Mark the email address of <strong>{name}</strong> as verified without sending a confirmation email?</p>
        <div className="um-modal-actions">
          <button type="button" className="um-btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="um-btn primary" disabled={busy} onClick={() => run(async () => { await onVerifyEmail(user); onClose() })}>
            {busy ? 'Saving…' : 'Mark Verified'}
          </button>
        </div>
      </>
    )
  }

  if (modal.type === 'confirm') {
    return shell(
      <>
        <h3>{modal.title}</h3>
        <p>{modal.body}</p>
        <div className="um-modal-actions">
          <button type="button" className="um-btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="um-btn danger" disabled={busy} onClick={() => run(async () => { await modal.run(); onClose() })}>
            {busy ? 'Working…' : modal.confirmLabel || 'Confirm'}
          </button>
        </div>
      </>
    )
  }

  if (modal.type === 'sendEmail') {
    return shell(
      <>
        <h3>Send email</h3>
        <p>To <strong>{user?.email || 'no email on file'}</strong>. Sent from the platform mailbox.</p>
        <label>Subject</label>
        <input value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" autoFocus />
        <label>Message</label>
        <textarea rows={6} value={text} maxLength={5000} onChange={(e) => setText(e.target.value)} placeholder="Write your message…" />
        <div className="um-modal-actions">
          <button type="button" className="um-btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button
            type="button"
            className="um-btn primary"
            disabled={busy || !user?.email || !subject.trim() || !text.trim()}
            onClick={() => run(async () => {
              const res = await emailMut.mutateAsync({ userId: user._id, subject: subject.trim(), message: text.trim() })
              if (!res?.data?.sent) throw new Error(res?.data?.failed?.[0]?.reason || 'The email was not sent (account may be paused or suspended)')
              showToast(`Email sent to ${user.email}`)
              onClose()
            })}
          >
            {busy ? 'Sending…' : 'Send Email'}
          </button>
        </div>
      </>
    )
  }

  if (modal.type === 'sendSms') {
    return shell(
      <>
        <h3>Send SMS</h3>
        <p>To <strong>{formatPhone(user?.phone) || 'no phone on file'}</strong>, via GoHighLevel.</p>
        <label>Message <em>({text.length}/480)</em></label>
        <textarea rows={5} value={text} maxLength={480} onChange={(e) => setText(e.target.value)} placeholder="Write your text message…" autoFocus />
        <div className="um-modal-actions">
          <button type="button" className="um-btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button
            type="button"
            className="um-btn primary"
            disabled={busy || !user?.phone || !text.trim()}
            onClick={() => run(async () => {
              const res = await smsMut.mutateAsync({ userId: user._id, message: text.trim() })
              if (!res?.data?.sent) throw new Error(res?.data?.failed?.[0]?.reason || 'The SMS was not sent (account may be paused or suspended)')
              showToast(`SMS sent to ${formatPhone(user.phone)}`)
              onClose()
            })}
          >
            {busy ? 'Sending…' : 'Send SMS'}
          </button>
        </div>
      </>
    )
  }

  if (modal.type === 'newMessage') {
    return shell(
      <>
        <h3>New message</h3>
        <p>Start or continue a direct support chat with <strong>{name}</strong>. They get it in their in-app inbox.</p>
        <textarea rows={5} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder="Write your message…" autoFocus />
        <div className="um-modal-actions">
          <button type="button" className="um-btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button
            type="button"
            className="um-btn primary"
            disabled={busy || !text.trim()}
            onClick={() => run(async () => {
              await dmMut.mutateAsync({ userId: user._id, message: text.trim() })
              showToast('Message sent')
              onClose()
            })}
          >
            {busy ? 'Sending…' : 'Send Message'}
          </button>
        </div>
      </>
    )
  }

  return null
}

export default UPDialogs
