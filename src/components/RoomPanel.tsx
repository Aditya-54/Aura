import { Check, Copy, LogOut, Send, Users, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { buildInviteLink } from '../lib/roomClient';
import type { ChatMessage, RoomMember } from '../types/aura';

interface RoomPanelProps {
  connected: boolean;
  roomId: string | null;
  members: RoomMember[];
  messages: ChatMessage[];
  displayName: string;
  onChangeDisplayName: (name: string) => void;
  initialJoinCode?: string | null;
  roomError: string | null;
  busy: boolean;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onSendChat: (text: string) => void;
  onClose: () => void;
}

export function RoomPanel({
  connected,
  roomId,
  members,
  messages,
  displayName,
  onChangeDisplayName,
  initialJoinCode,
  roomError,
  busy,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onSendChat,
  onClose,
}: RoomPanelProps) {
  const [joinCode, setJoinCode] = useState(initialJoinCode ?? '');
  const [chatDraft, setChatDraft] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialJoinCode && !roomId) {
      setJoinCode(initialJoinCode);
    }
  }, [initialJoinCode, roomId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleCopyInvite = async () => {
    if (!roomId) return;
    try {
      await navigator.clipboard.writeText(buildInviteLink(roomId));
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatDraft.trim();
    if (!trimmed) return;
    onSendChat(trimmed);
    setChatDraft('');
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    onJoinRoom(joinCode.trim());
  };

  return (
    <aside className="aura-panel aura-panel-right" role="dialog" aria-label="Listen together room">
      <div className="panel-header">
        <div className="panel-title-group">
          <Users size={16} className="panel-accent-icon" />
          <h3>Listen Together</h3>
        </div>
        <button type="button" className="icon-close" onClick={onClose} aria-label="Close room panel">
          <X size={16} />
        </button>
      </div>

      <div className="panel-body room-body">
        {!roomId ? (
          <>
            <label className="field-label" htmlFor="aura-display-name">
              Your name
            </label>
            <input
              id="aura-display-name"
              type="text"
              className="field-input"
              placeholder="Night Owl"
              value={displayName}
              maxLength={24}
              onChange={(e) => onChangeDisplayName(e.target.value)}
            />

            <button
              type="button"
              className="primary-btn"
              onClick={onCreateRoom}
              disabled={busy}
            >
              {busy ? 'Opening room…' : 'Create a room'}
            </button>

            <div className="or-divider">
              <span>or join with a code</span>
            </div>

            <form onSubmit={handleJoinSubmit} className="search-form">
              <input
                type="text"
                className="field-input room-code-input"
                placeholder="ROOM CODE"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                maxLength={12}
              />
              <button type="submit" className="join-btn" disabled={busy || !joinCode.trim()}>
                Join
              </button>
            </form>

            {roomError && <p className="panel-error">{roomError}</p>}

            <p className="panel-note">
              Share the invite link so friends see the same calm scene, synced lyrics, and chat.
              Each person plays music on their own Spotify or YouTube Music account.
            </p>

            {!connected && (
              <p className="panel-muted">
                Tip: Start the room server with <code>npm run server</code> to enable rooms.
              </p>
            )}
          </>
        ) : (
          <>
            <div className="room-head-card">
              <div className="room-id-row">
                <div>
                  <span className="redirect-label">Room code</span>
                  <div className="room-id-code">{roomId}</div>
                </div>
                <div className="room-id-actions">
                  <button
                    type="button"
                    className="copy-link-btn"
                    onClick={handleCopyInvite}
                    title="Copy shareable invite link"
                  >
                    {copiedLink ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copiedLink ? 'Copied' : 'Copy link'}</span>
                  </button>
                  <button
                    type="button"
                    className="circle-btn"
                    onClick={onLeaveRoom}
                    title="Leave room"
                    aria-label="Leave room"
                  >
                    <LogOut size={13} />
                  </button>
                </div>
              </div>

              <div className="room-members">
                <span className="status-dot is-online" />
                <span>
                  {members.length} {members.length === 1 ? 'listener' : 'listeners'}:{' '}
                  {members.map((m) => m.name).join(', ')}
                </span>
              </div>
              <p className="room-sync-note">
                Visuals &amp; lyrics stay synced. Play music on your own account.
              </p>
            </div>

            <div className="chat-feed" aria-live="polite">
              {messages.map((msg) => (
                <div key={msg.id} className={`chat-msg ${msg.system ? 'is-system' : ''}`}>
                  {msg.system ? (
                    <span>{msg.text}</span>
                  ) : (
                    <>
                      <div className="chat-meta">
                        <span className="chat-sender">{msg.senderName}</span>
                        <span className="chat-time">
                          {new Date(msg.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <div className="chat-text">{msg.text}</div>
                    </>
                  )}
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={handleChatSubmit} className="search-form chat-form">
              <input
                type="text"
                className="field-input"
                placeholder="Write a quiet note…"
                value={chatDraft}
                maxLength={400}
                onChange={(e) => setChatDraft(e.target.value)}
              />
              <button type="submit" className="icon-btn-primary" aria-label="Send message">
                <Send size={14} />
              </button>
            </form>
          </>
        )}
      </div>
    </aside>
  );
}
