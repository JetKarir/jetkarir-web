export interface Conversation {
  id: string;
  applicationId: string;
  jobId: string;
  jobTitle: string;
  /** Which side the signed-in user is on. */
  role: 'CANDIDATE' | 'TEAM';
  /** The other side: the team for a candidate, the candidate for the team. */
  name: string;
  avatarUrl?: string;
  online: boolean;
  lastMessage?: string;
  lastMine: boolean;
  lastAttachment?: AttachmentKind;
  lastMessageAt?: string;
  unread: number;
  /** No new messages: the application was withdrawn. */
  closed: boolean;
  peerReadAt?: string;
  /** Between two people, not about an application. */
  direct: boolean;
  username?: string;
  /** A message request waiting for me to accept it. */
  request: boolean;
  /** My message is still a request on the other side. */
  pending: boolean;
}

/** Someone found by name or username. */
export interface ChatPerson {
  userId: string;
  name: string;
  username: string;
  avatarUrl?: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  fromTeam: boolean;
  content: string;
  clientId: string;
  sentAt: string;
  replyTo?: ReplyQuote;
  attachment?: Attachment;
}

export type AttachmentKind = 'IMAGE' | 'FILE' | 'VOICE';

export interface Attachment {
  kind: AttachmentKind;
  name: string;
  contentType: string;
  size: number;
  /** Seconds, voice messages only. */
  duration?: number;
}

/** The earlier message a reply quotes. */
export interface ReplyQuote {
  id: string;
  senderId: string;
  senderName: string;
  content: string;
  kind?: AttachmentKind;
}

export interface MessagePage {
  items: ChatMessage[];
  hasMore: boolean;
}

export type ChatEvent =
  | { type: 'message'; data: ChatMessage }
  | { type: 'read'; data: { conversationId: string; userId: string; byTeam: boolean; at: string } }
  | { type: 'typing'; data: { conversationId: string; userId: string; byTeam: boolean } }
  | { type: 'presence'; data: { conversationId: string; online: boolean } }
  | { type: 'conversation'; data: { conversationId: string } }
  | { type: 'resync' };
