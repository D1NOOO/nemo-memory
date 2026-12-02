FROM node:24-bookworm-slim AS api

WORKDIR /app
RUN install -d -o node -g node -m 0700 /var/lib/nemo-garden
COPY letter-filter.js garden-server.mjs ./
USER node
EXPOSE 3000
CMD ["node", "garden-server.mjs"]

FROM nginx:latest AS site

ENV NEMO_TRUSTED_PROXY=unix: NGINX_ENVSUBST_FILTER=^NEMO_TRUSTED_PROXY$
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY index.html styles.css nemo-morph.js nemo-pet-video.js nemo-gesture.js letter-filter.js app.js /usr/share/nginx/html/
COPY assets/site/ /usr/share/nginx/html/assets/site/

EXPOSE 80
