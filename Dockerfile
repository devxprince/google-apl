FROM node:20-slim

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install ALL deps (including devDependencies for vite build)
RUN npm ci

# Copy source code
COPY . .

# Build Vite frontend
RUN npm run build

# Remove devDependencies to reduce image size
RUN npm prune --omit=dev

# Expose port (Cloud Run uses PORT env var, default 8080)
EXPOSE 8080

# Start the production server
CMD ["node", "src/server/prodServer.js"]
