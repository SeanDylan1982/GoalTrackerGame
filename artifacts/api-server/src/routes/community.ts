import { Router, type IRouter } from "express";
import { eq, and, or, desc, ne, sql } from "drizzle-orm";
import {
  db, usersTable, userProfileTable, friendshipsTable, feedPostsTable,
  feedReactionsTable, noticeBoardsTable, boardMembershipsTable,
  boardPostsTable, directMessagesTable,
} from "@workspace/db";

const router: IRouter = Router();

function requireAuth(req: any, res: any): boolean {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  return true;
}

async function getUserSummary(userId: string) {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  const [profile] = await db.select().from(userProfileTable).where(eq(userProfileTable.userId, userId));
  return {
    id: userId,
    firstName: user?.firstName ?? null,
    lastName: user?.lastName ?? null,
    profileImageUrl: user?.profileImageUrl ?? null,
    displayName: profile?.displayName ?? (user?.firstName ?? "Player One"),
    level: profile?.level ?? 1,
    totalXp: profile?.totalXp ?? 0,
  };
}

async function getUserSummaries(userIds: string[]) {
  if (userIds.length === 0) return new Map<string, any>();
  const users = await db.select().from(usersTable)
    .where(sql`${usersTable.id} = ANY(ARRAY[${sql.raw(userIds.map(id => `'${id.replace(/'/g, "''")}'`).join(","))}]::text[])`);
  const profiles = await db.select().from(userProfileTable)
    .where(sql`${userProfileTable.userId} = ANY(ARRAY[${sql.raw(userIds.map(id => `'${id.replace(/'/g, "''")}'`).join(","))}]::text[])`);
  const profileMap = new Map(profiles.map(p => [p.userId, p]));
  const result = new Map<string, any>();
  for (const user of users) {
    const profile = profileMap.get(user.id);
    result.set(user.id, {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      profileImageUrl: user.profileImageUrl,
      displayName: profile?.displayName ?? user.firstName ?? "Player One",
      level: profile?.level ?? 1,
      totalXp: profile?.totalXp ?? 0,
    });
  }
  return result;
}

// ── User search ─────────────────────────────────────────────────────────────

router.get("/community/users/search", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const q = (req.query.q as string)?.trim();
  if (!q || q.length < 2) { res.json([]); return; }

  const users = await db.select().from(usersTable)
    .where(sql`(${usersTable.firstName} ILIKE ${'%' + q + '%'} OR ${usersTable.lastName} ILIKE ${'%' + q + '%'} OR ${usersTable.email} ILIKE ${'%' + q + '%'})`)
    .limit(20);

  const profiles = await db.select().from(userProfileTable)
    .where(sql`${userProfileTable.userId} = ANY(ARRAY[${sql.raw(users.map(u => `'${u.id.replace(/'/g, "''")}'`).join(",") || "''")}]::text[])`);
  const profileMap = new Map(profiles.map(p => [p.userId, p]));

  const myId = req.user!.id;
  res.json(users
    .filter(u => u.id !== myId)
    .map(u => {
      const p = profileMap.get(u.id);
      return { id: u.id, firstName: u.firstName, lastName: u.lastName, profileImageUrl: u.profileImageUrl, displayName: p?.displayName ?? u.firstName ?? "Player One", level: p?.level ?? 1, totalXp: p?.totalXp ?? 0 };
    })
  );
});

// ── Friends ──────────────────────────────────────────────────────────────────

router.get("/community/friends", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;

  const accepted = await db.select().from(friendshipsTable)
    .where(and(
      or(eq(friendshipsTable.requesterId, myId), eq(friendshipsTable.receiverId, myId)),
      eq(friendshipsTable.status, "accepted")
    ));

  const friendIds = accepted.map(f => f.requesterId === myId ? f.receiverId : f.requesterId);
  const summaries = await getUserSummaries(friendIds);
  res.json(friendIds.map(id => summaries.get(id)).filter(Boolean));
});

router.get("/community/friends/requests", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;

  const requests = await db.select().from(friendshipsTable)
    .where(and(eq(friendshipsTable.receiverId, myId), eq(friendshipsTable.status, "pending")))
    .orderBy(desc(friendshipsTable.createdAt));

  const requesterIds = requests.map(r => r.requesterId);
  const summaries = await getUserSummaries(requesterIds);

  res.json(requests.map(r => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
    requester: summaries.get(r.requesterId),
  })));
});

router.post("/community/friends/requests", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;
  const { userId } = req.body;
  if (!userId || userId === myId) { res.status(400).json({ error: "Invalid user" }); return; }

  // Check if already friends or request pending
  const existing = await db.select().from(friendshipsTable).where(
    or(
      and(eq(friendshipsTable.requesterId, myId), eq(friendshipsTable.receiverId, userId)),
      and(eq(friendshipsTable.requesterId, userId), eq(friendshipsTable.receiverId, myId))
    )
  );
  if (existing.length > 0) { res.status(409).json({ error: "Request already exists" }); return; }

  const [request] = await db.insert(friendshipsTable)
    .values({ requesterId: myId, receiverId: userId, status: "pending" })
    .returning();

  const summary = await getUserSummary(myId);
  res.status(201).json({ ...request, createdAt: request.createdAt.toISOString(), requester: summary });
});

router.post("/community/friends/requests/:id/accept", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;
  const id = parseInt(req.params.id, 10);

  const [updated] = await db.update(friendshipsTable)
    .set({ status: "accepted" })
    .where(and(eq(friendshipsTable.id, id), eq(friendshipsTable.receiverId, myId), eq(friendshipsTable.status, "pending")))
    .returning();

  if (!updated) { res.status(404).json({ error: "Request not found" }); return; }
  res.json({ success: true });
});

router.post("/community/friends/requests/:id/decline", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;
  const id = parseInt(req.params.id, 10);

  await db.delete(friendshipsTable)
    .where(and(eq(friendshipsTable.id, id), eq(friendshipsTable.receiverId, myId)));
  res.json({ success: true });
});

router.delete("/community/friends/:userId", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;
  const { userId } = req.params;

  await db.delete(friendshipsTable).where(
    and(
      eq(friendshipsTable.status, "accepted"),
      or(
        and(eq(friendshipsTable.requesterId, myId), eq(friendshipsTable.receiverId, userId)),
        and(eq(friendshipsTable.requesterId, userId), eq(friendshipsTable.receiverId, myId))
      )
    )
  );
  res.sendStatus(204);
});

// ── Feed ─────────────────────────────────────────────────────────────────────

router.get("/community/feed", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;
  const limit = parseInt((req.query.limit as string) ?? "30", 10);

  // Get friend IDs
  const accepted = await db.select().from(friendshipsTable)
    .where(and(
      or(eq(friendshipsTable.requesterId, myId), eq(friendshipsTable.receiverId, myId)),
      eq(friendshipsTable.status, "accepted")
    ));
  const friendIds = accepted.map(f => f.requesterId === myId ? f.receiverId : f.requesterId);
  const visibleIds = [myId, ...friendIds];

  const posts = await db.select().from(feedPostsTable)
    .where(sql`${feedPostsTable.userId} = ANY(ARRAY[${sql.raw(visibleIds.map(id => `'${id.replace(/'/g, "''")}'`).join(","))}]::text[])`)
    .orderBy(desc(feedPostsTable.createdAt))
    .limit(limit);

  if (posts.length === 0) { res.json([]); return; }

  const authorIds = [...new Set(posts.map(p => p.userId))];
  const summaries = await getUserSummaries(authorIds);

  // Load reactions for these posts
  const postIds = posts.map(p => p.id);
  const reactions = await db.select().from(feedReactionsTable)
    .where(sql`${feedReactionsTable.postId} = ANY(ARRAY[${sql.raw(postIds.join(","))}]::int[])`);

  const reactionsByPost = new Map<number, typeof reactions>();
  for (const r of reactions) {
    const list = reactionsByPost.get(r.postId) ?? [];
    list.push(r);
    reactionsByPost.set(r.postId, list);
  }

  res.json(posts.map(p => {
    const postReactions = reactionsByPost.get(p.id) ?? [];
    const reactionCounts = new Map<string, number>();
    for (const r of postReactions) reactionCounts.set(r.reaction, (reactionCounts.get(r.reaction) ?? 0) + 1);
    const myReaction = postReactions.find(r => r.userId === myId)?.reaction;

    return {
      ...p,
      createdAt: p.createdAt.toISOString(),
      user: summaries.get(p.userId),
      reactions: Array.from(reactionCounts.entries()).map(([reaction, count]) => ({
        reaction, count, reacted: myReaction === reaction,
      })),
    };
  }));
});

router.post("/community/feed", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;
  const { content, type = "post", entityId, entityData } = req.body;
  if (!content?.trim()) { res.status(400).json({ error: "Content required" }); return; }

  const [post] = await db.insert(feedPostsTable)
    .values({ userId: myId, content: content.trim(), type, entityId: entityId ?? null, entityData: entityData ?? null })
    .returning();

  const summary = await getUserSummary(myId);
  res.status(201).json({ ...post, createdAt: post.createdAt.toISOString(), user: summary, reactions: [] });
});

router.post("/community/feed/:id/react", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;
  const postId = parseInt(req.params.id, 10);
  const { reaction = "👍" } = req.body;

  const existing = await db.select().from(feedReactionsTable)
    .where(and(eq(feedReactionsTable.postId, postId), eq(feedReactionsTable.userId, myId)));

  if (existing.length > 0) {
    if (existing[0].reaction === reaction) {
      // Toggle off
      await db.delete(feedReactionsTable).where(eq(feedReactionsTable.id, existing[0].id));
    } else {
      // Change reaction
      await db.update(feedReactionsTable).set({ reaction }).where(eq(feedReactionsTable.id, existing[0].id));
    }
  } else {
    await db.insert(feedReactionsTable).values({ postId, userId: myId, reaction });
  }
  res.json({ success: true });
});

router.delete("/community/feed/:id", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;
  const id = parseInt(req.params.id, 10);
  await db.delete(feedReactionsTable).where(eq(feedReactionsTable.postId, id));
  await db.delete(feedPostsTable).where(and(eq(feedPostsTable.id, id), eq(feedPostsTable.userId, myId)));
  res.sendStatus(204);
});

// ── Boards ────────────────────────────────────────────────────────────────────

router.get("/community/boards", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;

  const boards = await db.select().from(noticeBoardsTable).where(eq(noticeBoardsTable.isPublic, true)).orderBy(desc(noticeBoardsTable.createdAt));
  const boardIds = boards.map(b => b.id);
  if (boardIds.length === 0) { res.json([]); return; }

  const memberships = await db.select().from(boardMembershipsTable)
    .where(sql`${boardMembershipsTable.boardId} = ANY(ARRAY[${sql.raw(boardIds.join(","))}]::int[])`);

  const memberCounts = new Map<number, number>();
  const myMemberships = new Set<number>();
  for (const m of memberships) {
    memberCounts.set(m.boardId, (memberCounts.get(m.boardId) ?? 0) + 1);
    if (m.userId === myId) myMemberships.add(m.boardId);
  }

  res.json(boards.map(b => ({
    ...b,
    createdAt: b.createdAt.toISOString(),
    memberCount: memberCounts.get(b.id) ?? 0,
    isMember: myMemberships.has(b.id),
  })));
});

router.post("/community/boards", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;
  const { name, description = "", icon = "📋", isPublic = true } = req.body;
  if (!name?.trim()) { res.status(400).json({ error: "Board name required" }); return; }

  const [board] = await db.insert(noticeBoardsTable)
    .values({ name: name.trim(), description, icon, createdBy: myId, isPublic })
    .returning();

  // Auto-join as admin
  await db.insert(boardMembershipsTable).values({ boardId: board.id, userId: myId, role: "admin" });

  res.status(201).json({ ...board, createdAt: board.createdAt.toISOString(), memberCount: 1, isMember: true });
});

router.get("/community/boards/:id", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;
  const id = parseInt(req.params.id, 10);
  const [board] = await db.select().from(noticeBoardsTable).where(eq(noticeBoardsTable.id, id));
  if (!board) { res.status(404).json({ error: "Board not found" }); return; }

  const memberships = await db.select().from(boardMembershipsTable).where(eq(boardMembershipsTable.boardId, id));
  res.json({
    ...board, createdAt: board.createdAt.toISOString(),
    memberCount: memberships.length,
    isMember: memberships.some(m => m.userId === myId),
  });
});

router.post("/community/boards/:id/join", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;
  const id = parseInt(req.params.id, 10);

  const existing = await db.select().from(boardMembershipsTable)
    .where(and(eq(boardMembershipsTable.boardId, id), eq(boardMembershipsTable.userId, myId)));
  if (existing.length === 0) {
    await db.insert(boardMembershipsTable).values({ boardId: id, userId: myId, role: "member" });
  }
  res.json({ success: true });
});

router.post("/community/boards/:id/leave", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;
  const id = parseInt(req.params.id, 10);
  await db.delete(boardMembershipsTable).where(and(eq(boardMembershipsTable.boardId, id), eq(boardMembershipsTable.userId, myId)));
  res.json({ success: true });
});

router.get("/community/boards/:id/posts", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const id = parseInt(req.params.id, 10);

  const posts = await db.select().from(boardPostsTable)
    .where(eq(boardPostsTable.boardId, id))
    .orderBy(desc(boardPostsTable.createdAt));

  if (posts.length === 0) { res.json([]); return; }

  const authorIds = [...new Set(posts.map(p => p.userId))];
  const summaries = await getUserSummaries(authorIds);

  res.json(posts.map(p => ({ ...p, createdAt: p.createdAt.toISOString(), user: summaries.get(p.userId) })));
});

router.post("/community/boards/:id/posts", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;
  const id = parseInt(req.params.id, 10);
  const { title, content } = req.body;
  if (!title?.trim() || !content?.trim()) { res.status(400).json({ error: "Title and content required" }); return; }

  // Check membership
  const [membership] = await db.select().from(boardMembershipsTable)
    .where(and(eq(boardMembershipsTable.boardId, id), eq(boardMembershipsTable.userId, myId)));
  if (!membership) { res.status(403).json({ error: "Join the board first" }); return; }

  const [post] = await db.insert(boardPostsTable)
    .values({ boardId: id, userId: myId, title: title.trim(), content: content.trim() })
    .returning();

  const summary = await getUserSummary(myId);
  res.status(201).json({ ...post, createdAt: post.createdAt.toISOString(), user: summary });
});

router.delete("/community/boards/:id/posts/:postId", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;
  const postId = parseInt(req.params.postId, 10);
  await db.delete(boardPostsTable).where(and(eq(boardPostsTable.id, postId), eq(boardPostsTable.userId, myId)));
  res.sendStatus(204);
});

// ── Direct Messages ───────────────────────────────────────────────────────────

router.get("/community/messages", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;

  const messages = await db.select().from(directMessagesTable)
    .where(or(eq(directMessagesTable.senderId, myId), eq(directMessagesTable.receiverId, myId)))
    .orderBy(desc(directMessagesTable.createdAt));

  // Group by conversation partner, keep latest message
  const threads = new Map<string, { lastMessage: any; unreadCount: number }>();
  for (const msg of messages) {
    const partnerId = msg.senderId === myId ? msg.receiverId : msg.senderId;
    if (!threads.has(partnerId)) {
      threads.set(partnerId, {
        lastMessage: { ...msg, createdAt: msg.createdAt.toISOString(), readAt: msg.readAt?.toISOString() ?? null },
        unreadCount: 0,
      });
    }
    if (msg.receiverId === myId && !msg.readAt) {
      threads.get(partnerId)!.unreadCount++;
    }
  }

  const partnerIds = Array.from(threads.keys());
  const summaries = await getUserSummaries(partnerIds);

  res.json(Array.from(threads.entries()).map(([userId, { lastMessage, unreadCount }]) => ({
    userId,
    user: summaries.get(userId),
    lastMessage,
    unreadCount,
  })));
});

router.get("/community/messages/:userId", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;
  const { userId } = req.params;

  const messages = await db.select().from(directMessagesTable)
    .where(or(
      and(eq(directMessagesTable.senderId, myId), eq(directMessagesTable.receiverId, userId)),
      and(eq(directMessagesTable.senderId, userId), eq(directMessagesTable.receiverId, myId))
    ))
    .orderBy(directMessagesTable.createdAt);

  res.json(messages.map(m => ({ ...m, createdAt: m.createdAt.toISOString(), readAt: m.readAt?.toISOString() ?? null })));
});

router.post("/community/messages/:userId", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;
  const { userId } = req.params;
  const { content } = req.body;
  if (!content?.trim()) { res.status(400).json({ error: "Content required" }); return; }

  const [msg] = await db.insert(directMessagesTable)
    .values({ senderId: myId, receiverId: userId, content: content.trim() })
    .returning();

  res.status(201).json({ ...msg, createdAt: msg.createdAt.toISOString(), readAt: null });
});

router.post("/community/messages/:userId/read", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const myId = req.user!.id;
  const { userId } = req.params;
  const now = new Date();

  await db.update(directMessagesTable)
    .set({ readAt: now })
    .where(and(
      eq(directMessagesTable.senderId, userId),
      eq(directMessagesTable.receiverId, myId),
      sql`read_at IS NULL`
    ));
  res.json({ success: true });
});

export default router;
