import type { Server as HttpServer } from 'http';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import {
  applyMove,
  BoardArms,
  chooseBestAIMove,
  createMatchState,
  LudoMatchState,
  PlayerSeed,
  rollDiceForState,
} from '../src/shared/ludoEngine';
import { db, verifyToken } from './db';

export interface RoomParticipant {
  userId: string;
  name: string;
  avatarId: string;
  frameId: string;
  isAI: boolean;
  ready: boolean;
}

export interface OnlineRoom {
  code: string;
  pin: string | null;
  isPrivate: boolean;
  hostId: string;
  arms: BoardArms;
  maxPlayers: number;
  participants: RoomParticipant[];
  status: 'waiting' | 'playing' | 'finished';
  matchState: LudoMatchState | null;
  chat: Array<{
    id: string;
    senderId: string;
    senderName: string;
    text: string;
    sticker?: string;
    ts: string;
  }>;
  aiTimer?: ReturnType<typeof setTimeout>;
}

const rooms = new Map<string, OnlineRoom>();
const userSockets = new Map<string, Set<WebSocket>>();
const socketUser = new Map<WebSocket, string>();
const socketRoom = new Map<WebSocket, string>();

export function isUserOnline(userId: string): boolean {
  const user = db.getUser(userId);
  if (!user) return false;
  if (!user.privacy.showOnline) return false;
  const set = userSockets.get(userId);
  return !!set && set.size > 0;
}

function sendToSocket(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function sendToUser(userId: string, payload: unknown): void {
  const sockets = userSockets.get(userId);
  if (!sockets) return;
  for (const ws of sockets) {
    sendToSocket(ws, payload);
  }
}

function broadcastRoom(room: OnlineRoom, payload: unknown): void {
  for (const p of room.participants) {
    if (!p.isAI) sendToUser(p.userId, payload);
  }
}

function sanitizeRoom(room: OnlineRoom) {
  return {
    code: room.code,
    isPrivate: room.isPrivate,
    pin: room.pin,
    hostId: room.hostId,
    arms: room.arms,
    maxPlayers: room.maxPlayers,
    participants: room.participants,
    status: room.status,
    matchState: room.matchState,
    chat: room.chat.slice(-40),
  };
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function scheduleAITurnIfNeeded(room: OnlineRoom): void {
  if (room.aiTimer) {
    clearTimeout(room.aiTimer);
    room.aiTimer = undefined;
  }
  const state = room.matchState;
  if (!state || state.phase === 'finished') return;

  const currentPlayer = state.players[state.currentTurnSeat];
  if (!currentPlayer || !currentPlayer.isAI) return;

  room.aiTimer = setTimeout(() => {
    if (!room.matchState || room.matchState.phase === 'finished') return;
    if (room.matchState.phase === 'await_roll') {
      room.matchState = rollDiceForState(room.matchState);
      broadcastRoom(room, { type: 'room:state', room: sanitizeRoom(room) });
      scheduleAITurnIfNeeded(room);
    } else if (room.matchState.phase === 'await_move') {
      const moveId = chooseBestAIMove(room.matchState, room.matchState.currentTurnSeat);
      if (moveId !== null) {
        room.matchState = applyMove(room.matchState, room.matchState.currentTurnSeat, moveId);
        checkMatchFinishRewards(room);
        broadcastRoom(room, { type: 'room:state', room: sanitizeRoom(room) });
        scheduleAITurnIfNeeded(room);
      }
    }
  }, 900);
}

function checkMatchFinishRewards(room: OnlineRoom): void {
  const state = room.matchState;
  if (!state || state.phase !== 'finished' || room.status === 'finished') return;
  room.status = 'finished';

  for (const p of state.players) {
    if (p.isAI) continue;
    const won = p.seat === state.winnerSeat;
    db.recordMatchResult(p.userId, {
      won,
      captures: p.captures,
      sixes: p.sixesRolled,
      mode: 'online',
    });
    const updated = db.getUser(p.userId);
    if (updated) {
      sendToUser(p.userId, { type: 'user:updated', user: db.sanitizeUser(updated) });
    }
  }
}

export function attachWebSocketServer(server: HttpServer): void {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/', 'http://localhost');
    const token = url.searchParams.get('token');
    const uid = verifyToken(token);

    if (uid) {
      bindUserSocket(ws, uid);
    }

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (msg.type === 'auth' && typeof msg.token === 'string') {
        const verified = verifyToken(msg.token);
        if (verified) bindUserSocket(ws, verified);
        return;
      }

      const currentUserId = socketUser.get(ws);
      if (!currentUserId) {
        sendToSocket(ws, { type: 'error', message: 'Unauthorized' });
        return;
      }
      const user = db.getUser(currentUserId);
      if (!user) return;

      switch (msg.type) {
        case 'room:create': {
          const maxPlayers = [2, 3, 4, 6, 8].includes(Number(msg.maxPlayers))
            ? Number(msg.maxPlayers)
            : 4;
          const arms: BoardArms = maxPlayers > 6 ? 8 : maxPlayers > 4 ? 6 : 4;
          const isPrivate = Boolean(msg.isPrivate);
          const customPin =
            typeof msg.pin === 'string' && msg.pin.trim().length >= 4
              ? msg.pin.trim().slice(0, 8)
              : String(Math.floor(1000 + Math.random() * 9000));

          const code = generateRoomCode();
          const room: OnlineRoom = {
            code,
            pin: isPrivate ? customPin : null,
            isPrivate,
            hostId: user.id,
            arms,
            maxPlayers,
            participants: [
              {
                userId: user.id,
                name: user.username,
                avatarId: user.avatarId,
                frameId: user.frameId,
                isAI: false,
                ready: true,
              },
            ],
            status: 'waiting',
            matchState: null,
            chat: [],
          };
          rooms.set(code, room);
          socketRoom.set(ws, code);
          sendToSocket(ws, { type: 'room:joined', room: sanitizeRoom(room) });
          break;
        }

        case 'room:join': {
          const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
          const pin = typeof msg.pin === 'string' ? msg.pin.trim() : '';
          const room = rooms.get(code);
          if (!room) {
            sendToSocket(ws, { type: 'error', message: 'Room not found' });
            return;
          }
          if (room.isPrivate && room.pin && room.pin !== pin) {
            sendToSocket(ws, { type: 'error', message: 'Invalid secret PIN' });
            return;
          }
          const already = room.participants.find((p) => p.userId === user.id);
          if (!already) {
            if (room.status !== 'waiting' || room.participants.length >= room.maxPlayers) {
              sendToSocket(ws, { type: 'error', message: 'Room is full or already started' });
              return;
            }
            room.participants.push({
              userId: user.id,
              name: user.username,
              avatarId: user.avatarId,
              frameId: user.frameId,
              isAI: false,
              ready: true,
            });
          }
          socketRoom.set(ws, code);
          broadcastRoom(room, { type: 'room:state', room: sanitizeRoom(room) });
          sendToSocket(ws, { type: 'room:joined', room: sanitizeRoom(room) });
          break;
        }

        case 'room:quick_match': {
          const maxPlayers = [2, 3, 4, 6, 8].includes(Number(msg.maxPlayers))
            ? Number(msg.maxPlayers)
            : 4;
          const arms: BoardArms = maxPlayers > 6 ? 8 : maxPlayers > 4 ? 6 : 4;

          let targetRoom: OnlineRoom | undefined;
          for (const r of rooms.values()) {
            if (
              !r.isPrivate &&
              r.status === 'waiting' &&
              r.maxPlayers === maxPlayers &&
              r.participants.length < r.maxPlayers &&
              !r.participants.some((p) => p.userId === user.id)
            ) {
              targetRoom = r;
              break;
            }
          }

          if (!targetRoom) {
            const code = generateRoomCode();
            targetRoom = {
              code,
              pin: null,
              isPrivate: false,
              hostId: user.id,
              arms,
              maxPlayers,
              participants: [],
              status: 'waiting',
              matchState: null,
              chat: [],
            };
            rooms.set(code, targetRoom);
          }

          targetRoom.participants.push({
            userId: user.id,
            name: user.username,
            avatarId: user.avatarId,
            frameId: user.frameId,
            isAI: false,
            ready: true,
          });
          socketRoom.set(ws, targetRoom.code);
          broadcastRoom(targetRoom, { type: 'room:state', room: sanitizeRoom(targetRoom) });
          sendToSocket(ws, { type: 'room:joined', room: sanitizeRoom(targetRoom) });
          break;
        }

        case 'room:leave': {
          const code = socketRoom.get(ws);
          if (!code) return;
          const room = rooms.get(code);
          socketRoom.delete(ws);
          if (!room) return;
          if (room.status === 'waiting') {
            room.participants = room.participants.filter((p) => p.userId !== user.id);
            if (room.participants.length === 0) {
              if (room.aiTimer) clearTimeout(room.aiTimer);
              rooms.delete(code);
            } else {
              if (room.hostId === user.id) {
                const human = room.participants.find((p) => !p.isAI);
                if (human) room.hostId = human.userId;
              }
              broadcastRoom(room, { type: 'room:state', room: sanitizeRoom(room) });
            }
          }
          break;
        }

        case 'room:start': {
          const code = typeof msg.code === 'string' ? msg.code : socketRoom.get(ws);
          if (!code) return;
          const room = rooms.get(code);
          if (!room || room.hostId !== user.id || room.status !== 'waiting') return;

          // Fill remaining seats with smart AI bots if requested or < 2 humans
          const fillAI = Boolean(msg.fillWithAI) || room.participants.length < 2;
          const participants = [...room.participants];
          const botNames = ['سيف', 'ليلى', 'عمر', 'نور', 'خالد', 'مريم', 'زياد', 'سارة'];
          let botIdx = 0;
          while (participants.length < room.maxPlayers && (fillAI || participants.length < 2)) {
            const bName = botNames[botIdx % botNames.length];
            botIdx++;
            participants.push({
              userId: `ai_${crypto.randomBytes(4).toString('hex')}`,
              name: `${bName} (AI)`,
              avatarId: ['royal_falcon', 'emerald_queen', 'cyber_knight', 'desert_phoenix'][botIdx % 4],
              frameId: 'none',
              isAI: true,
              ready: true,
            });
          }

          room.participants = participants;
          room.status = 'playing';
          const seeds: PlayerSeed[] = participants.map((p) => ({
            userId: p.userId,
            name: p.name,
            avatarId: p.avatarId,
            frameId: p.frameId,
            isAI: p.isAI,
          }));
          room.matchState = createMatchState(room.code, room.arms, 'online', seeds);
          broadcastRoom(room, { type: 'room:state', room: sanitizeRoom(room) });
          scheduleAITurnIfNeeded(room);
          break;
        }

        case 'game:roll': {
          const code = socketRoom.get(ws);
          if (!code) return;
          const room = rooms.get(code);
          if (!room || !room.matchState || room.matchState.phase !== 'await_roll') return;
          const activePlayer = room.matchState.players[room.matchState.currentTurnSeat];
          if (!activePlayer || activePlayer.userId !== user.id) return;

          room.matchState = rollDiceForState(room.matchState);
          broadcastRoom(room, { type: 'room:state', room: sanitizeRoom(room) });
          scheduleAITurnIfNeeded(room);
          break;
        }

        case 'game:move': {
          const code = socketRoom.get(ws);
          const tokenId = Number(msg.tokenId);
          if (!code || !Number.isInteger(tokenId)) return;
          const room = rooms.get(code);
          if (!room || !room.matchState || room.matchState.phase !== 'await_move') return;
          const activePlayer = room.matchState.players[room.matchState.currentTurnSeat];
          if (!activePlayer || activePlayer.userId !== user.id) return;

          room.matchState = applyMove(room.matchState, activePlayer.seat, tokenId);
          checkMatchFinishRewards(room);
          broadcastRoom(room, { type: 'room:state', room: sanitizeRoom(room) });
          scheduleAITurnIfNeeded(room);
          break;
        }

        case 'room:chat': {
          const code = socketRoom.get(ws);
          if (!code) return;
          const room = rooms.get(code);
          if (!room) return;
          const text = typeof msg.text === 'string' ? msg.text.slice(0, 300) : '';
          const sticker = typeof msg.sticker === 'string' ? msg.sticker.slice(0, 30) : undefined;
          if (!text.trim() && !sticker) return;

          const chatEntry = {
            id: `c_${crypto.randomBytes(5).toString('hex')}`,
            senderId: user.id,
            senderName: user.username,
            text,
            sticker,
            ts: new Date().toISOString(),
          };
          room.chat.push(chatEntry);
          if (room.chat.length > 80) room.chat = room.chat.slice(-60);
          broadcastRoom(room, { type: 'room:chat_msg', message: chatEntry });
          break;
        }

        case 'room:invite': {
          const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
          const code = typeof msg.code === 'string' ? msg.code : socketRoom.get(ws);
          if (!targetId || !code) return;
          const room = rooms.get(code);
          const target = db.getUser(targetId);
          if (!room || !target) return;
          if (target.blocked.includes(user.id) || user.blocked.includes(targetId)) return;
          if (!target.privacy.allowStrangersInvite && !target.friends.includes(user.id)) return;

          sendToUser(targetId, {
            type: 'invite:received',
            fromId: user.id,
            fromName: user.username,
            code: room.code,
            pin: room.pin,
            maxPlayers: room.maxPlayers,
          });
          break;
        }

        case 'dm:send': {
          const toId = typeof msg.toId === 'string' ? msg.toId : '';
          const text = typeof msg.text === 'string' ? msg.text : '';
          const sticker = typeof msg.sticker === 'string' ? msg.sticker : undefined;
          if (!toId || (!text.trim() && !sticker)) return;

          const saved = db.saveDirectMessage(user.id, toId, text, sticker);
          if ('error' in saved) {
            sendToSocket(ws, { type: 'error', message: saved.error });
            return;
          }
          sendToSocket(ws, { type: 'dm:message', message: saved });
          sendToUser(toId, { type: 'dm:message', message: saved });
          break;
        }
      }
    });

    ws.on('close', () => {
      const uidClosed = socketUser.get(ws);
      socketUser.delete(ws);
      socketRoom.delete(ws);
      if (uidClosed) {
        const set = userSockets.get(uidClosed);
        if (set) {
          set.delete(ws);
          if (set.size === 0) {
            userSockets.delete(uidClosed);
            db.touchLastSeen(uidClosed);
          }
        }
      }
    });
  });
}

function bindUserSocket(ws: WebSocket, userId: string): void {
  const prev = socketUser.get(ws);
  if (prev === userId) return;
  socketUser.set(ws, userId);
  let set = userSockets.get(userId);
  if (!set) {
    set = new Set();
    userSockets.set(userId, set);
  }
  set.add(ws);
  db.touchLastSeen(userId);
  sendToSocket(ws, { type: 'auth:ok', userId });
}
