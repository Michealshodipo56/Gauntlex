FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
# The E2B execution sandbox has no outbound network. Older runtime templates
# need these pinned wheels for formal Python checks.
COPY wheels ./wheels
ENV PORT=8090
EXPOSE 8090
CMD ["npm", "start"]
