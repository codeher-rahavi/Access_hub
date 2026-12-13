export const INITIAL_CONVERSATIONS = [
  {
    id: 'conv-txn-4082',
    transactionId: 'TXN-4082',
    resourceTitle: 'Introduction to Algorithms',
    dueSummary: 'Due Dec 22',
    myRole: 'Borrower',
    counterparty: {
      name: 'Maya Krishnan',
      shortName: 'Maya K.',
      initials: 'MK',
      role: 'Lender',
      rating: 4.9,
    },
    statusTone: 'primary',
    unreadCount: 1,
    lastTimestamp: '10:18 AM',
    messages: [
      {
        id: 'm-4082-1',
        sender: 'counterparty',
        senderName: 'Maya Krishnan',
        text: 'Hi Jordan! I accepted your 14-day borrow request for CLRS. Does meeting near the Engineering Quad at 1:10 PM work for handover?',
        timestamp: '10:14 AM',
      },
      {
        id: 'm-4082-2',
        sender: 'me',
        senderName: 'You',
        text: "Yes, 1:10 PM works great! I'll confirm the handover in the app as soon as we meet.",
        timestamp: '10:16 AM',
      },
      {
        id: 'm-4082-3',
        sender: 'counterparty',
        senderName: 'Maya Krishnan',
        text: 'Sounds good! Engineering Quad bench at 1:10 PM.',
        timestamp: '10:18 AM',
      },
    ],
  },
  {
    id: 'conv-ln-4091',
    transactionId: 'LN-4091',
    resourceTitle: 'Linear Algebra & Matrix Theory',
    dueSummary: 'Due Dec 02 · Overdue',
    myRole: 'Borrower',
    counterparty: {
      name: 'Lucas Chen',
      shortName: 'Lucas C.',
      initials: 'LC',
      role: 'Lender',
      rating: 4.8,
    },
    statusTone: 'warning',
    unreadCount: 1,
    lastTimestamp: 'Yesterday',
    messages: [
      {
        id: 'm-4091-1',
        sender: 'counterparty',
        senderName: 'Lucas Chen',
        text: 'Hey! Just checking in on the Linear Algebra textbook return. Can we confirm handover tomorrow morning?',
        timestamp: 'Yesterday',
      },
    ],
  },
  {
    id: 'conv-txn-4051',
    transactionId: 'TXN-4051',
    resourceTitle: 'Macroeconomic Theory & Policy',
    dueSummary: 'Returned Dec 4',
    myRole: 'Lender',
    counterparty: {
      name: 'Elena Rostova',
      shortName: 'Elena R.',
      initials: 'ER',
      role: 'Borrower',
      rating: 4.9,
    },
    statusTone: 'neutral',
    unreadCount: 0,
    lastTimestamp: 'Dec 4',
    messages: [
      {
        id: 'm-4051-1',
        sender: 'counterparty',
        senderName: 'Elena Rostova',
        text: 'Dropped the book off at the Main Library Lobby desk as agreed.',
        timestamp: 'Dec 4',
      },
      {
        id: 'm-4051-2',
        sender: 'me',
        senderName: 'You',
        text: 'Thanks for returning it in great condition!',
        timestamp: 'Dec 4',
      },
    ],
  },
]

let localConversations = INITIAL_CONVERSATIONS.map((conv) => ({
  ...conv,
  messages: [...conv.messages],
}))

export function getConversations() {
  return localConversations
}

export function ensureConversationForTransaction(tx) {
  if (!tx) return null
  const existing = localConversations.find((c) => c.transactionId === tx.id)
  if (existing) return existing

  const isLender = tx.role === 'Lender'
  const counterpartyRole = isLender ? 'Borrower' : 'Lender'
  const nameParts = tx.counterparty.name.split(' ')
  const shortName =
    nameParts.length > 1
      ? `${nameParts[0]} ${nameParts[1][0]}.`
      : tx.counterparty.name

  const created = {
    id: `conv-${tx.id.toLowerCase()}`,
    transactionId: tx.id,
    resourceTitle: tx.title,
    dueSummary: `Due ${tx.dueLabel || tx.dueFullLabel || 'TBD'}`,
    myRole: tx.role,
    counterparty: {
      name: tx.counterparty.name,
      shortName,
      initials: tx.counterparty.initials,
      role: counterpartyRole,
      rating: tx.counterparty.rating,
    },
    statusTone: tx.status === 'Overdue' ? 'warning' : 'primary',
    unreadCount: 0,
    lastTimestamp: 'New',
    messages: tx.message
      ? [
          {
            id: `m-${tx.id}-init`,
            sender: isLender ? 'counterparty' : 'me',
            senderName: isLender ? tx.counterparty.name : 'You',
            text: tx.message,
            timestamp: tx.requestedDateLabel || 'Today',
          },
        ]
      : [],
  }

  localConversations = [created, ...localConversations]
  return created
}

export function sendLocalMessage(conversationId, text) {
  const timestamp = new Date().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })

  const newMessage = {
    id: `msg-${Date.now()}`,
    sender: 'me',
    senderName: 'You',
    text: text.trim(),
    timestamp,
  }

  localConversations = localConversations.map((conv) =>
    conv.id === conversationId
      ? {
          ...conv,
          unreadCount: 0,
          lastTimestamp: timestamp,
          messages: [...conv.messages, newMessage],
        }
      : conv,
  )

  return localConversations
}

export function markConversationAsRead(conversationId) {
  localConversations = localConversations.map((conv) =>
    conv.id === conversationId ? { ...conv, unreadCount: 0 } : conv,
  )
  return localConversations
}
