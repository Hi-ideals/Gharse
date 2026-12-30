import { Router } from 'express';
import { z } from 'zod';
import { readSession } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { isRobot, track } from './track.service.js';

const trackBody = z.object({
  visitorId: z.string().regex(/^[A-Za-z0-9-]{16,64}$/),
  source: z.object({
    utm: z.string().max(100).optional(),
    referrer: z.string().max(500).optional(),
  }).optional(),
  events: z.array(z.object({
    kind: z.enum(['OPEN', 'PAGE', 'INSTALL']),
    path: z.string().max(500).optional(),
    inApp: z.boolean().default(false),
  })).max(30),
});

/** Public: the site reports visits here. A logged-in browser is linked to its account. */
export const analyticsRouter = Router();
analyticsRouter.post('/', validate({ body: trackBody }), async (req, res) => {
  const userAgent = req.get('user-agent');
  if (!isRobot(userAgent)) {
    const [scheme, token] = (req.get('authorization') ?? '').split(' ');
    const session = scheme === 'Bearer' && token ? await readSession(token).catch(() => null) : null;
    await track(req.valid.body, { userAgent, userId: session?.id });
  }
  res.sendStatus(204);
});
