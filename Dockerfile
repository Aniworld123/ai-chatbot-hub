# ── AI Chatbot Hub ─────────────────────────────────────────────────
# Build:  docker build -t ai-chatbot-hub .
#   with Claude Code CLI : --build-arg INSTALL_CLAUDE=true
#   with Codex CLI       : --build-arg INSTALL_CODEX=true
#   with Antigravity CLI : --build-arg INSTALL_ANTIGRAVITY=true
# Run:    docker run --rm -p 3000:3000 --env-file .env -v "$PWD/workspace:/workspace" ai-chatbot-hub
# ──────────────────────────────────────────────────────────────────
FROM node:20-slim

ARG INSTALL_CLAUDE=false
ARG INSTALL_CODEX=false
ARG INSTALL_ANTIGRAVITY=false

WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

# git is handy for the agents; curl is needed for the Antigravity installer
RUN apt-get update \
 && apt-get install -y --no-install-recommends git ca-certificates \
 && rm -rf /var/lib/apt/lists/*

RUN if [ "$INSTALL_CLAUDE" = "true" ]; then npm i -g @anthropic-ai/claude-code; fi
RUN if [ "$INSTALL_CODEX" = "true" ]; then npm i -g @openai/codex; fi
RUN if [ "$INSTALL_ANTIGRAVITY" = "true" ]; then \
      apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/* \
      && curl -fsSL https://antigravity.google/cli/install.sh | bash; \
    fi
ENV PATH="/root/.local/bin:${PATH}"

# The agents work here by default — mount your project into /workspace
RUN mkdir -p /workspace
ENV AGENT_WORKDIR=/workspace \
    PORT=3000

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/index.js"]
