export const config = {
  port:        Number(process.env.PORT ?? 3000),
  jwtSecret:   process.env.JWT_SECRET!,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '8h',
  databaseUrl: process.env.DATABASE_URL!,
  redisUrl:    process.env.REDIS_URL!,
  judge0Url:   process.env.JUDGE0_URL ?? 'http://localhost:2358',
  nodeEnv:     process.env.NODE_ENV ?? 'development',
}
