export interface HealthStatus {
  status: 'ok';
  timestamp: string;
  uptime: number;
}

const getHealth = (): HealthStatus => ({
  status: 'ok',
  timestamp: new Date().toISOString(),
  uptime: process.uptime(),
});

export { getHealth };
