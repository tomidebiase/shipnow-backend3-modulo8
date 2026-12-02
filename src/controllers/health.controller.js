import { runtimeEnv } from '../config/runtime-env.js';

export const getHealth = (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.status(200).json({
    status: 'ok',
    environment: runtimeEnv.nodeEnv,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString()
  });
};
