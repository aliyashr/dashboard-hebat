// File: backend/src/modules/ai/ai.services.js
const prisma = require('../../config/prisma');

/**
 * Mengambil daftar sesi obrolan milik user tertentu, diurutkan dari yang paling baru diupdate.
 */
async function getUserSessions(userId) {
  if (!userId) return [];

  const sessions = await prisma.chatSession.findMany({
    where: { userId },
    orderBy: { updatedAt: 'desc' },
    select: {
      id: true,
      title: true,
      createdAt: true,
      updatedAt: true,
      _count: {
        select: { messages: true },
      },
    },
  });

  return sessions.map((s) => ({
    id: s.id,
    title: s.title,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
    messageCount: s._count.messages,
  }));
}

/**
 * Membuat sesi obrolan baru untuk user.
 */
async function createChatSession(userId, title = 'Obrolan Baru') {
  if (!userId) return null;

  return await prisma.chatSession.create({
    data: {
      userId,
      title: title.trim() || 'Obrolan Baru',
    },
  });
}

/**
 * Mengambil pesan-pesan dari sesi tertentu.
 */
async function getSessionMessages(userId, sessionId, limit = 50) {
  if (!userId || !sessionId) return [];

  const session = await prisma.chatSession.findFirst({
    where: { id: sessionId, userId },
  });

  if (!session) return [];

  const messages = await prisma.chatMessage.findMany({
    where: { sessionId, userId },
    orderBy: { createdAt: 'asc' },
    take: limit,
    select: {
      id: true,
      sessionId: true,
      sender: true,
      content: true,
      structuredData: true,
      intent: true,
      createdAt: true,
    },
  });

  return messages.map((m) => ({
    id: m.id,
    sessionId: m.sessionId,
    sender: m.sender,
    text: m.content || undefined,
    structuredResponse: m.structuredData ?? undefined,
    intent: m.intent ?? undefined,
    timestamp: new Date(m.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
  }));
}

/**
 * Menyimpan pesan dari user. Jika sessionId belum ada, otomatis buat sesi baru.
 * Return: { message, sessionId }
 */
async function saveUserMessage(userId, content, sessionId = null) {
  if (!userId || !content) return null;

  let activeSessionId = sessionId;

  // Jika belum ada session, buat session baru dengan judul dari kalimat pertama (max 38 karakter)
  if (!activeSessionId) {
    const rawTitle = content.trim().replace(/\n+/g, ' ');
    const title = rawTitle.length > 38 ? rawTitle.slice(0, 35) + '...' : rawTitle;
    const newSession = await prisma.chatSession.create({
      data: {
        userId,
        title: title || 'Obrolan Baru',
      },
    });
    activeSessionId = newSession.id;
  } else {
    // Update timestamp session agar aktif di paling atas list
    await prisma.chatSession.update({
      where: { id: activeSessionId },
      data: { updatedAt: new Date() },
    }).catch(() => null);
  }

  const message = await prisma.chatMessage.create({
    data: {
      userId,
      sessionId: activeSessionId,
      sender: 'user',
      content: content.trim(),
    },
  });

  return { message, sessionId: activeSessionId };
}

/**
 * Menyimpan pesan balasan dari bot.
 */
async function saveBotMessage(userId, content, structuredData = null, intent = null, sessionId = null) {
  if (!userId) return null;

  if (sessionId) {
    await prisma.chatSession.update({
      where: { id: sessionId },
      data: { updatedAt: new Date() },
    }).catch(() => null);
  }

  return await prisma.chatMessage.create({
    data: {
      userId,
      sessionId: sessionId || null,
      sender: 'bot',
      content: content ? content.trim() : '',
      structuredData: structuredData || undefined,
      intent: intent || undefined,
    },
  });
}

/**
 * Menghapus satu sesi percakapan beserta seluruh pesannya (cascade).
 */
async function deleteChatSession(userId, sessionId) {
  if (!userId || !sessionId) return { count: 0 };

  return await prisma.chatSession.deleteMany({
    where: { id: sessionId, userId },
  });
}

/**
 * Mengubah judul sesi obrolan.
 */
async function updateSessionTitle(userId, sessionId, title) {
  if (!userId || !sessionId || !title) return null;

  return await prisma.chatSession.updateMany({
    where: { id: sessionId, userId },
    data: { title: title.trim() },
  });
}

/**
 * Fallback backward compatibility: mengambil riwayat global user (jika belum memilih sesi).
 */
async function getUserChatHistory(userId, limit = 50) {
  if (!userId) return [];

  const messages = await prisma.chatMessage.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      sessionId: true,
      sender: true,
      content: true,
      structuredData: true,
      intent: true,
      createdAt: true,
    },
  });

  return messages.reverse().map((m) => ({
    id: m.id,
    sessionId: m.sessionId,
    sender: m.sender,
    text: m.content || undefined,
    structuredResponse: m.structuredData ?? undefined,
    intent: m.intent ?? undefined,
    timestamp: new Date(m.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
  }));
}

/**
 * Menghapus seluruh riwayat percakapan milik pengguna yang sedang login.
 */
async function clearUserChatHistory(userId) {
  if (!userId) return { count: 0 };

  await prisma.chatSession.deleteMany({ where: { userId } });
  return await prisma.chatMessage.deleteMany({ where: { userId } });
}

module.exports = {
  getUserSessions,
  createChatSession,
  getSessionMessages,
  saveUserMessage,
  saveBotMessage,
  deleteChatSession,
  updateSessionTitle,
  getUserChatHistory,
  clearUserChatHistory,
};
