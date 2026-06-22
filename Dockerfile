# Use a standard, long-term support Node.js image
FROM node:20-slim AS builder

WORKDIR /app

# Copy dependency catalogs
COPY package*.json ./

# Install dependencies (both dev and prod dependencies are required for building)
RUN npm ci

# Copy the rest of the workspace files
COPY . .

# Run the production build script
RUN npm run build

# Second stage: create a clean runtime container
FROM node:20-slim AS runner

WORKDIR /app

# Set production context
ENV NODE_ENV=production
ENV PORT=8080

# Copy package catalogs
COPY package*.json ./

# Install only production dependencies
RUN npm ci --only=production

# Copy compiled backend and frontend distribution artifact
COPY --from=builder /app/dist ./dist

# Copy firebase config file if it exists (so database credentials persist in build)
# Using wildcard to make it optional so the build won't fail if the file is missing
COPY firebase-applet-config.json* ./

# Expose the correct application ingress routing port
EXPOSE 8080

# Start command
CMD ["npm", "run", "start"]
