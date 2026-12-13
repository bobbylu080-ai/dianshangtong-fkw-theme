# 财税媒工坊 · TaxMedia Studio
# 纯 Node.js 22 零外部 npm 依赖 + 内置 node:sqlite 极简镜像
FROM node:22-alpine

ENV NODE_ENV=production \
    TZ=Asia/Shanghai \
    PORT=3860 \
    HOST=0.0.0.0 \
    TAXMEDIA_DB_PATH=/app/data/taxmedia.db

WORKDIR /app

COPY package.json ./
COPY src ./src
COPY scripts ./scripts
COPY public ./public
COPY README.md NOTICE.md .env.example ./

RUN mkdir -p /app/data && chown -R node:node /app

USER node

EXPOSE 3860

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3860) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "--no-warnings=ExperimentalWarning", "src/server.mjs"]
