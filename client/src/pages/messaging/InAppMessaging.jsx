import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/common/Button'
import { EmptyState } from '../../components/common/EmptyState'
import { SearchInput } from '../../components/common/SearchInput'
import { StatusChip } from '../../components/common/StatusChip'
import { getBorrowingTransactionById } from '../../routes/services/borrowingService'
import {
  ensureConversationForTransaction,
  getConversations,
  markConversationAsRead,
  sendLocalMessage,
} from '../../routes/services/messagingService'

function getInitialInboxData(txParam, navTransaction) {
  const targetTx = navTransaction || (txParam ? getBorrowingTransactionById(txParam) : null)
  if (targetTx) {
    ensureConversationForTransaction(targetTx)
  }
  const list = getConversations()
  const matched = txParam ? list.find((c) => c.transactionId === txParam) : null
  const initialSelectedId = matched ? matched.id : list[0]?.id || null
  if (initialSelectedId) {
    return {
      list: markConversationAsRead(initialSelectedId),
      selectedId: initialSelectedId,
    }
  }
  return { list, selectedId: null }
}

export default function InAppMessaging() {
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const txParam = searchParams.get('tx')
  const navTransaction = location.state?.transaction || null

  const [initialData] = useState(() => getInitialInboxData(txParam, navTransaction))
  const [conversations, setConversations] = useState(initialData.list)
  const [selectedId, setSelectedId] = useState(initialData.selectedId)
  const [inboxState, setInboxState] = useState('active') // 'active' | 'loading' | 'empty'
  const [searchQuery, setSearchQuery] = useState('')
  const [mobileShowChat, setMobileShowChat] = useState(Boolean(txParam))
  const [messageText, setMessageText] = useState('')
  const [messageError, setMessageError] = useState('')

  const messagesEndRef = useRef(null)

  useEffect(() => {
    document.title = 'AccessHub — In-App Messaging'
  }, [])

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return conversations
    return conversations.filter((conv) => {
      const lastMsg = conv.messages[conv.messages.length - 1]?.text || ''
      return (
        conv.counterparty.name.toLowerCase().includes(q) ||
        conv.transactionId.toLowerCase().includes(q) ||
        conv.resourceTitle.toLowerCase().includes(q) ||
        lastMsg.toLowerCase().includes(q)
      )
    })
  }, [conversations, searchQuery])

  const activeConversation = useMemo(
    () =>
      conversations.find((c) => c.id === selectedId) ||
      filteredConversations[0] ||
      conversations[0] ||
      null,
    [conversations, filteredConversations, selectedId],
  )

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [activeConversation?.id, activeConversation?.messages.length])

  function handleSelectConversation(convId) {
    setSelectedId(convId)
    setConversations(markConversationAsRead(convId))
    setMobileShowChat(true)
    setMessageError('')
  }

  function handleSendMessage(event) {
    event.preventDefault()
    if (!activeConversation) return

    const trimmed = messageText.trim()
    if (!trimmed) {
      setMessageError('Please enter a message before sending.')
      return
    }

    setMessageError('')
    const updated = sendLocalMessage(activeConversation.id, trimmed)
    setConversations(updated)
    setMessageText('')
  }

  const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCount, 0)

  const detailsTarget =
    activeConversation && getBorrowingTransactionById(activeConversation.transactionId)
      ? `/loans/${activeConversation.transactionId}`
      : '/my-loans'

  return (
    <>
      {/* Header & State Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Transaction Messages
            </h1>
            {totalUnread > 0 && inboxState === 'active' ? (
              <StatusChip tone="secondary" mono>
                {totalUnread} unread
              </StatusChip>
            ) : null}
          </div>

          <div
            role="group"
            aria-label="Inbox view state"
            className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
          >
            {[
              { id: 'active', label: 'Active Inbox' },
              { id: 'loading', label: 'Loading' },
              { id: 'empty', label: 'Empty Inbox' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setInboxState(item.id)}
                className={`px-gutter-sm py-gutter-xs rounded font-label text-label-sm transition-colors duration-state-change ease-state-change ${
                  inboxState === item.id
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <span className="inline-flex items-center gap-gutter-xs font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <span
            className="material-symbols-outlined text-label-lg text-light-primary dark:text-dark-primary"
            aria-hidden="true"
          >
            lock
          </span>
          Private to transaction participants
        </span>
      </div>

      {/* Loading Skeleton State */}
      {inboxState === 'loading' ? (
        <div
          aria-label="Loading conversations"
          aria-busy="true"
          className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-gutter-md items-stretch"
        >
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-sm animate-pulse">
            <span className="h-9 w-full rounded bg-light-surface-container dark:bg-dark-surface-container" />
            <span className="h-20 w-full rounded-md bg-light-surface-container dark:bg-dark-surface-container" />
            <span className="h-20 w-full rounded-md bg-light-surface-container dark:bg-dark-surface-container" />
            <span className="h-20 w-full rounded-md bg-light-surface-container dark:bg-dark-surface-container" />
          </div>
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg min-h-[460px] flex flex-col justify-between gap-gutter-md animate-pulse">
            <span className="h-12 w-2/3 rounded bg-light-surface-container dark:bg-dark-surface-container" />
            <div className="flex flex-col gap-gutter-md">
              <span className="h-16 w-3/4 rounded-lg bg-light-surface-container dark:bg-dark-surface-container" />
              <span className="h-16 w-2/3 rounded-lg bg-light-surface-container dark:bg-dark-surface-container self-end" />
            </div>
            <span className="h-10 w-full rounded bg-light-surface-container dark:bg-dark-surface-container" />
          </div>
        </div>
      ) : null}

      {/* Empty Inbox State */}
      {inboxState === 'empty' || (inboxState === 'active' && conversations.length === 0) ? (
        <EmptyState
          icon="chat_bubble_outline"
          title="No conversations yet"
          description="Private transaction chats appear here once you request to borrow a resource or accept a peer's request."
          action={
            <Link
              to="/discover"
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container font-label text-label-lg transition-colors duration-state-change ease-state-change"
            >
              Browse Campus Catalog
            </Link>
          }
        />
      ) : null}

      {/* Active Two-Pane Inbox Workspace */}
      {inboxState === 'active' && conversations.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-gutter-md items-stretch">
          {/* Left: Conversation List */}
          <aside
            aria-label="Conversations"
            className={`${
              mobileShowChat ? 'hidden lg:flex' : 'flex'
            } bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-sm flex-col gap-gutter-xs`}
          >
            <div className="pb-gutter-xs">
              <SearchInput
                id="messages-search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                onClear={() => setSearchQuery('')}
                placeholder="Search peer, course, or TXN..."
              />
            </div>

            {filteredConversations.length === 0 ? (
              <div className="p-gutter-md text-center flex flex-col items-center gap-gutter-xs">
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No matching conversations.
                </span>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                >
                  Clear search
                </button>
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isSelected = activeConversation?.id === conv.id
                const lastMessage =
                  conv.messages[conv.messages.length - 1]?.text ||
                  'No messages yet — start coordinating handover.'
                const roleLabel =
                  conv.myRole === 'Borrower'
                    ? `${conv.transactionId} · You: Borrower · Lender: ${conv.counterparty.shortName}`
                    : `${conv.transactionId} · You: Lender · Borrower: ${conv.counterparty.shortName}`
                const metaToneClass =
                  conv.statusTone === 'warning'
                    ? 'text-warning dark:text-warning-container'
                    : conv.statusTone === 'primary'
                      ? 'text-light-primary dark:text-dark-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConversation(conv.id)}
                    className={`w-full text-left p-gutter-md rounded-md flex flex-col gap-gutter-xs transition-colors duration-state-change ease-state-change ${
                      isSelected
                        ? 'bg-light-surface-container dark:bg-dark-surface-container border border-light-primary dark:border-dark-primary'
                        : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low border border-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                        <span>{conv.counterparty.name}</span>
                        {conv.unreadCount > 0 ? (
                          <span
                            className="w-2 h-2 rounded-full bg-light-secondary dark:bg-dark-secondary shrink-0"
                            aria-label={`${conv.unreadCount} unread`}
                          />
                        ) : null}
                      </span>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                        {conv.lastTimestamp}
                      </span>
                    </div>

                    <span className={`font-mono text-mono-sm ${metaToneClass}`}>
                      {roleLabel}
                    </span>

                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {lastMessage}
                    </p>
                  </button>
                )
              })
            )}
          </aside>

          {/* Right: Chat Window */}
          {activeConversation ? (
            <section
              aria-label="Active conversation"
              className={`${
                mobileShowChat ? 'flex' : 'hidden lg:flex'
              } bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg flex-col justify-between min-h-[460px] lg:min-h-[540px]`}
            >
              {/* Chat Header */}
              <header className="p-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    aria-label="Back to conversations"
                    className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface shrink-0"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      arrow_back
                    </span>
                  </button>

                  <span className="w-9 h-9 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container inline-flex items-center justify-center font-label text-label-md shrink-0">
                    {activeConversation.counterparty.initials}
                  </span>

                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                      {activeConversation.counterparty.name} ·{' '}
                      {activeConversation.counterparty.role} ·{' '}
                      {activeConversation.counterparty.rating.toFixed(1)} ★
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums truncate">
                      {activeConversation.transactionId} · Your Role: {activeConversation.myRole} ·{' '}
                      {activeConversation.resourceTitle} ({activeConversation.dueSummary})
                    </span>
                  </div>
                </div>

                <Link
                  to={detailsTarget}
                  className="px-gutter-sm py-gutter-xs rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-outline dark:hover:border-dark-outline font-label text-label-md text-light-on-surface dark:text-dark-on-surface shrink-0"
                >
                  View Borrowing Details
                </Link>
              </header>

              {/* Message Thread */}
              <div className="flex-1 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md overflow-y-auto">
                {activeConversation.messages.length === 0 ? (
                  <div className="my-auto text-center flex flex-col items-center gap-gutter-xs py-gutter-xl">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Start the conversation
                    </span>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-sm">
                      Send a message below to coordinate campus handover spot and return timing.
                    </p>
                  </div>
                ) : (
                  activeConversation.messages.map((msg) => {
                    const isMe = msg.sender === 'me'
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col gap-gutter-xs max-w-lg ${
                          isMe ? 'items-end self-end' : 'items-start'
                        }`}
                      >
                        <div
                          className={`p-gutter-md rounded-lg ${
                            isMe
                              ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                              : 'bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant'
                          }`}
                        >
                          <p
                            className={`font-body text-body-md text-pretty ${
                              isMe ? '' : 'text-light-on-surface dark:text-dark-on-surface'
                            }`}
                          >
                            {msg.text}
                          </p>
                        </div>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {msg.senderName} · {msg.timestamp}
                        </span>
                      </div>
                    )
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Input & Send Action */}
              <form
                noValidate
                onSubmit={handleSendMessage}
                className="p-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs"
              >
                <div className="flex items-center gap-gutter-sm">
                  <input
                    id="message-input"
                    type="text"
                    required
                    value={messageText}
                    onChange={(event) => {
                      setMessageText(event.target.value)
                      if (messageError) setMessageError('')
                    }}
                    aria-label="Write a message"
                    aria-invalid={messageError ? 'true' : undefined}
                    placeholder="Write a message about handover or return..."
                    className={`flex-1 min-w-0 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary ${
                      messageError
                        ? 'border-light-error dark:border-dark-error'
                        : 'border-light-outline-variant dark:border-dark-outline-variant'
                    }`}
                  />
                  <Button type="submit" variant="primary" icon="send" className="shrink-0">
                    Send
                  </Button>
                </div>
                {messageError ? (
                  <span
                    role="alert"
                    className="font-body text-body-sm text-light-error dark:text-dark-error"
                  >
                    {messageError}
                  </span>
                ) : null}
              </form>
            </section>
          ) : null}
        </div>
      ) : null}
    </>
  )
}
