import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import http from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { db, signToken, verifyToken } from './server/db';
import { attachWebSocketServer, isUserOnline } from './server/wsRooms';

interface AuthedRequest extends Request {
  userId?: string;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
  const uid = verifyToken(token);
  if (!uid || !db.getUser(uid)) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  req.userId = uid;
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  // Auth routes
  app.post('/api/auth/guest', (_req, res) => {
    const user = db.createGuestUser();
    const token = signToken(user.id);
    res.json({ token, user: db.sanitizeUser(user) });
  });

  app.post('/api/auth/register', (req, res) => {
    const { username, password, upgradeGuestToken } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Invalid input' });
      return;
    }
    const guestId = typeof upgradeGuestToken === 'string' ? verifyToken(upgradeGuestToken) ?? undefined : undefined;
    const result = db.registerUser(username, password, guestId);
    if ('error' in result) {
      res.status(400).json(result);
      return;
    }
    const token = signToken(result.id);
    res.json({ token, user: db.sanitizeUser(result) });
  });

  app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Invalid input' });
      return;
    }
    const result = db.loginUser(username, password);
    if ('error' in result) {
      res.status(401).json(result);
      return;
    }
    const token = signToken(result.id);
    res.json({ token, user: db.sanitizeUser(result) });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const user = db.getUser(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ user: db.sanitizeUser(user) });
  });

  // Profile & Settings
  app.patch('/api/profile', requireAuth, (req: AuthedRequest, res) => {
    const result = db.updateProfile(req.userId!, req.body ?? {});
    if ('error' in result) {
      res.status(400).json(result);
      return;
    }
    res.json({ user: db.sanitizeUser(result) });
  });

  // Shop & Rewards
  app.post('/api/shop/buy', requireAuth, (req: AuthedRequest, res) => {
    const { itemId, kind } = req.body ?? {};
    if (typeof itemId !== 'string' || (kind !== 'shop' && kind !== 'avatar')) {
      res.status(400).json({ error: 'Invalid item' });
      return;
    }
    const result = db.buyItem(req.userId!, itemId, kind);
    if ('error' in result) {
      res.status(400).json(result);
      return;
    }
    res.json({ user: db.sanitizeUser(result) });
  });

  app.post('/api/rewards/daily', requireAuth, (req: AuthedRequest, res) => {
    const result = db.claimDailyReward(req.userId!);
    if ('error' in result) {
      res.status(400).json(result);
      return;
    }
    res.json({ user: db.sanitizeUser(result.user), reward: result.reward });
  });

  app.post('/api/rewards/wheel', requireAuth, (req: AuthedRequest, res) => {
    const result = db.spinWheel(req.userId!);
    if ('error' in result) {
      res.status(400).json(result);
      return;
    }
    res.json({
      user: db.sanitizeUser(result.user),
      prizeIndex: result.prizeIndex,
      prize: result.prize,
    });
  });

  app.post('/api/rewards/chest', requireAuth, (req: AuthedRequest, res) => {
    const tier = req.body?.tier === 'royal' ? 'royal' : 'silver';
    const result = db.openChest(req.userId!, tier);
    if ('error' in result) {
      res.status(400).json(result);
      return;
    }
    res.json({
      user: db.sanitizeUser(result.user),
      coins: result.coins,
      gems: result.gems,
    });
  });

  app.post('/api/quests/claim', requireAuth, (req: AuthedRequest, res) => {
    const questId = typeof req.body?.questId === 'string' ? req.body.questId : '';
    const result = db.claimQuest(req.userId!, questId);
    if ('error' in result) {
      res.status(400).json(result);
      return;
    }
    res.json({ user: db.sanitizeUser(result) });
  });

  app.post('/api/match/record', requireAuth, (req: AuthedRequest, res) => {
    const { won, captures, sixes, mode } = req.body ?? {};
    const updated = db.recordMatchResult(req.userId!, {
      won: Boolean(won),
      captures: Number(captures) || 0,
      sixes: Number(sixes) || 0,
      mode: typeof mode === 'string' ? mode : 'ai',
    });
    if (!updated) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ user: db.sanitizeUser(updated) });
  });

  // Leaderboard & Tournaments
  app.get('/api/leaderboard', (_req, res) => {
    res.json({ leaderboard: db.getLeaderboard() });
  });

  app.post('/api/tournaments/join', requireAuth, (req: AuthedRequest, res) => {
    const kind = req.body?.kind === 'weekly' ? 'weekly' : 'daily';
    const result = db.joinTournament(req.userId!, kind);
    if ('error' in result) {
      res.status(400).json(result);
      return;
    }
    res.json({ user: db.sanitizeUser(result) });
  });

  // Friends & Social
  app.get('/api/friends', requireAuth, (req: AuthedRequest, res) => {
    const me = db.getUser(req.userId!);
    if (!me) {
      res.status(404).json({ error: 'Not found' });
      return;
    }

    const mapPublic = (id: string) => {
      const u = db.getUser(id);
      if (!u) return null;
      const online = u.id.startsWith('bot_') ? true : isUserOnline(u.id);
      return {
        id: u.id,
        username: u.username,
        avatarId: u.avatarId,
        frameId: u.frameId,
        titleId: u.titleId,
        level: u.level,
        wins: u.wins,
        online,
        lastSeen: u.lastSeen,
      };
    };

    res.json({
      friends: me.friends.map(mapPublic).filter(Boolean),
      requestsIn: me.friendRequestsIn.map(mapPublic).filter(Boolean),
      requestsOut: me.friendRequestsOut.map(mapPublic).filter(Boolean),
      blocked: me.blocked.map(mapPublic).filter(Boolean),
    });
  });

  app.get('/api/friends/search', requireAuth, (req: AuthedRequest, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const players = db.searchPlayers(req.userId!, q).map((p) => ({
      ...p,
      online: p.id.startsWith('bot_') ? true : isUserOnline(p.id),
    }));
    res.json({ players });
  });

  app.post('/api/friends/request', requireAuth, (req: AuthedRequest, res) => {
    const targetId = typeof req.body?.targetId === 'string' ? req.body.targetId : '';
    const result = db.sendFriendRequest(req.userId!, targetId);
    if ('error' in result) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  app.post('/api/friends/respond', requireAuth, (req: AuthedRequest, res) => {
    const requesterId = typeof req.body?.requesterId === 'string' ? req.body.requesterId : '';
    const accept = Boolean(req.body?.accept);
    db.respondFriendRequest(req.userId!, requesterId, accept);
    res.json({ ok: true });
  });

  app.post('/api/friends/remove', requireAuth, (req: AuthedRequest, res) => {
    const friendId = typeof req.body?.friendId === 'string' ? req.body.friendId : '';
    db.removeFriend(req.userId!, friendId);
    res.json({ ok: true });
  });

  app.post('/api/friends/block', requireAuth, (req: AuthedRequest, res) => {
    const targetId = typeof req.body?.targetId === 'string' ? req.body.targetId : '';
    db.blockUser(req.userId!, targetId);
    res.json({ ok: true });
  });

  app.post('/api/friends/unblock', requireAuth, (req: AuthedRequest, res) => {
    const targetId = typeof req.body?.targetId === 'string' ? req.body.targetId : '';
    db.unblockUser(req.userId!, targetId);
    res.json({ ok: true });
  });

  app.get('/api/friends/messages/:friendId', requireAuth, (req: AuthedRequest, res) => {
    const friendId = String(req.params.friendId || '');
    res.json({ messages: db.getDirectMessages(req.userId!, friendId) });
  });

  const server = http.createServer(app);
  attachWebSocketServer(server);

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*path', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const PORT = 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`LUDO Royale 3D server running at http://localhost:${PORT}`);
  });
}

startServer();
