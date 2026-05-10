import { useState } from 'react'
import { useAdminUserChats, useAdminChatMessages } from '../../hooks/useAdminQueries'
import './Tables.css'
import AdminBuyBoxView from '../AdminBuyBoxView'

const AdminChatsTable = ({ users, loading, error, page, onPageChange, totalPages }) => {
  const [selectedUser, setSelectedUser] = useState(null)
  const [selectedChat, setSelectedChat] = useState(null)
  const [chatDialogOpen, setChatDialogOpen] = useState(false)
  const [messagesDialogOpen, setMessagesDialogOpen] = useState(false)

  const { data: userChats, isLoading: chatsLoading } = useAdminUserChats(
    selectedUser?._id, 1, 20
  )

  const { data: chatMessages, isLoading: messagesLoading } = useAdminChatMessages(
    selectedChat?._id, 1, 50
  )

  const handleViewChats = (user) => {
    setSelectedUser(user)
    setChatDialogOpen(true)
  }

  const handleViewMessages = (chat) => {
    setSelectedChat(chat)
    setMessagesDialogOpen(true)
  }

  const handleCloseChatDialog = () => {
    setChatDialogOpen(false)
    setSelectedUser(null)
  }

  const handleCloseMessagesDialog = () => {
    setMessagesDialogOpen(false)
    setSelectedChat(null)
  }

  if (loading && users.length === 0) {
    return (
      <div className="table-loading">
        <div className="loading-spinner">Loading users...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="error-message">
        Error: {error.message || 'Failed to load users'}
      </div>
    )
  }

  return (
    <>
      <div className="table-container">
        <div className="table-header">
          <h3>Users with Chats</h3>
        </div>
        
        <div className="table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th>Social Links</th>
                <th>Buy Box</th>
                <th>Joined</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.length > 0 ? (
                users.map((user) => (
                  <tr key={user._id}>
                    <td>
                      <div className="user-info-cell">
                        <div className="user-avatar">
                          {user.imgUrl ? (
                            <img src={user.imgUrl} alt={user.name} />
                          ) : (
                            <span>{user.name?.charAt(0) || '👤'}</span>
                          )}
                        </div>
                        <span>{user.name}</span>
                      </div>
                    </td>
                    <td>{user.email}</td>
                    <td>
                      <div className="social-links">
                        {user.facebook && (
                          <a 
                            href={user.facebook} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="social-link facebook"
                            title={`Facebook Profile: ${user.facebook}`}
                          >
                            📘 Facebook
                          </a>
                        )}
                        {user.instagram && (
                          <a 
                            href={user.instagram} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="social-link instagram"
                            title={`Instagram Profile: ${user.instagram}`}
                          >
                            📷 Instagram
                          </a>
                        )}
                        {!user.facebook && !user.instagram && (
                          <span className="no-social">Not provided</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <AdminBuyBoxView userId={user._id} userName={user.name} />
                    </td>
                    <td>{new Date(user.createdAt).toLocaleDateString()}</td>
                    <td>
                      <button
                        className="action-button primary"
                        onClick={() => handleViewChats(user)}
                      >
                        💬 View Chats
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
              <tr>
                <td colSpan={6} className="no-data">
                  No users found.
                </td>
              </tr>
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="table-pagination">
            <button
              onClick={() => onPageChange(page - 1)}
              disabled={page === 1}
              className="pagination-button"
            >
              Previous
            </button>
            
            <div className="pagination-info">
              Page {page} of {totalPages}
            </div>
            
            <button
              onClick={() => onPageChange(page + 1)}
              disabled={page === totalPages}
              className="pagination-button"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* User Chats Dialog */}
      {chatDialogOpen && (
        <div className="modal-overlay" onClick={handleCloseChatDialog}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Chats for {selectedUser?.name}</h3>
              <button className="modal-close" onClick={handleCloseChatDialog}>×</button>
            </div>
            <div className="modal-body">
              {chatsLoading ? (
                <div className="loading-spinner">Loading chats...</div>
              ) : userChats?.data?.length === 0 ? (
                <p className="no-data">No chats found for this user.</p>
              ) : (
                <div className="chats-list">
                  {userChats?.data?.map((chat) => (
                    <div key={chat._id} className="chat-item">
                      <div className="chat-info">
                        <div className="user-avatar">
                          {chat.user?.imgUrl ? (
                            <img src={chat.user.imgUrl} alt={chat.user.name} />
                          ) : (
                            <span>{chat.user?.name?.charAt(0) || '👤'}</span>
                          )}
                        </div>
                        <div className="chat-details">
                          <div className="chat-user-name">{chat.user?.name}</div>
                          <div className="chat-last-message">
                            Last message: {chat.lastMessage || 'No messages yet'}
                          </div>
                          <div className="chat-date">
                            {new Date(chat.updatedAt).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                      <div className="chat-actions">
                        {chat.unreadCount > 0 && (
                          <span className="unread-badge">{chat.unreadCount}</span>
                        )}
                        <button
                          className="action-button primary"
                          onClick={() => handleViewMessages(chat)}
                        >
                          👁️ View Chat
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Chat Messages Dialog */}
      {messagesDialogOpen && (
        <div className="modal-overlay" onClick={handleCloseMessagesDialog}>
          <div className="modal-content large" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                Chat between {selectedUser?.name} and {selectedChat?.user?.name}
              </h3>
              <button className="modal-close" onClick={handleCloseMessagesDialog}>×</button>
            </div>
            <div className="modal-body">
              {messagesLoading ? (
                <div className="loading-spinner">Loading messages...</div>
              ) : chatMessages?.data?.length === 0 ? (
                <p className="no-data">No messages found in this chat.</p>
              ) : (
                <div className="messages-container">
                  {chatMessages?.data?.slice().reverse().map((message) => (
                    <div
                      key={message._id}
                      className={`message ${
                        message.user === selectedUser?._id ? 'sent' : 'received'
                      }`}
                    >
                      <div className="message-content">
                        {message.content}
                      </div>
                      <div className="message-time">
                        {new Date(message.createdAt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default AdminChatsTable
