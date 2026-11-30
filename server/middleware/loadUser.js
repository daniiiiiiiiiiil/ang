import { prisma } from '../config/prisma.js';

export async function loadUser(req, _res, next) {
  try {
    if (req.session?.userId) {
      const user = await prisma.user.findUnique({
        where: { id: req.session.userId },
        include: { profile: true },
      });
      if (user) req.user = user;
      else delete req.session.userId;
    }
    next();
  } catch (error) {
    next(error);
  }
}
